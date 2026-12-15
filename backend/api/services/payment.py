"""Payment service.

This is a mock/placeholder implementation: payments are created already
completed via a ``mock`` provider. The public functions below form the seam a
real gateway (e.g. Stripe) should implement later:

- ``initiate_payment`` -> create a pending payment / gateway intent.
- ``confirm_payment`` -> mark a payment completed after gateway confirmation.
- ``create_payment`` -> convenience that does both atomically (current default).

Enrollment code depends only on ``create_payment`` returning a completed
``Payment``, so swapping in a real provider will not touch callers.
"""

from api.models import Payment, PaymentStatus


def initiate_payment(student, course):
    return Payment.objects.create(
        student=student,
        course=course,
        amount=course.price,
        status=PaymentStatus.PENDING,
        provider="mock",
    )


def confirm_payment(payment):
    payment.status = PaymentStatus.COMPLETED
    payment.save(update_fields=["status"])
    return payment


def create_payment(student, course):
    """Create and immediately complete a (mock) payment for a course."""
    payment = initiate_payment(student, course)
    return confirm_payment(payment)
