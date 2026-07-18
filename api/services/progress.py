from django.utils import timezone

from api.models import LessonProgress


def mark_lesson_complete(student, lesson):
    progress, _ = LessonProgress.objects.get_or_create(student=student, lesson=lesson)
    progress.is_completed = True
    progress.completed_at = timezone.now()
    progress.save(update_fields=["is_completed", "completed_at", "updated_at"])
    return progress


def mark_lesson_incomplete(student, lesson):
    progress, _ = LessonProgress.objects.get_or_create(student=student, lesson=lesson)
    progress.is_completed = False
    progress.completed_at = None
    progress.save(update_fields=["is_completed", "completed_at", "updated_at"])
    return progress
