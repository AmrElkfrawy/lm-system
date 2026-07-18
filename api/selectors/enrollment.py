from api.models import Course, Enrollment
from api.selectors.course import _with_stats


def get_enrolled_courses(student):
    course_ids = list(
        Enrollment.objects.filter(student=student).values_list("course_id", flat=True)
    )
    return _with_stats(Course.objects.filter(id__in=course_ids))
