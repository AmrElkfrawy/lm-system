from django.conf import settings
from django.db import models

from .base import TimeStampedModel


class Comment(TimeStampedModel):
    lesson = models.ForeignKey(
        "api.Lesson",
        on_delete=models.CASCADE,
        related_name="comments",
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="comments",
    )
    body = models.TextField()
    parent = models.ForeignKey(
        "self",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="replies",
    )

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"Comment(lesson={self.lesson_id}, author={self.author_id})"

    @property
    def course(self):
        return self.lesson.course

    @property
    def is_reply(self):
        return self.parent_id is not None
