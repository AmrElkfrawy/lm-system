from django.conf import settings
from django.db import models

from .base import TimeStampedModel
from .interest import Interest
from .skill import Skill


class EducationLevel(models.TextChoices):
    HIGH_SCHOOL = "high_school", "High School"
    BACHELOR = "bachelor", "Bachelor"
    MASTER = "master", "Master"
    PHD = "phd", "PhD"
    OTHER = "other", "Other"


class StudentProfile(TimeStampedModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="student_profile",
    )
    bio = models.TextField(blank=True)
    avatar = models.ImageField(upload_to="avatars/", null=True, blank=True)
    education_level = models.CharField(
        max_length=20, choices=EducationLevel.choices, blank=True
    )
    learning_goal = models.CharField(max_length=255, blank=True)
    interests = models.ManyToManyField(Interest, blank=True, related_name="students")

    def __str__(self):
        return f"StudentProfile({self.user.email})"


class TeacherProfile(TimeStampedModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="teacher_profile",
    )
    bio = models.TextField(blank=True)
    avatar = models.ImageField(upload_to="avatars/", null=True, blank=True)
    headline = models.CharField(max_length=255, blank=True)
    years_of_experience = models.PositiveIntegerField(default=0)
    website = models.URLField(blank=True)
    linkedin = models.URLField(blank=True)
    is_verified = models.BooleanField(default=False)
    skills = models.ManyToManyField(Skill, blank=True, related_name="teachers")

    def __str__(self):
        return f"TeacherProfile({self.user.email})"
