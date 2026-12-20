from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework import status

from api.models import (
    Course,
    CourseStatus,
    Enrollment,
    Payment,
    PaymentStatus,
    Section,
)
from api.tests.factories import (
    CategoryFactory,
    CourseFactory,
    EnrollmentFactory,
    ReviewFactory,
    SectionFactory,
)


def _auth(api_client, user, password="securepass"):
    resp = api_client.post(
        "/api/auth/login/",
        {"email": user.email, "password": password},
        format="json",
    )
    api_client.credentials(HTTP_AUTHORIZATION=f'Bearer {resp.data["tokens"]["access"]}')


@pytest.mark.django_db
def test_catalog_lists_only_published_courses(api_client, teacher):
    CourseFactory(teacher=teacher, status=CourseStatus.PUBLISHED)
    CourseFactory(teacher=teacher, status=CourseStatus.DRAFT)

    resp = api_client.get("/api/courses/")
    assert resp.status_code == status.HTTP_200_OK
    assert resp.data["count"] == 1
    assert resp.data["results"][0]["status"] == CourseStatus.PUBLISHED


@pytest.mark.django_db
def test_anyone_sees_how_many_students_a_course_has(api_client):
    course = CourseFactory()
    for enrollment in EnrollmentFactory.create_batch(2, course=course):
        ReviewFactory(course=course, student=enrollment.student)

    assert api_client.get("/api/courses/").data["results"][0]["students_count"] == 2
    assert api_client.get(f"/api/courses/{course.id}/").data["students_count"] == 2


@pytest.mark.django_db
def test_catalog_filters_by_category_and_search(api_client, teacher):
    cat = CategoryFactory(name="Programming")
    CourseFactory(teacher=teacher, title="Python Basics", category=cat)
    CourseFactory(teacher=teacher, title="Cooking 101")

    by_cat = api_client.get(f"/api/courses/?category={cat.id}")
    assert by_cat.data["count"] == 1
    assert by_cat.data["results"][0]["title"] == "Python Basics"

    by_search = api_client.get("/api/courses/?search=cooking")
    assert by_search.data["count"] == 1
    assert by_search.data["results"][0]["title"] == "Cooking 101"

    CourseFactory(teacher=teacher, title="Baking", description="Python-free cooking")
    by_title = api_client.get("/api/courses/?title__icontains=PYTH")
    assert [c["title"] for c in by_title.data["results"]] == ["Python Basics"]


@pytest.mark.django_db
def test_anyone_can_list_categories_but_not_change_them(api_client):
    CategoryFactory(name="Programming")
    CategoryFactory(name="Art")

    resp = api_client.get("/api/categories/")
    assert resp.status_code == status.HTTP_200_OK
    assert [c["name"] for c in resp.data] == ["Art", "Programming"]

    resp = api_client.post("/api/categories/", {"name": "New"}, format="json")
    assert resp.status_code == status.HTTP_405_METHOD_NOT_ALLOWED


@pytest.mark.django_db
def test_catalog_filters_by_is_free(api_client, teacher):
    CourseFactory(teacher=teacher, price=0)
    CourseFactory(teacher=teacher, price=25)

    free = api_client.get("/api/courses/?is_free=true")
    assert free.data["count"] == 1
    assert free.data["results"][0]["is_free"] is True

    paid = api_client.get("/api/courses/?is_free=false")
    assert paid.data["count"] == 1
    assert paid.data["results"][0]["is_free"] is False


