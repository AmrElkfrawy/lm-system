"""Drafts and locked lessons must not leak through the endpoints around them."""

import pytest
from rest_framework.test import APIClient

from api.models import CourseStatus
from api.tests.factories import (
    CommentFactory,
    CourseFactory,
    EnrollmentFactory,
    LessonFactory,
    ReviewFactory,
)


def _statuses(user, *urls):
    client = APIClient()
    if user:
        client.force_authenticate(user)
    return {client.get(url).status_code for url in urls}


@pytest.mark.django_db
def test_draft_content_is_hidden_from_everyone_but_the_owner(teacher, student, admin):
    course = CourseFactory(teacher=teacher, status=CourseStatus.DRAFT)
    lesson = LessonFactory(section__course=course, is_free=True)
    comment = CommentFactory(lesson=lesson, author=student)
    review = ReviewFactory(course=course, student=student)
    EnrollmentFactory(course=course, student=student)
    urls = [
        f"/api/lessons/{lesson.id}/",
        f"/api/lessons/{lesson.id}/comments/",
        f"/api/comments/{comment.id}/",
        f"/api/courses/{course.id}/reviews/",
        f"/api/reviews/{review.id}/",
    ]

    assert _statuses(None, *urls) == {404}
    assert _statuses(student, *urls) == {404}
    assert _statuses(teacher, *urls) == {200}
    assert _statuses(admin, *urls) == {200}


@pytest.mark.django_db
def test_comments_need_the_same_access_as_their_lesson(teacher, student):
    course = CourseFactory(teacher=teacher)
    locked = CommentFactory(lesson__section__course=course)
    preview = CommentFactory(lesson__section__course=course, lesson__is_free=True)

    def urls(comment):
        return (
            f"/api/lessons/{comment.lesson_id}/comments/",
            f"/api/comments/{comment.id}/",
        )

    assert _statuses(None, *urls(preview)) == {200}
    assert _statuses(None, *urls(locked)) == {401}
    assert _statuses(student, *urls(locked)) == {403}
    EnrollmentFactory(course=course, student=student)
    assert _statuses(student, *urls(locked)) == {200}
