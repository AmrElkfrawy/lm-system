import uuid

from django.conf import settings
from django.db import models


class PaymentStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    COMPLETED = "completed", "Completed"
    FAILED = "failed", "Failed"


class Payment(models.Model):
    """A course purchase. It stays pending until Stripe says it was paid.

    The oldest ones have the provider ``mock``: nobody was charged for those.
    """

    # PROTECT: payments are kept for refunds and earnings, so a paid course or a
    # student who paid can't be deleted
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="payments",
    )
    course = models.ForeignKey(
        "api.Course",
        on_delete=models.PROTECT,
        related_name="payments",
    )
    amount = models.DecimalField(max_digits=8, decimal_places=2)
    status = models.CharField(
        max_length=10, choices=PaymentStatus.choices, default=PaymentStatus.PENDING
    )
    provider = models.CharField(max_length=50, default="stripe")
    # The Stripe page it can be paid on
    checkout_id = models.CharField(max_length=255, blank=True)
    reference = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    # Not created_at: a new click reuses the pending payment, so it can be paid months later
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Payment({self.reference}, {self.status})"
