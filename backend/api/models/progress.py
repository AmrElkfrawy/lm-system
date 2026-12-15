from django.conf import settings
from django.db import models

from .base import TimeStampedModel


class LessonProgress(TimeStampedModel):
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="lesson_progress",
    )
    lesson = models.ForeignKey(
        "api.Lesson",
        on_delete=models.CASCADE,
        related_name="progress",
    )
    is_completed = models.BooleanField(default=False)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = ("student", "lesson")
        ordering = ["-updated_at"]

    def __str__(self):
        return (
            f"LessonProgress(student={self.student_id}, "
            f"lesson={self.lesson_id}, completed={self.is_completed})"
        )
