from django.conf import settings
from django.db import models


class NotificationKind(models.TextChoices):
    ENROLLMENT = "enrollment", "Enrollment"
    REVIEW = "review", "Review"
    REVIEW_REPLY = "review_reply", "Reply to a review"
    COMMENT = "comment", "Comment"
    COMMENT_REPLY = "comment_reply", "Reply to a comment"


class Notification(models.Model):
    """Tells ``recipient`` what ``actor`` did. Deleted after a week or two."""

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="+",
    )
    kind = models.CharField(max_length=20, choices=NotificationKind.choices)
    course = models.ForeignKey(
        "api.Course",
        on_delete=models.CASCADE,
        related_name="+",
    )
    # Only set when it happened under a lesson
    lesson = models.ForeignKey(
        "api.Lesson",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="+",
    )
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]

    def __str__(self):
        return f"Notification({self.kind}, recipient={self.recipient_id})"
