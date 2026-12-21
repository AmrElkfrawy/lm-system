from django.utils.translation import gettext_lazy as _

from rest_framework.permissions import BasePermission

from api.models import Role


class IsStudent(BasePermission):
    message = _("Only students can perform this action.")

    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated and request.user.is_student
        )


class IsTeacher(BasePermission):
    message = _("Only teachers can perform this action.")

    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated and request.user.is_teacher
        )


class IsAdmin(BasePermission):
    message = _("Only admins can perform this action.")

    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated and request.user.is_admin
        )


class IsTeacherOrAdmin(BasePermission):
    message = _("Only teachers or admins can perform this action.")

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.has_role(Role.TEACHER, Role.ADMIN)
        )


def _resolve_course(obj):
    """Return the Course an object belongs to (Course, Section, or Lesson)."""
    from api.models import Course, Lesson, Section

    if isinstance(obj, Course):
        return obj
    if isinstance(obj, Section):
        return obj.course
    if isinstance(obj, Lesson):
        return obj.section.course
    return getattr(obj, "course", None)


class IsCourseOwner(BasePermission):
    """Object-level: only the owning teacher (or an admin) may modify."""

    message = _("You do not have permission to modify this course.")

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not (user and user.is_authenticated):
            return False
        if user.is_admin:
            return True
        course = _resolve_course(obj)
        return course is not None and course.teacher_id == user.id


class IsEnrolledOrPreview(BasePermission):
    """Object-level gate for lesson content.

    Access is granted when the lesson is a free preview, the requester is the
    owning teacher or an admin, or the requester is a student enrolled in the
    lesson's course.
    """

    message = _("Enroll in this course to access this lesson.")

    def has_object_permission(self, request, view, obj):
        from api.models import Enrollment

        lesson = obj
        if lesson.is_free:
            return True

        user = request.user
        if not (user and user.is_authenticated):
            return False
        if user.is_admin:
            return True

        course = lesson.section.course
        if course.teacher_id == user.id:
            return True

        return Enrollment.objects.filter(student=user, course=course).exists()


class IsReviewAuthor(BasePermission):
    message = _("You can only modify your own review.")

    def has_object_permission(self, request, view, obj):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (user.is_admin or obj.student_id == user.id)
        )


class IsCommentAuthor(BasePermission):
    message = _("You can only modify your own comment.")

    def has_object_permission(self, request, view, obj):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (user.is_admin or obj.author_id == user.id)
        )


class IsCommentAuthorOrModerator(BasePermission):
    """Comment author, the owning course teacher, or an admin may delete."""

    message = _("You cannot delete this comment.")

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not (user and user.is_authenticated):
            return False
        if user.is_admin or obj.author_id == user.id:
            return True
        return obj.course.teacher_id == user.id


class IsChatRequestReceiver(BasePermission):
    message = _("Only the receiver can respond to this chat request.")

    def has_object_permission(self, request, view, obj):
        user = request.user
        return bool(user and user.is_authenticated and obj.receiver_id == user.id)


class IsConversationParticipant(BasePermission):
    message = _("You are not a participant in this conversation.")

    def has_object_permission(self, request, view, obj):
        from api.selectors.messaging import is_conversation_participant

        user = request.user
        if not (user and user.is_authenticated):
            return False
        conversation = getattr(obj, "conversation", obj)
        return is_conversation_participant(user, conversation)


class IsMessageSender(BasePermission):
    message = _("You can only modify your own messages.")

    def has_object_permission(self, request, view, obj):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (user.is_admin or obj.sender_id == user.id)
        )
