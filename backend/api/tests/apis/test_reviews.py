import pytest
from rest_framework import status

from api.models import Review
from api.tests.factories import (
    CourseFactory,
    EnrollmentFactory,
    ReviewFactory,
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
def test_enrolled_student_can_review(api_client, teacher, student):
    course = CourseFactory(teacher=teacher)
    EnrollmentFactory(student=student, course=course)
    _auth(api_client, student)

    resp = api_client.post(
        f"/api/courses/{course.id}/reviews/",
        {"rating": 5, "comment": "Loved it"},
        format="json",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    assert Review.objects.filter(course=course, student=student).exists()


@pytest.mark.django_db
def test_unenrolled_student_cannot_review(api_client, teacher, student):
    course = CourseFactory(teacher=teacher)
    _auth(api_client, student)

    resp = api_client.post(
        f"/api/courses/{course.id}/reviews/",
        {"rating": 5},
        format="json",
    )
    assert resp.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_one_review_per_student(api_client, teacher, student):
    course = CourseFactory(teacher=teacher)
    EnrollmentFactory(student=student, course=course)
    ReviewFactory(course=course, student=student)
    _auth(api_client, student)

    resp = api_client.post(
        f"/api/courses/{course.id}/reviews/",
        {"rating": 3},
        format="json",
    )
    assert resp.status_code == status.HTTP_409_CONFLICT


@pytest.mark.django_db
def test_reviews_list_is_public(api_client, teacher, student):
    course = CourseFactory(teacher=teacher)
    ReviewFactory(course=course, student=student, rating=4)

    resp = api_client.get(f"/api/courses/{course.id}/reviews/")
    assert resp.status_code == status.HTTP_200_OK
    assert len(resp.data) == 1
    assert resp.data[0]["rating"] == 4


@pytest.mark.django_db
def test_invalid_rating_rejected(api_client, teacher, student):
    course = CourseFactory(teacher=teacher)
    EnrollmentFactory(student=student, course=course)
    _auth(api_client, student)

    resp = api_client.post(
        f"/api/courses/{course.id}/reviews/",
        {"rating": 9},
        format="json",
    )
    assert resp.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_author_can_update_and_delete_review(api_client, teacher, student):
    course = CourseFactory(teacher=teacher)
    EnrollmentFactory(student=student, course=course)
    review = ReviewFactory(course=course, student=student, rating=3)
    _auth(api_client, student)

    patch = api_client.patch(f"/api/reviews/{review.id}/", {"rating": 5}, format="json")
    assert patch.status_code == status.HTTP_200_OK
    review.refresh_from_db()
    assert review.rating == 5

    delete = api_client.delete(f"/api/reviews/{review.id}/")
    assert delete.status_code == status.HTTP_204_NO_CONTENT


@pytest.mark.django_db
def test_other_student_cannot_edit_review(api_client, teacher, student):
    course = CourseFactory(teacher=teacher)
    review = ReviewFactory(course=course, student=student)
    other = StudentFactory(email="other-student@example.com", password="securepass")
    _auth(api_client, other)

    resp = api_client.patch(f"/api/reviews/{review.id}/", {"rating": 1}, format="json")
    assert resp.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_reviews_show_each_students_photo(api_client, student):
    student.student_profile.avatar = "avatars/sam.png"
    student.student_profile.save()
    review = ReviewFactory(student=student)
    ReviewFactory(course=review.course)

    resp = api_client.get(f"/api/courses/{review.course_id}/reviews/")

    avatars = {item["student"]["id"]: item["student"]["avatar"] for item in resp.data}
    assert avatars.pop(student.id) == "http://testserver/media/avatars/sam.png"
    # Without a photo, the stand-in picture
    assert list(avatars.values()) == ["http://testserver/media/default_avatar.png"]
