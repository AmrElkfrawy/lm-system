from django.conf import settings
from django.db import models

from .base import TimeStampedModel


class ReviewReply(TimeStampedModel):
    review = models.ForeignKey(
        "api.Review",
        on_delete=models.CASCADE,
        related_name="replies",
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="review_replies",
    )
    body = models.TextField()

    class Meta:
        ordering = ["created_at"]
        verbose_name_plural = "review replies"

    def __str__(self):
        return f"ReviewReply(review={self.review_id}, author={self.author_id})"

    @property
    def course(self):
        return self.review.course
