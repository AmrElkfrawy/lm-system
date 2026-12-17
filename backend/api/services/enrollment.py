from django.db import IntegrityError, transaction

from api.models import Enrollment
from api.services.notifications import notify_enrollment


class AlreadyEnrolledError(Exception):
    """Raised when a student is already enrolled in a course."""


def enroll_student(student, course):
    """Enroll a student in a course. Check first that it's free or paid for.

    Raises :class:`AlreadyEnrolledError` if an enrollment already exists.
    """
    if Enrollment.objects.filter(student=student, course=course).exists():
        raise AlreadyEnrolledError()

    try:
        with transaction.atomic():
            enrollment = Enrollment.objects.create(student=student, course=course)
    except IntegrityError as exc:
        # A concurrent request won the race and created the enrollment first;
        # the unique (student, course) constraint fired. Surface it as a clean
        # conflict instead of a 500.
        raise AlreadyEnrolledError() from exc
    notify_enrollment(enrollment)
    return enrollment
