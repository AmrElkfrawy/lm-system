from django.db.models import Count, IntegerField, OuterRef, Subquery
from django.db.models.functions import Coalesce

from api.models import Course, Enrollment, Lesson
from api.selectors.course import _with_stats


def _count_per_course(lessons):
    # A subquery, because joining lessons to the review stats multiplies rows
    counts = (
        lessons.filter(section__course=OuterRef("pk"))
        .order_by()
        .values("section__course")
        .annotate(total=Count("pk"))
        .values("total")
    )
    return Coalesce(Subquery(counts, output_field=IntegerField()), 0)


def get_enrolled_courses(student):
    """Courses a student is enrolled in, with their lesson progress."""
    course_ids = list(
        Enrollment.objects.filter(student=student).values_list("course_id", flat=True)
    )
    completed = Lesson.objects.filter(
        progress__student=student, progress__is_completed=True
    )
    return _with_stats(Course.objects.filter(id__in=course_ids)).annotate(
        total_lessons=_count_per_course(Lesson.objects.all()),
        completed_lessons=_count_per_course(completed),
    )
