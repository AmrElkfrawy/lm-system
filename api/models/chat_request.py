from django.conf import settings
from django.db import models
from django.db.models import Q

from .base import TimeStampedModel


class ChatRequestStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    ACCEPTED = "accepted", "Accepted"
    REJECTED = "rejected", "Rejected"


class ChatRequest(TimeStampedModel):
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sent_chat_requests",
    )
    receiver = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="received_chat_requests",
    )
    status = models.CharField(
        max_length=10,
        choices=ChatRequestStatus.choices,
        default=ChatRequestStatus.PENDING,
    )

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["receiver", "status"]),
            models.Index(fields=["sender", "receiver"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["sender", "receiver"],
                condition=Q(status="pending"),
                name="unique_pending_chat_request",
            ),
        ]

    def __str__(self):
        return f"ChatRequest({self.sender_id}->{self.receiver_id}, {self.status})"
