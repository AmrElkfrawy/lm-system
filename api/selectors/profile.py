from django.core.exceptions import ObjectDoesNotExist

from api.models import Role


def get_profile_for_user(user):
    """Return the role-specific profile instance for a user, or None."""
    try:
        if user.role == Role.STUDENT:
            return user.student_profile
        if user.role == Role.TEACHER:
            return user.teacher_profile
    except ObjectDoesNotExist:
        return None
    return None
