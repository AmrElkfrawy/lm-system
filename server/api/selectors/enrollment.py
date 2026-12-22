from django.db.models import OuterRef, Subquery

from api.models import Course, Enrollment, Lesson
from api.selectors.course import _count_per_course, _with_stats


def get_enrolled_courses(student):
    """Courses a student is enrolled in, with their lesson progress."""
    course_ids = list(
        Enrollment.objects.filter(student=student).values_list("course_id", flat=True)
    )
    completed = Lesson.objects.filter(
        progress__student=student, progress__is_completed=True
    )
    # In the order the course page lists them
    remaining = (
        Lesson.objects.filter(section__course=OuterRef("pk"))
        .exclude(pk__in=completed)
        .order_by("section", *Lesson._meta.ordering)
    )
    return _with_stats(Course.objects.filter(id__in=course_ids)).annotate(
        total_lessons=_count_per_course(Lesson.objects.all(), "section__course"),
        completed_lessons=_count_per_course(completed, "section__course"),
        next_lesson_id=Subquery(remaining.values("pk")[:1]),
    )
