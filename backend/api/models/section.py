from django.db import models

from .base import TimeStampedModel


class Section(TimeStampedModel):
    course = models.ForeignKey(
        "api.Course",
        on_delete=models.CASCADE,
        related_name="sections",
    )
    title = models.CharField(max_length=255)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "-updated_at", "id"]

    def __str__(self):
        return f"{self.course_id} - {self.title}"
