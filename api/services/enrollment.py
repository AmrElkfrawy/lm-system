from django.db import transaction

from api.models import Enrollment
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
    with transaction.atomic():
        if not course.is_free:
            payment = create_payment(student, course)
        enrollment = Enrollment.objects.create(student=student, course=course)
    return enrollment, payment
