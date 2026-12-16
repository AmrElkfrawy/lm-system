import pytest

from api.models import CourseStatus
from api.tests.factories import CourseFactory, EnrollmentFactory, ReviewFactory


def _titles(response):
    return [course["title"] for course in response.data["courses"]]


@pytest.mark.django_db
def test_anyone_sees_a_teacher_with_their_published_courses(api_client, teacher):
    teacher.teacher_profile.bio = "I teach Python."
    teacher.teacher_profile.save()
    course = CourseFactory(teacher=teacher, title="Python")
    ReviewFactory(course=course, rating=4)
    CourseFactory(teacher=teacher, title="Draft", status=CourseStatus.DRAFT)
    CourseFactory(title="By someone else")

    resp = api_client.get(f"/api/users/{teacher.id}/")

    assert resp.status_code == 200
    # The exact fields, so nothing private such as the email slips in
    assert set(resp.data) == {
        "id",
        "first_name",
        "last_name",
        "role",
        "avatar",
        "bio",
        "courses",
    }
    assert resp.data["role"] == "teacher"
    assert resp.data["bio"] == "I teach Python."
    assert _titles(resp) == ["Python"]
    assert resp.data["courses"][0]["average_rating"] == 4


@pytest.mark.django_db
def test_student_profile_needs_a_login_and_lists_enrolled_courses(
    api_client, student, teacher
):
    EnrollmentFactory(student=student, course=CourseFactory(title="Python"))
    EnrollmentFactory(
        student=student,
        course=CourseFactory(title="Unpublished", status=CourseStatus.DRAFT),
    )
    EnrollmentFactory(course=CourseFactory(title="Someone else's"))
    url = f"/api/users/{student.id}/"

    assert api_client.get(url).status_code == 401

    api_client.force_authenticate(teacher)
    resp = api_client.get(url)
    assert resp.status_code == 200
    assert resp.data["role"] == "student"
    assert _titles(resp) == ["Python"]


@pytest.mark.django_db
def test_deactivated_and_unknown_users_have_no_profile(api_client, teacher):
    teacher.is_active = False
    teacher.save()

    assert api_client.get(f"/api/users/{teacher.id}/").status_code == 404
    assert api_client.get("/api/users/999999/").status_code == 404
