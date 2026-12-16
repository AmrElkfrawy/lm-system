from django.core.validators import FileExtensionValidator
from django.db import models

from .base import TimeStampedModel

VIDEO_EXTENSIONS = ["mp4", "mov", "webm", "mkv", "avi"]
PDF_EXTENSIONS = ["pdf"]


class LessonContentType(models.TextChoices):
    VIDEO = "video", "Video"
    PDF = "pdf", "PDF"


class Lesson(TimeStampedModel):
    section = models.ForeignKey(
        "api.Section",
        on_delete=models.CASCADE,
        related_name="lessons",
    )
    title = models.CharField(max_length=255)
    caption = models.TextField(blank=True)
    content_type = models.CharField(
        max_length=10,
        choices=LessonContentType.choices,
        default=LessonContentType.VIDEO,
    )
    video = models.FileField(
        upload_to="lesson_videos/",
        null=True,
        blank=True,
        validators=[FileExtensionValidator(allowed_extensions=VIDEO_EXTENSIONS)],
    )
    pdf = models.FileField(
        upload_to="lesson_pdfs/",
        null=True,
        blank=True,
        validators=[FileExtensionValidator(allowed_extensions=PDF_EXTENSIONS)],
    )
    duration_seconds = models.PositiveIntegerField(null=True, blank=True)
    order = models.PositiveIntegerField(default=0)
    is_free = models.BooleanField(default=False)

    class Meta:
        ordering = ["order", "-updated_at", "id"]

    def __str__(self):
        return self.title

    @property
    def course(self):
        return self.section.course

    @property
    def content_file(self):
        if self.content_type == LessonContentType.PDF:
            return self.pdf
        return self.video
