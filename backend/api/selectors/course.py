from django.db.models import Avg, Count, Max

from api.models import Course, CourseStatus, Enrollment


def _with_stats(queryset):
    return queryset.select_related("teacher", "category").annotate(
        average_rating=Avg("reviews__rating"),
        reviews_count=Count("reviews", distinct=True),
    )


def get_published_courses():
    return _with_stats(Course.objects.filter(status=CourseStatus.PUBLISHED))


def get_teaching_courses(teacher):
    """Every course a teacher owns, drafts included."""
    return _with_stats(Course.objects.filter(teacher=teacher)).order_by("-created_at")


def get_profile_courses(user):
    """Published courses for a person's profile: enrolled in, or taught."""
    courses = get_published_courses().order_by("-created_at")
    if user.is_student:
        return courses.filter(id__in=user.enrollments.values("course"))
    return courses.filter(teacher=user)


def get_all_courses_with_stats():
    return _with_stats(Course.objects.all())


def get_course_for_view(course_id, user):
    """Return a course with stats if the user is allowed to view it, else None.

    Published courses are public. Draft courses are visible only to their owning
    teacher or an admin.
    """
    course = (
        _with_stats(Course.objects.all())
        .prefetch_related("sections__lessons")
        .filter(id=course_id)
        .first()
    )
    if course is None:
        return None
    if course.status == CourseStatus.PUBLISHED:
        return course
    if is_course_owner(user, course):
        return course
    return None


def get_next_order(items):
    """The ``order`` that puts a new section or lesson after the existing ones."""
    return (items.aggregate(last=Max("order"))["last"] or 0) + 1


def is_enrolled(user, course):
    if not (user and user.is_authenticated):
        return False
    return Enrollment.objects.filter(student=user, course=course).exists()


def is_course_owner(user, course):
    if not (user and user.is_authenticated):
        return False
    return user.is_admin or course.teacher_id == user.id
