from django.db import IntegrityError, transaction

from api.models import Enrollment
from api.services.notifications import notify_enrollment
from api.services.payment import create_payment


class AlreadyEnrolledError(Exception):
    """Raised when a student is already enrolled in a course."""


def enroll_student(student, course):
    """Enroll a student in a course.

    Free courses enroll directly. Paid courses run through the (mock) payments
    service first, then enroll. Returns ``(enrollment, payment)`` where
    ``payment`` is ``None`` for free courses.

    Raises :class:`AlreadyEnrolledError` if an enrollment already exists.
    """
    if Enrollment.objects.filter(student=student, course=course).exists():
        raise AlreadyEnrolledError()

    payment = None
    try:
        with transaction.atomic():
            if not course.is_free:
                payment = create_payment(student, course)
            enrollment = Enrollment.objects.create(student=student, course=course)
    except IntegrityError as exc:
        # A concurrent request won the race and created the enrollment first;
        # the unique (student, course) constraint fired. Surface it as a clean
        # conflict instead of a 500, and roll back any payment created above.
        raise AlreadyEnrolledError() from exc
    notify_enrollment(enrollment)
    return enrollment, payment
