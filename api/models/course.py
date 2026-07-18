from decimal import Decimal

from django.conf import settings
from django.db import models

from .base import TimeStampedModel


class CourseStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    PUBLISHED = "published", "Published"


class Course(TimeStampedModel):
    teacher = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="courses",
    )
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    category = models.ForeignKey(
        "api.Category",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="courses",
    )
    thumbnail = models.ImageField(
        upload_to="course_thumbnails/", null=True, blank=True
    )
    price = models.DecimalField(
        max_digits=8, decimal_places=2, default=Decimal("0.00")
    )
    status = models.CharField(
        max_length=10, choices=CourseStatus.choices, default=CourseStatus.DRAFT
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title

    @property
    def is_free(self):
        return self.price <= 0

    @property
    def is_published(self):
        return self.status == CourseStatus.PUBLISHED
