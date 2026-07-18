from django.conf import settings
from django.db import models

from .base import TimeStampedModel


def normalize_pair(user1, user2):
    """Return (user_a, user_b) with user_a.id < user_b.id for canonical pairing."""
    if user1.id < user2.id:
        return user1, user2
    return user2, user1


class Conversation(TimeStampedModel):
    user_a = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="conversations_as_a",
    )
    user_b = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="conversations_as_b",
    )
    last_message_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-last_message_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["user_a", "user_b"],
                name="unique_conversation_pair",
            ),
        ]
        indexes = [
            models.Index(fields=["-last_message_at"]),
        ]

    def __str__(self):
        return f"Conversation({self.user_a_id}, {self.user_b_id})"

    def get_other_user(self, user):
        if self.user_a_id == user.id:
            return self.user_b
        return self.user_a


class ConversationParticipant(TimeStampedModel):
    conversation = models.ForeignKey(
        Conversation,
        on_delete=models.CASCADE,
        related_name="participants",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="conversation_participations",
    )
    last_read_message = models.ForeignKey(
        "api.Message",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
    )
    last_read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = ("conversation", "user")

    def __str__(self):
        return f"Participant(conversation={self.conversation_id}, user={self.user_id})"
