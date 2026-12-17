"""Who is told about what, and the replies to reviews that go with it."""

import pytest
from rest_framework.test import APIClient

from api.models import CourseStatus, ReviewReply
from api.tests.factories import (
    CommentFactory,
    CourseFactory,
    EnrollmentFactory,
    LessonFactory,
    NotificationFactory,
    ReviewFactory,
    StudentFactory,
)


def _request(user, method, url, data=None):
    client = APIClient()
    client.force_authenticate(user)
    return getattr(client, method)(url, data, format="json")


def _post(user, url, data=None):
    return _request(user, "post", url, data)


def _inbox(user):
    """What a user's notifications say, newest first: (who, what, where)."""
    results = _request(user, "get", "/api/notifications/").data["results"]
    return [
        (
            item["actor"]["id"],
            item["kind"],
            item["lesson_title"] or item["course_title"],
        )
        for item in results
    ]


@pytest.mark.django_db
def test_teacher_hears_about_enrollments_and_reviews(teacher, student):
    course = CourseFactory(teacher=teacher)
    url = f"/api/courses/{course.id}"
    assert _post(student, f"{url}/enroll/").status_code == 201
    review = _post(student, f"{url}/reviews/", {"rating": 5}).data

    # Neither of these is news
    assert _post(student, f"{url}/enroll/").status_code == 409
    _request(student, "patch", f"/api/reviews/{review['id']}/", {"rating": 4})

    assert _inbox(teacher) == [
        (student.id, "review", course.title),
        (student.id, "enrollment", course.title),
    ]
    assert _inbox(student) == []


@pytest.fixture
def lesson(teacher, student):
    lesson = LessonFactory(section__course__teacher=teacher)
    EnrollmentFactory(course=lesson.course, student=student)
    return lesson


@pytest.mark.django_db
def test_comments_tell_the_teacher_and_replies_tell_the_author(
    teacher, student, lesson
):
    other = EnrollmentFactory(course=lesson.course).student
    url = f"/api/lessons/{lesson.id}/comments/"
    question = _post(student, url, {"body": "Why?"}).data["id"]
    _post(student, url, {"body": "Anyone?", "parent": question})
    _post(other, url, {"body": "Because.", "parent": question})
    _post(teacher, url, {"body": "Exactly.", "parent": question})

    # Nobody hears about what they wrote themselves
    assert _inbox(teacher) == [
        (other.id, "comment", lesson.title),
        (student.id, "comment", lesson.title),
        (student.id, "comment", lesson.title),
    ]
    assert _inbox(student) == [
        (teacher.id, "comment_reply", lesson.title),
        (other.id, "comment_reply", lesson.title),
    ]
    assert _inbox(other) == []


@pytest.mark.django_db
def test_a_reply_to_the_teacher_is_not_reported_twice(teacher, student, lesson):
    comment = CommentFactory(lesson=lesson, author=teacher)
    url = f"/api/lessons/{lesson.id}/comments/"
    _post(student, url, {"body": "Thanks", "parent": comment.id})
    assert _inbox(teacher) == [(student.id, "comment_reply", lesson.title)]


@pytest.mark.django_db
def test_replies_to_a_review_are_listed_and_tell_its_author(teacher, student):
    review = ReviewFactory(course__teacher=teacher, student=student)
    course = review.course
    other = StudentFactory()
    url = f"/api/reviews/{review.id}/replies/"
    assert _post(None, url, {"body": "Hi"}).status_code == 401
    assert _post(other, url, {"body": "Hi"}).status_code == 403

    for user in (student, other):
        EnrollmentFactory(course=course, student=user)
    assert _post(teacher, url, {"body": " "}).status_code == 400
    for user, body in ((teacher, "Thanks!"), (other, "Same"), (student, "Nice")):
        assert _post(user, url, {"body": body}).status_code == 201

    [listed] = _request(None, "get", f"/api/courses/{course.id}/reviews/").data
    assert [(reply["author"]["id"], reply["body"]) for reply in listed["replies"]] == [
        (teacher.id, "Thanks!"),
        (other.id, "Same"),
        (student.id, "Nice"),
    ]
    assert _inbox(student) == [
        (other.id, "review_reply", course.title),
        (teacher.id, "review_reply", course.title),
    ]
    assert _inbox(teacher) == [
        (student.id, "comment", course.title),
        (other.id, "comment", course.title),
    ]
    assert _inbox(other) == []


@pytest.mark.django_db
def test_reviews_of_a_draft_can_only_be_answered_by_its_teacher(teacher, student):
    draft = CourseFactory(teacher=teacher, status=CourseStatus.DRAFT)
    EnrollmentFactory(course=draft, student=student)
    url = f"/api/reviews/{ReviewFactory(course=draft).id}/replies/"
    assert _post(student, url, {"body": "Hi"}).status_code == 404
    assert _post(teacher, url, {"body": "Hi"}).status_code == 201


@pytest.mark.django_db
def test_only_its_author_or_the_teacher_can_delete_a_reply(teacher, student):
    review = ReviewFactory(course__teacher=teacher, student=student)
    author = StudentFactory()

    def delete(user):
        reply = ReviewReply.objects.create(review=review, author=author, body="Hi")
        return _request(user, "delete", f"/api/review-replies/{reply.id}/").status_code

    # Writing the review gives no power over the replies
    assert delete(student) == 403
    assert delete(None) == 401
    assert review.replies.count() == 2
    assert delete(author) == 204
    assert delete(teacher) == 204
    assert review.replies.count() == 2


@pytest.mark.django_db
def test_reading_leaves_newer_ones_and_other_peoples_unread(teacher):
    someone_elses = NotificationFactory()
    older, shown, newer = NotificationFactory.create_batch(3, recipient=teacher)
    assert _post(None, f"/api/notifications/{shown.id}/read/").status_code == 401
    assert _post(teacher, f"/api/notifications/{shown.id}/read/").status_code == 204

    results = _request(teacher, "get", "/api/notifications/").data["results"]
    assert {item["id"]: item["is_read"] for item in results} == {
        older.id: True,
        shown.id: True,
        newer.id: False,
    }
    someone_elses.refresh_from_db()
    assert not someone_elses.is_read


@pytest.mark.django_db
def test_notifications_about_a_draft_are_hidden_from_students(teacher, student):
    course = CourseFactory(teacher=teacher)
    for user in (teacher, student):
        NotificationFactory(recipient=user, course=course)
    assert len(_inbox(student)) == 1

    course.status = CourseStatus.DRAFT
    course.save()
    assert _inbox(student) == []
    assert len(_inbox(teacher)) == 1


@pytest.mark.django_db
def test_clearing_only_removes_your_own(teacher, student):
    for user in (teacher, student):
        NotificationFactory(recipient=user)
    assert _request(None, "delete", "/api/notifications/").status_code == 401
    assert _request(teacher, "delete", "/api/notifications/").status_code == 204
    assert _inbox(teacher) == []
    assert len(_inbox(student)) == 1


@pytest.mark.django_db
def test_notifications_need_a_login():
    assert _request(None, "get", "/api/notifications/").status_code == 401
