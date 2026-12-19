import pytest
from rest_framework import status

from api.models import Comment
from api.tests.factories import (
    CommentFactory,
    CourseFactory,
    EnrollmentFactory,
    LessonFactory,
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


def _enrolled_lesson(teacher, student):
    course = CourseFactory(teacher=teacher)
    section = SectionFactory(course=course)
    lesson = LessonFactory(section=section)
    EnrollmentFactory(student=student, course=course)
    return lesson


@pytest.mark.django_db
def test_enrolled_student_can_comment(api_client, teacher, student):
    lesson = _enrolled_lesson(teacher, student)
    _auth(api_client, student)

    resp = api_client.post(
        f"/api/lessons/{lesson.id}/comments/",
        {"body": "Great lesson"},
        format="json",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    assert Comment.objects.filter(lesson=lesson, author=student).exists()


@pytest.mark.django_db
def test_unenrolled_student_cannot_comment(api_client, teacher, student):
    course = CourseFactory(teacher=teacher)
    lesson = LessonFactory(section=SectionFactory(course=course))
    _auth(api_client, student)

    resp = api_client.post(
        f"/api/lessons/{lesson.id}/comments/",
        {"body": "hi"},
        format="json",
    )
    assert resp.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_one_level_reply_allowed(api_client, teacher, student):
    lesson = _enrolled_lesson(teacher, student)
    parent = CommentFactory(lesson=lesson, author=student)
    _auth(api_client, student)

    resp = api_client.post(
        f"/api/lessons/{lesson.id}/comments/",
        {"body": "A reply", "parent": parent.id},
        format="json",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    assert resp.data["parent"] == parent.id


@pytest.mark.django_db
def test_second_level_reply_rejected(api_client, teacher, student):
    lesson = _enrolled_lesson(teacher, student)
    parent = CommentFactory(lesson=lesson, author=student)
    reply = CommentFactory(lesson=lesson, author=student, parent=parent)
    _auth(api_client, student)

    resp = api_client.post(
        f"/api/lessons/{lesson.id}/comments/",
        {"body": "nested", "parent": reply.id},
        format="json",
    )
    assert resp.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_comments_list_shows_replies_nested(api_client, teacher, student):
    lesson = _enrolled_lesson(teacher, student)
    parent = CommentFactory(lesson=lesson, author=student, body="parent")
    CommentFactory(lesson=lesson, author=student, parent=parent, body="child")
    _auth(api_client, student)

    resp = api_client.get(f"/api/lessons/{lesson.id}/comments/")
    assert resp.status_code == status.HTTP_200_OK
    assert len(resp.data) == 1
    assert len(resp.data[0]["replies"]) == 1
    assert resp.data[0]["replies"][0]["body"] == "child"


@pytest.mark.django_db
def test_author_can_edit_own_comment(api_client, teacher, student):
    lesson = _enrolled_lesson(teacher, student)
    comment = CommentFactory(lesson=lesson, author=student, body="old")
    _auth(api_client, student)

    resp = api_client.patch(
        f"/api/comments/{comment.id}/", {"body": "new"}, format="json"
    )
    assert resp.status_code == status.HTTP_200_OK
    comment.refresh_from_db()
    assert comment.body == "new"


@pytest.mark.django_db
def test_teacher_can_moderate_delete_comment(api_client, teacher, student):
    lesson = _enrolled_lesson(teacher, student)
    comment = CommentFactory(lesson=lesson, author=student)
    _auth(api_client, teacher)

    resp = api_client.delete(f"/api/comments/{comment.id}/")
    assert resp.status_code == status.HTTP_204_NO_CONTENT
    assert not Comment.objects.filter(id=comment.id).exists()


@pytest.mark.django_db
def test_other_student_cannot_edit_comment(api_client, teacher, student):
    lesson = _enrolled_lesson(teacher, student)
    comment = CommentFactory(lesson=lesson, author=student)
    other = StudentFactory(email="other-c@example.com", password="securepass")
    _auth(api_client, other)

    resp = api_client.patch(
        f"/api/comments/{comment.id}/", {"body": "x"}, format="json"
    )
    assert resp.status_code == status.HTTP_403_FORBIDDEN
