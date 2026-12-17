"""Paying for a course with Stripe, which the ``checkouts`` fixture stands in for."""

import json
from decimal import Decimal

import pytest
import stripe
from rest_framework.test import APIClient

from api.models import Payment, PaymentStatus
from api.tests.factories import CourseFactory, EnrollmentFactory

SECRET = "whsec_test"


@pytest.fixture(autouse=True)
def webhook_secret(settings):
    settings.STRIPE_WEBHOOK_SECRET = SECRET


@pytest.fixture
def course(teacher):
    return CourseFactory(teacher=teacher, title="Python", price=Decimal("19.99"))


@pytest.fixture
def buy(student, course):
    client = APIClient()
    client.force_authenticate(student)
    return lambda: client.post(f"/api/courses/{course.id}/purchase/")


def _come_back(payment):
    return APIClient().get(f"/api/payments/{payment.reference}/return/")


def _send_event(kind, about, secret=SECRET):
    body = json.dumps({"object": "event", "type": kind, "data": {"object": about}})
    signature = stripe.WebhookSignature.generate_signature_header(body, secret)
    return APIClient().post(
        "/api/payments/webhook/",
        body,
        content_type="application/json",
        HTTP_STRIPE_SIGNATURE=signature,
    )


def _events(checkout):
    """Both events Stripe sends for a paid checkout."""
    params = checkout.params
    return [
        (
            "payment_intent.succeeded",
            {"object": "payment_intent", **params["payment_intent_data"]},
        ),
        (
            "checkout.session.completed",
            {
                "object": "checkout.session",
                "payment_status": "paid",
                "metadata": params["metadata"],
            },
        ),
    ]


@pytest.mark.django_db
def test_buying_opens_a_checkout_and_does_not_enroll_yet(
    buy, checkouts, student, course
):
    response = buy()
    [checkout] = checkouts.opened
    assert response.status_code == 201
    assert response.data == {"checkout_url": checkout.url}

    payment = Payment.objects.get()
    assert (payment.student, payment.course) == (student, course)
    assert (payment.status, payment.amount) == (PaymentStatus.PENDING, course.price)
    assert payment.checkout_id == checkout.id
    assert not student.enrollments.exists()

    [item] = checkout.params["line_items"]
    assert item["price_data"] == {
        "currency": "usd",
        "unit_amount": 1999,
        "product_data": {"name": "Python"},
    }
    site = "http://testserver"
    assert checkout.params["cancel_url"] == f"{site}/courses/{course.id}"
    assert checkout.params["success_url"] == (
        f"{site}/api/payments/{payment.reference}/return/"
    )


@pytest.mark.django_db
@pytest.mark.parametrize("first, second", [(0, 1), (1, 0)])
def test_both_events_together_enroll_once(
    buy, checkouts, student, teacher, course, first, second
):
    buy()
    events = _events(checkouts.opened[0])
    assert _send_event(*events[first]).status_code == 200
    assert student.enrollments.get().course == course
    assert Payment.objects.get().status == PaymentStatus.COMPLETED

    assert _send_event(*events[second]).status_code == 200
    _come_back(Payment.objects.get())
    assert student.enrollments.count() == 1
    assert teacher.notifications.count() == 1


@pytest.mark.django_db
def test_a_repeated_event_does_not_bring_a_removed_student_back(
    buy, checkouts, student
):
    buy()
    event = _events(checkouts.opened[0])[0]
    _send_event(*event)
    # For example after a refund
    student.enrollments.all().delete()
    assert _send_event(*event).status_code == 200
    assert not student.enrollments.exists()


@pytest.mark.django_db
def test_events_that_do_not_mean_paid_are_ignored(buy, checkouts, student):
    buy()
    metadata = checkouts.opened[0].params["metadata"]
    unknown = {"payment_reference": "00000000-0000-4000-8000-000000000000"}
    for kind, about in [
        ("checkout.session.completed", {"payment_status": "unpaid"}),
        ("checkout.session.expired", {"payment_status": "unpaid"}),
        ("payment_intent.payment_failed", {}),
    ]:
        assert _send_event(kind, {**about, "metadata": metadata}).status_code == 200
    # Nothing to do with this site, or the course was deleted
    for about in ({"metadata": {}}, {"metadata": unknown}):
        assert _send_event("payment_intent.succeeded", about).status_code == 200
    assert _send_event("balance.available", {"object": "balance"}).status_code == 200

    assert Payment.objects.get().status == PaymentStatus.PENDING
    assert not student.enrollments.exists()


@pytest.mark.django_db
def test_forged_events_are_refused(buy, checkouts, student, settings):
    buy()
    event = _events(checkouts.opened[0])[0]
    assert _send_event(*event, secret="whsec_wrong").status_code == 400

    url, json_type = "/api/payments/webhook/", "application/json"
    assert APIClient().post(url, "{}", content_type=json_type).status_code == 400
    assert APIClient().post(url, b"\xff", content_type=json_type).status_code == 400

    # Without a secret anyone could sign, so nothing is accepted
    settings.STRIPE_WEBHOOK_SECRET = ""
    assert _send_event(*event, secret="").status_code == 400
    assert not student.enrollments.exists()


@pytest.mark.django_db
def test_coming_back_enrolls_only_after_paying(buy, checkouts, student, course):
    buy()
    payment = Payment.objects.get()
    response = _come_back(payment)
    assert (response.status_code, response.url) == (302, f"/courses/{course.id}")
    assert not student.enrollments.exists()

    checkouts.opened[0].payment_status = "paid"
    response = _come_back(payment)
    assert (response.status_code, response.url) == (302, f"/courses/{course.id}")
    assert student.enrollments.get().course == course


@pytest.mark.django_db
def test_a_new_click_replaces_the_open_checkout(buy, checkouts, course):
    buy()
    course.price = Decimal("5.00")
    course.save()
    assert buy().data == {"checkout_url": checkouts.opened[1].url}

    assert [checkout.status for checkout in checkouts.opened] == ["expired", "open"]
    payment = Payment.objects.get()
    assert payment.amount == course.price
    assert payment.checkout_id == checkouts.opened[1].id


@pytest.mark.django_db
def test_nobody_pays_twice(buy, checkouts, student, course):
    buy()
    # They paid, but neither the webhook nor the student got back to us
    checkouts.opened[0].payment_status = "paid"
    for _ in range(2):
        assert buy().status_code == 409
    assert len(checkouts.opened) == 1
    assert student.enrollments.get().course == course


@pytest.mark.django_db
def test_already_enrolled_students_cannot_buy(buy, checkouts, student, course):
    EnrollmentFactory(student=student, course=course)
    assert buy().status_code == 409
    assert checkouts.opened == []


@pytest.mark.django_db
def test_a_checkout_made_with_other_keys_is_replaced(buy, checkouts, student, course):
    Payment.objects.create(
        student=student, course=course, amount=1, checkout_id="cs_live_1"
    )
    assert buy().status_code == 201
    assert Payment.objects.get().checkout_id == checkouts.opened[0].id


@pytest.mark.django_db
def test_stripe_being_down_is_reported(buy, checkouts, student, monkeypatch):
    def fail(*args):
        raise stripe.APIConnectionError("No connection")

    buy()
    for method in ("create", "retrieve"):
        monkeypatch.setattr(checkouts, method, fail)
    assert buy().status_code == 503
    # They still land on the course page, and the webhook can enroll them
    assert _come_back(Payment.objects.get()).status_code == 302
    assert not student.enrollments.exists()
