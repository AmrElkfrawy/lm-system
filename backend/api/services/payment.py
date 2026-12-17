"""Course payments, made on Stripe's own checkout page.

A payment stays pending until Stripe says it was paid. The webhook tells us. We also ask
when the student comes back from Stripe or clicks the button again, so a webhook that is
late or lost can't leave them without the course, or make them pay twice.
"""

import logging

import stripe
from django.conf import settings
from django.db import transaction
from django.urls import reverse

from api.models import Payment, PaymentStatus, User
from api.selectors import is_enrolled
from api.services.enrollment import AlreadyEnrolledError, enroll_student

logger = logging.getLogger(__name__)


def _checkouts():
    return stripe.StripeClient(settings.STRIPE_SECRET_KEY).v1.checkout.sessions


def _get_checkout(payment):
    try:
        return _checkouts().retrieve(payment.checkout_id)
    except stripe.InvalidRequestError:
        # Opened with other keys, for example before going from test to live
        return None


@transaction.atomic
def start_checkout(student, course, build_url):
    """Return the address of the Stripe page where the student pays.

    Returns None if there is nothing to pay, because they already have the course.
    """
    # Clicks at the same time wait for each other here, so only one checkout stays open.
    # no_key: the webhook can still enroll this student in the meantime.
    User.objects.select_for_update(no_key=True).get(pk=student.pk)
    payment = (
        Payment.objects.filter(
            student=student, course=course, status=PaymentStatus.PENDING
        )
        .exclude(checkout_id="")
        .first()
    )
    # This has to come second. If the payment was completed a moment ago, so it isn't
    # found above, they are enrolled by now.
    if is_enrolled(student, course):
        return None

    checkout = payment and _get_checkout(payment)
    if checkout and checkout.payment_status == "paid":
        confirm_payment(payment)
        return None
    if checkout and checkout.status == "open":
        # Only the new one can be paid, so nobody is charged twice
        _checkouts().expire(checkout.id)

    payment = payment or Payment(student=student, course=course)
    payment.amount = course.price
    # Both webhook events bring this back to us
    metadata = {"payment_reference": str(payment.reference)}
    checkout = _checkouts().create(
        {
            "mode": "payment",
            # shortcut: cards only (with Apple Pay and Google Pay), because other ways to
            # pay can take days. Show that a payment is on its way before adding those.
            "allowed_payment_method_types": ["card"],
            # Link is Stripe's own wallet, and would add bank payments and Klarna
            "wallet_options": {"link": {"display": "never"}},
            "customer_email": student.email,
            "line_items": [
                {
                    "quantity": 1,
                    "price_data": {
                        "currency": "usd",
                        "unit_amount": int(payment.amount * 100),
                        "product_data": {"name": course.title},
                    },
                }
            ],
            "metadata": metadata,
            "payment_intent_data": {"metadata": metadata},
            "success_url": build_url(
                reverse("payment-return", args=[payment.reference])
            ),
            "cancel_url": build_url(f"/courses/{course.id}"),
        }
    )
    payment.checkout_id = checkout.id
    payment.save()
    return checkout.url


def check_payment(payment):
    """Ask Stripe about a payment, in case the webhook hasn't arrived yet."""
    if payment.status != PaymentStatus.PENDING:
        return
    checkout = _get_checkout(payment)
    if checkout and checkout.payment_status == "paid":
        confirm_payment(payment)


def handle_stripe_event(event):
    """Enroll the student whose payment this event is about.

    Stripe sends two events for each payment, and the first one to arrive counts.
    """
    paid = event.type == "payment_intent.succeeded" or (
        event.type == "checkout.session.completed"
        and event.data.object.payment_status == "paid"
    )
    if not paid:
        return

    reference = getattr(event.data.object.metadata, "payment_reference", None)
    payment = Payment.objects.filter(reference=reference).first()
    if payment:
        confirm_payment(payment)
    else:
        # Deleted along with its course or student, or not from this site
        logger.warning("Stripe was paid for an unknown payment: %s", reference)


@transaction.atomic
def confirm_payment(payment):
    """Complete a payment that Stripe was paid for, and enroll the student.

    This can run several times for one payment, even at once. Only the first one counts.
    """
    pending = Payment.objects.filter(pk=payment.pk, status=PaymentStatus.PENDING)
    if not pending.update(status=PaymentStatus.COMPLETED):
        return
    logger.info("Payment %s completed", payment.reference)
    try:
        enroll_student(payment.student, payment.course)
    except AlreadyEnrolledError:
        # They got the course another way while the checkout was open
        logger.error("Payment %s needs a refund: already enrolled", payment.reference)
