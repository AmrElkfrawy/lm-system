from api.models import Lesson, LessonProgress


def get_course_progress(student, course):
    total = Lesson.objects.filter(section__course=course).count()
    completed_ids = list(
        LessonProgress.objects.filter(
            student=student,
            lesson__section__course=course,
            is_completed=True,
        ).values_list("lesson_id", flat=True)
    )
    completed = len(completed_ids)
    percent = round((completed / total) * 100, 2) if total else 0.0
    return {
        "total_lessons": total,
        "completed_lessons": completed,
        "percent_complete": percent,
        "completed_lesson_ids": completed_ids,
    }
