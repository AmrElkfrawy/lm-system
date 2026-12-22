from decimal import Decimal

import pytest
from rest_framework import status

from api.models import Enrollment, Payment
from api.services import mark_lesson_complete, mark_lesson_incomplete
from api.tests.factories import (
    CourseFactory,
    EnrollmentFactory,
    LessonFactory,
    ReviewFactory,
    SectionFactory,
    StudentFactory,
)


def _auth(api_client, user, password="securepass"):
    resp = api_client.post(
        "/api/auth/login/",
        {"email": user.email, "password": password},
        format="json",
    )
    api_client.credentials(HTTP_AUTHORIZATION=f'Bearer {resp.data["tokens"]["access"]}')


@pytest.mark.django_db
def test_enroll_free_course_no_payment(api_client, teacher, student):
    course = CourseFactory(teacher=teacher, price=0)
    _auth(api_client, student)

    resp = api_client.post(f"/api/courses/{course.id}/enroll/")
    assert resp.status_code == status.HTTP_201_CREATED
    assert "payment" not in resp.data
    assert Enrollment.objects.filter(student=student, course=course).exists()
    assert not Payment.objects.filter(student=student, course=course).exists()


@pytest.mark.django_db
def test_enroll_paid_course_rejected(api_client, teacher, student):
    course = CourseFactory(teacher=teacher, price=Decimal("30.00"))
    _auth(api_client, student)

    resp = api_client.post(f"/api/courses/{course.id}/enroll/")
    assert resp.status_code == status.HTTP_400_BAD_REQUEST
    assert not Enrollment.objects.filter(student=student, course=course).exists()


@pytest.mark.django_db
def test_double_enroll_returns_conflict(api_client, teacher, student):
    course = CourseFactory(teacher=teacher, price=0)
    EnrollmentFactory(student=student, course=course)
    _auth(api_client, student)

    resp = api_client.post(f"/api/courses/{course.id}/enroll/")
    assert resp.status_code == status.HTTP_409_CONFLICT


@pytest.mark.django_db
def test_purchase_free_course_rejected(api_client, teacher, student):
    course = CourseFactory(teacher=teacher, price=0)
    _auth(api_client, student)

    resp = api_client.post(f"/api/courses/{course.id}/purchase/")
    assert resp.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_teacher_cannot_enroll(api_client, teacher):
    course = CourseFactory(teacher=teacher, price=0)
    _auth(api_client, teacher)
    resp = api_client.post(f"/api/courses/{course.id}/enroll/")
    assert resp.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_my_courses_lists_enrolled(api_client, teacher, student):
    enrolled = CourseFactory(teacher=teacher, title="Enrolled")
    CourseFactory(teacher=teacher, title="Not Enrolled")
    EnrollmentFactory(student=student, course=enrolled)
    _auth(api_client, student)

    resp = api_client.get("/api/me/courses/")
    assert resp.status_code == status.HTTP_200_OK
    titles = [c["title"] for c in resp.data["results"]]
    assert titles == ["Enrolled"]


@pytest.mark.django_db
def test_my_courses_counts_only_own_completed_lessons(api_client, teacher, student):
    course = CourseFactory(teacher=teacher)
    empty = CourseFactory(teacher=teacher)
    for enrolled in (course, empty):
        EnrollmentFactory(student=student, course=enrolled)
    ReviewFactory.create_batch(2, course=course)
    lessons = LessonFactory.create_batch(3, section__course=course)
    mark_lesson_complete(student, lessons[0])
    mark_lesson_incomplete(student, lessons[1])
    mark_lesson_complete(StudentFactory(), lessons[2])
    _auth(api_client, student)

    resp = api_client.get("/api/me/courses/")
    counts = {
        c["id"]: (c["completed_lessons"], c["total_lessons"], c["reviews_count"])
        for c in resp.data["results"]
    }
    assert counts == {course.id: (1, 3, 2), empty.id: (0, 0, 0)}


@pytest.mark.django_db
def test_my_courses_gives_the_first_lesson_left(api_client, teacher, student):
    course = CourseFactory(teacher=teacher)
    EnrollmentFactory(student=student, course=course)
    # Created last to first, so only their order can sort them
    last = LessonFactory(section=SectionFactory(course=course, order=2), order=1)
    basics = SectionFactory(course=course, order=1)
    second = LessonFactory(section=basics, order=2)
    first = LessonFactory(section=basics, order=1)
    mark_lesson_complete(StudentFactory(), first)
    _auth(api_client, student)

    def next_lesson():
        return api_client.get("/api/me/courses/").data["results"][0]["next_lesson_id"]

    assert next_lesson() == first.id
    mark_lesson_complete(student, second)
    assert next_lesson() == first.id
    mark_lesson_complete(student, first)
    assert next_lesson() == last.id
    mark_lesson_complete(student, last)
    assert next_lesson() is None
