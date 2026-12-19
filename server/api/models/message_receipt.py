from django.conf import settings
from django.db import models


class MessageReceipt(models.Model):
    message = models.ForeignKey(
        "api.Message",
        on_delete=models.CASCADE,
        related_name="receipts",
    )
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="message_receipts",
    )
    delivered_at = models.DateTimeField(null=True, blank=True)
    seen_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("message", "recipient")
        indexes = [
            models.Index(fields=["recipient", "seen_at"]),
        ]

    def __str__(self):
        return (
            f"MessageReceipt(message={self.message_id}, recipient={self.recipient_id})"
        )