@pytest.mark.django_db
def test_teacher_can_create_course(api_client, teacher):
    _auth(api_client, teacher)
    resp = api_client.post(
        "/api/courses/",
        {
            "title": "My Course",
            "description": "d",
            "price": "0",
            "status": "published",
        },
        format="json",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    course = Course.objects.get(id=resp.data["id"])
    assert course.teacher_id == teacher.id


@pytest.mark.django_db
def test_a_price_is_zero_or_enough_for_stripe(api_client, teacher):
    _auth(api_client, teacher)

    def create(price):
        data = {"title": "My Course", "price": price}
        return api_client.post("/api/courses/", data, format="json")

    for price in ("0.01", "0.49", "-1"):
        resp = create(price)
        assert resp.status_code == status.HTTP_400_BAD_REQUEST
        assert "price" in resp.data
    for price in ("0", "0.50"):
        assert create(price).status_code == status.HTTP_201_CREATED


@pytest.mark.django_db
def test_teacher_lists_own_courses_with_drafts(api_client, teacher):
    live = CourseFactory(teacher=teacher, title="Live")
    CourseFactory(teacher=teacher, title="Draft", status=CourseStatus.DRAFT)
    CourseFactory(title="Someone else's")
    for enrollment in EnrollmentFactory.create_batch(2, course=live):
        ReviewFactory(course=live, student=enrollment.student)
    _auth(api_client, teacher)

    resp = api_client.get("/api/me/teaching/")
    assert resp.status_code == status.HTTP_200_OK
    assert [
        (c["title"], c["students_count"], c["reviews_count"])
        for c in resp.data["results"]
    ] == [("Draft", 0, 0), ("Live", 2, 2)]


@pytest.mark.django_db
def test_teacher_sees_students_and_earnings_by_month(api_client, teacher):
    course = CourseFactory(teacher=teacher)
    now = timezone.now()
    last_year = now - timedelta(days=400)
    for when in (now, now, last_year):
        enrollment = EnrollmentFactory(course=course)
        Enrollment.objects.filter(pk=enrollment.pk).update(enrolled_at=when)
    paid = {"student": enrollment.student, "status": PaymentStatus.COMPLETED}
    Payment.objects.create(course=course, amount=20, paid_at=now, **paid)
    Payment.objects.create(course=course, amount=15, paid_at=last_year, **paid)
    # None of these count
    Payment.objects.create(course=course, amount=99, student=enrollment.student)
    Payment.objects.create(
        course=course, amount=50, paid_at=now, provider="mock", **paid
    )
    someone_else = CourseFactory()
    EnrollmentFactory(course=someone_else)
    Payment.objects.create(course=someone_else, amount=70, paid_at=now, **paid)
    _auth(api_client, teacher)

    resp = api_client.get("/api/me/teaching/stats/")
    assert resp.status_code == status.HTTP_200_OK
    stats = resp.json()
    assert (stats["students"], stats["earnings"]) == (3, 35)
    *earlier, this_month = stats["months"]
    assert len(earlier) == 11
    assert this_month == {
        "month": now.date().replace(day=1).isoformat(),
        "students": 2,
        "earnings": 20,
    }
    assert not any(month["students"] or month["earnings"] for month in earlier)


@pytest.mark.django_db
@pytest.mark.parametrize("path", ["/api/me/teaching/", "/api/me/teaching/stats/"])
def test_student_cannot_see_teaching_pages(api_client, student, path):
    _auth(api_client, student)
    resp = api_client.get(path)
    assert resp.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_student_cannot_create_course(api_client, student):
    _auth(api_client, student)
    resp = api_client.post(
        "/api/courses/", {"title": "Nope", "price": "0"}, format="json"
    )
    assert resp.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_non_owner_teacher_cannot_update_course(api_client, teacher):
    from api.tests.factories import TeacherFactory

    other = TeacherFactory(email="other@example.com", password="securepass")
    course = CourseFactory(teacher=other)
    _auth(api_client, teacher)
    resp = api_client.patch(
        f"/api/courses/{course.id}/", {"title": "Hacked"}, format="json"
    )
    assert resp.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_owner_can_update_and_delete_course(api_client, teacher):
    course = CourseFactory(teacher=teacher)
    _auth(api_client, teacher)

    patch = api_client.patch(
        f"/api/courses/{course.id}/", {"title": "Updated"}, format="json"
    )
    assert patch.status_code == status.HTTP_200_OK
    course.refresh_from_db()
    assert course.title == "Updated"

    delete = api_client.delete(f"/api/courses/{course.id}/")
    assert delete.status_code == status.HTTP_204_NO_CONTENT
    assert not Course.objects.filter(id=course.id).exists()


@pytest.mark.django_db
def test_a_course_with_payments_is_kept(api_client, teacher, student):
    course = CourseFactory(teacher=teacher, price=20)
    # Not paid yet, but its checkout could still be paid
    Payment.objects.create(course=course, student=student, amount=20)
    _auth(api_client, teacher)

    delete = api_client.delete(f"/api/courses/{course.id}/")
    assert delete.status_code == status.HTTP_409_CONFLICT
    assert Course.objects.filter(id=course.id).exists()


@pytest.mark.django_db
def test_draft_course_detail_hidden_from_public(api_client, teacher):
    course = CourseFactory(teacher=teacher, status=CourseStatus.DRAFT)
    resp = api_client.get(f"/api/courses/{course.id}/")
    assert resp.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.django_db
def test_draft_course_detail_visible_to_owner(api_client, teacher):
    course = CourseFactory(teacher=teacher, status=CourseStatus.DRAFT)
    _auth(api_client, teacher)
    resp = api_client.get(f"/api/courses/{course.id}/")
    assert resp.status_code == status.HTTP_200_OK
    assert resp.data["id"] == course.id


@pytest.mark.django_db
def test_owner_can_create_section(api_client, teacher):
    course = CourseFactory(teacher=teacher)
    _auth(api_client, teacher)
    resp = api_client.post(
        f"/api/courses/{course.id}/sections/",
        {"title": "Intro", "order": 1},
        format="json",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    assert Section.objects.filter(course=course, title="Intro").exists()


@pytest.mark.django_db
def test_section_without_order_goes_last(api_client, teacher):
    course = CourseFactory(teacher=teacher)
    SectionFactory(course=CourseFactory(teacher=teacher), order=50)
    _auth(api_client, teacher)
    url = f"/api/courses/{course.id}/sections/"

    def create(**data):
        return api_client.post(url, {"title": "New", **data}, format="json").data[
            "order"
        ]

    assert create() == 1
    assert create(order=7) == 7
    assert create(order=0) == 0
    assert create() == 8
    assert [s["order"] for s in api_client.get(url).data] == [0, 1, 7, 8]


@pytest.mark.django_db
def test_sections_with_the_same_order_show_the_last_modified_first(api_client, teacher):
    course = CourseFactory(teacher=teacher)
    first, second, third = SectionFactory.create_batch(3, course=course, order=1)
    last = SectionFactory(course=course, order=2)
    _auth(api_client, teacher)

    def listed():
        data = api_client.get(f"/api/courses/{course.id}/").data
        return [section["id"] for section in data["sections"]]

    assert listed() == [third.id, second.id, first.id, last.id]
    api_client.patch(f"/api/sections/{first.id}/", {"order": 1}, format="json")
    assert listed() == [first.id, third.id, second.id, last.id]


@pytest.mark.django_db
def test_non_owner_cannot_create_section(api_client, teacher):
    from api.tests.factories import TeacherFactory

    other = TeacherFactory(email="other2@example.com", password="securepass")
    course = CourseFactory(teacher=other)
    _auth(api_client, teacher)
    resp = api_client.post(
        f"/api/courses/{course.id}/sections/",
        {"title": "Intro", "order": 1},
        format="json",
    )
    assert resp.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_flat_section_create_not_available(api_client, teacher):
    course = CourseFactory(teacher=teacher)
    _auth(api_client, teacher)
    resp = api_client.post(
        "/api/sections/", {"title": "Intro", "order": 1}, format="json"
    )
    assert resp.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.django_db
def test_list_sections_nested(api_client, teacher):
    course = CourseFactory(teacher=teacher)
    SectionFactory(course=course, title="S1")
    SectionFactory(course=course, title="S2")

    resp = api_client.get(f"/api/courses/{course.id}/sections/")
    assert resp.status_code == status.HTTP_200_OK
    titles = sorted(s["title"] for s in resp.data)
    assert titles == ["S1", "S2"]


@pytest.mark.django_db
def test_course_detail_includes_sections_and_rating(api_client, teacher, student):
    from api.tests.factories import ReviewFactory

    course = CourseFactory(teacher=teacher)
    SectionFactory(course=course, title="S1")
    ReviewFactory(course=course, student=student, rating=4)

    resp = api_client.get(f"/api/courses/{course.id}/")
    assert resp.status_code == status.HTTP_200_OK
    assert resp.data["average_rating"] == 4.0
    assert resp.data["reviews_count"] == 1
    assert len(resp.data["sections"]) == 1
