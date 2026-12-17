"""Who is told about what. Call these after saving the new object."""

from api.models import Notification, NotificationKind


def _notify(actor, kinds, course, lesson=None):
    """``kinds`` maps each recipient's id to the kind of notification they get."""
    Notification.objects.bulk_create(
        [
            Notification(
                recipient_id=user_id,
                actor=actor,
                kind=kind,
                course=course,
                lesson=lesson,
            )
            for user_id, kind in kinds.items()
            # Nobody needs to hear about what they did themselves
            if user_id != actor.id
        ]
    )


def notify_enrollment(enrollment):
    course = enrollment.course
    kinds = {course.teacher_id: NotificationKind.ENROLLMENT}
    _notify(enrollment.student, kinds, course)


def notify_review(review):
    course = review.course
    _notify(review.student, {course.teacher_id: NotificationKind.REVIEW}, course)


def notify_review_reply(reply):
    kinds = {
        reply.course.teacher_id: NotificationKind.COMMENT,
        reply.review.student_id: NotificationKind.REVIEW_REPLY,
    }
    _notify(reply.author, kinds, reply.course)


def notify_comment(comment):
    kinds = {comment.course.teacher_id: NotificationKind.COMMENT}
    if comment.parent:
        # Replaces the line above if the teacher wrote the parent
        kinds[comment.parent.author_id] = NotificationKind.COMMENT_REPLY
    _notify(comment.author, kinds, comment.course, comment.lesson)
