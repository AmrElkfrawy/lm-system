from datetime import timedelta

from django.db.models import Avg, Count, IntegerField, Max, OuterRef, Subquery, Sum
from django.db.models.functions import Coalesce, TruncMonth
from django.utils import timezone

from api.models import Course, CourseStatus, Enrollment, Payment, PaymentStatus


def _count_per_course(rows, course_field):
    # A subquery, because joining these rows to the review stats multiplies rows
    counts = (
        rows.filter(**{course_field: OuterRef("pk")})
        .order_by()
        .values(course_field)
        .annotate(total=Count("pk"))
        .values("total")
    )
    return Coalesce(Subquery(counts, output_field=IntegerField()), 0)


def _with_stats(queryset):
    return queryset.select_related("teacher", "category").annotate(
        average_rating=Avg("reviews__rating"),
        reviews_count=Count("reviews", distinct=True),
        students_count=_count_per_course(Enrollment.objects.all(), "course"),
    )


def get_published_courses():
    return _with_stats(Course.objects.filter(status=CourseStatus.PUBLISHED))


def get_teaching_courses(teacher):
    """Every course a teacher owns, drafts included."""
    return _with_stats(Course.objects.filter(teacher=teacher)).order_by("-created_at")


def get_teaching_stats(teacher):
    """A teacher's students and earnings, in all and for each of the last 12 months.

    A student in two of their courses counts twice.
    """
    enrollments = Enrollment.objects.filter(course__teacher=teacher)
    # Nobody was charged for the old mock payments
    payments = Payment.objects.filter(
        course__teacher=teacher, status=PaymentStatus.COMPLETED
    ).exclude(provider="mock")

    months = [timezone.localdate().replace(day=1)]
    for _ in range(11):
        months.insert(0, (months[0] - timedelta(days=1)).replace(day=1))
    students = _per_month(enrollments, "enrolled_at", Count("pk"), months[0])
    earnings = _per_month(payments, "paid_at", Sum("amount"), months[0])
    return {
        "students": enrollments.count(),
        "earnings": payments.aggregate(total=Sum("amount"))["total"] or 0,
        "months": [
            {
                "month": month,
                "students": students.get(month, 0),
                "earnings": earnings.get(month, 0),
            }
            for month in months
        ],
    }


def _per_month(queryset, date_field, total, since):
    rows = (
        queryset.filter(**{f"{date_field}__date__gte": since})
        .values(month=TruncMonth(date_field))
        .annotate(total=total)
    )
    return {row["month"].date(): row["total"] for row in rows}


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
