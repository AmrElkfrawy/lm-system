import logging

import stripe
from django.db import IntegrityError
from django.db.models import ProtectedError
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils.translation import gettext as _

from rest_framework import generics, status
from rest_framework.exceptions import NotAuthenticated
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from api.apis.courses.serializers import (
    CategorySerializer,
    CommentCreateSerializer,
    CommentSerializer,
    CourseDetailSerializer,
    CourseListSerializer,
    CourseWriteSerializer,
    EnrolledCourseSerializer,
    EnrollmentSerializer,
    LessonSerializer,
    LessonWriteSerializer,
    PublicProfileSerializer,
    ReviewReplySerializer,
    ReviewSerializer,
    SectionSerializer,
    SectionWriteSerializer,
)
from api.models import (
    Category,
    Comment,
    Course,
    Enrollment,
    Lesson,
    Review,
    ReviewReply,
    Section,
    User,
)
from api.permissions import (
    IsCommentAuthor,
    IsCommentAuthorOrModerator,
    IsCourseOwner,
    IsEnrolledOrPreview,
    IsReviewAuthor,
    IsStudent,
    IsTeacher,
    IsTeacherOrAdmin,
)
from api.selectors import (
    get_course_for_view,
    get_course_progress,
    get_enrolled_courses,
    get_published_courses,
    get_teaching_courses,
    get_teaching_stats,
    is_course_owner,
    is_enrolled,
)
from api.services import (
    AlreadyEnrolledError,
    AlreadyPaidError,
    enroll_student,
    mark_lesson_complete,
    mark_lesson_incomplete,
    start_checkout,
)
from api.services.notifications import (
    notify_comment,
    notify_review,
    notify_review_reply,
)

logger = logging.getLogger(__name__)


class CoursePagination(PageNumberPagination):
    page_size = 12
    page_size_query_param = "page_size"
    max_page_size = 100


class RequestLoggingMixin:
    """Log every request handled by the view (HTTP method + path)."""

    def initial(self, request, *args, **kwargs):
        logger.info("%s %s", request.method, request.get_full_path())
        super().initial(request, *args, **kwargs)


def _truthy(value):
    return str(value).lower() in ("true", "1", "yes")


def _check_object_permission(view, request, permission_class, obj):
    permission = permission_class()
    if not permission.has_object_permission(request, view, obj):
        message = getattr(permission, "message", None)
        view.permission_denied(request, message=message)


def _hide_draft(request, course):
    """Answer 404 to anyone who may not know this course exists."""
    if not (course.is_published or is_course_owner(request.user, course)):
        raise Http404


def _enrolled_context(request, course):
    enrolled = is_enrolled(request.user, course)
    return {
        "request": request,
        "is_enrolled": enrolled,
        "enrolled_course_ids": {course.id} if enrolled else set(),
    }


def _lesson_list_context(request, course):
    enrolled = is_enrolled(request.user, course)
    return {
        "request": request,
        "enrolled_course_ids": {course.id} if enrolled else set(),
    }


def _can_track(user, lesson):
    if lesson.is_free:
        return True
    return Enrollment.objects.filter(
        student=user, course=lesson.section.course
    ).exists()


# --- Categories --------------------------------------------------------------


class CategoryListView(RequestLoggingMixin, generics.ListAPIView):
    """Read-only list for catalog filters. Admins edit categories elsewhere."""

    permission_classes = [AllowAny]
    queryset = Category.objects.all()
    serializer_class = CategorySerializer


# --- Courses -----------------------------------------------------------------


class CourseListCreateView(RequestLoggingMixin, generics.ListCreateAPIView):
    """Catalog list (filtered/ordered/paginated) + course creation."""

    pagination_class = CoursePagination
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filterset_fields = {"category": ["exact"], "title": ["icontains"]}
    search_fields = ["title", "description"]
    ordering_fields = ["created_at", "price", "average_rating"]
    ordering = ["-created_at"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsTeacherOrAdmin()]
        return [AllowAny()]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return CourseWriteSerializer
        return CourseListSerializer

    def get_queryset(self):
        qs = get_published_courses()
        is_free = self.request.query_params.get("is_free")
        if is_free is not None:
            if _truthy(is_free):
                qs = qs.filter(price__lte=0)
            else:
                qs = qs.filter(price__gt=0)
        return qs

    def perform_create(self, serializer):
        serializer.save(teacher=self.request.user)
        logger.info("Course created by user %s", self.request.user.id)


class CourseDetailView(RequestLoggingMixin, APIView):
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.request.method in ("PATCH", "PUT", "DELETE"):
            return [IsAuthenticated()]
        return [AllowAny()]

    def get(self, request, pk):
        course = get_course_for_view(pk, request.user)
        if course is None:
            return Response(
                {"detail": _("Not found.")}, status=status.HTTP_404_NOT_FOUND
            )
        serializer = CourseDetailSerializer(
            course, context=_enrolled_context(request, course)
        )
        return Response(serializer.data)

    def patch(self, request, pk):
        course = get_object_or_404(Course, pk=pk)
        _check_object_permission(self, request, IsCourseOwner, course)
        serializer = CourseWriteSerializer(
            course, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        logger.info("Course %s updated by user %s", course.id, request.user.id)
        return Response(serializer.data)

    def delete(self, request, pk):
        course = get_object_or_404(Course, pk=pk)
        _check_object_permission(self, request, IsCourseOwner, course)
        try:
            course.delete()
        except ProtectedError:
            # Its payments must be kept, and an open checkout could still be paid
            return Response(
                {
                    "detail": _(
                        "Students have paid or started paying for this course, "
                        "so it can't be deleted. Make it a draft instead."
                    )
                },
                status=status.HTTP_409_CONFLICT,
            )
        logger.info("Course %s deleted by user %s", pk, request.user.id)
        return Response(status=status.HTTP_204_NO_CONTENT)


class CourseEnrollView(RequestLoggingMixin, APIView):
    permission_classes = [IsStudent]

    def post(self, request, pk):
        course = get_object_or_404(Course, pk=pk)
        if not course.is_published and not is_course_owner(request.user, course):
            return Response(
                {"detail": _("Course is not available.")},
                status=status.HTTP_404_NOT_FOUND,
            )
        if not course.is_free:
            return Response(
                {"detail": _("This course is paid; use purchase instead.")},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            enrollment = enroll_student(request.user, course)
        except AlreadyEnrolledError:
            return Response(
                {"detail": _("Already enrolled in this course.")},
                status=status.HTTP_409_CONFLICT,
            )
        logger.info("User %s enrolled in course %s", request.user.id, course.id)
        return Response(
            {"enrollment": EnrollmentSerializer(enrollment).data},
            status=status.HTTP_201_CREATED,
        )


class CoursePurchaseView(RequestLoggingMixin, APIView):
    """Open a Stripe checkout. The webhook enrolls the student once it is paid."""

    permission_classes = [IsStudent]

    def post(self, request, pk):
        course = get_object_or_404(Course, pk=pk)
        if not course.is_published and not is_course_owner(request.user, course):
            return Response(
                {"detail": _("Course is not available.")},
                status=status.HTTP_404_NOT_FOUND,
            )
        if course.is_free:
            return Response(
                {"detail": _("This course is free; use enroll instead.")},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            checkout_url = start_checkout(
                request.user, course, request.build_absolute_uri
            )
        except AlreadyEnrolledError:
            return Response(
                {"detail": _("Already enrolled in this course.")},
                status=status.HTTP_409_CONFLICT,
            )
        except AlreadyPaidError:
            return Response(
                {
                    "detail": _(
                        "You already paid for this course. "
                        "It opens when Stripe confirms the payment."
                    )
                },
                status=status.HTTP_409_CONFLICT,
            )
        except stripe.StripeError:
            logger.exception("Could not open a checkout for course %s", course.id)
            return Response(
                {"detail": _("Payments are not available right now. Try again later.")},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response({"checkout_url": checkout_url}, status=status.HTTP_201_CREATED)


class CourseProgressView(RequestLoggingMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        course = get_object_or_404(Course, pk=pk)
        can_view = is_enrolled(request.user, course) or is_course_owner(
            request.user, course
        )
        if not can_view:
            return Response(
                {"detail": _("You are not enrolled in this course.")},
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response(get_course_progress(request.user, course))


class CourseSectionsView(RequestLoggingMixin, APIView):
    """Nested list/create of sections under a course."""

    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated()]
        return [AllowAny()]

    def get(self, request, pk):
        course = get_object_or_404(Course, pk=pk)
        if not (course.is_published or is_course_owner(request.user, course)):
            return Response(
                {"detail": _("Not found.")}, status=status.HTTP_404_NOT_FOUND
            )
        serializer = SectionSerializer(
            course.sections.prefetch_related("lessons"),
            many=True,
            context=_enrolled_context(request, course),
        )
        return Response(serializer.data)

    def post(self, request, pk):
        course = get_object_or_404(Course, pk=pk)
        if not is_course_owner(request.user, course):
            return Response(
                {"detail": _("You do not have permission to modify this course.")},
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = SectionWriteSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save(course=course)
        logger.info(
            "Section created under course %s by user %s",
            course.id,
            request.user.id,
        )
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class CourseReviewsView(RequestLoggingMixin, APIView):
    """Nested list/create of reviews under a course."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated()]
        return [AllowAny()]

    def get(self, request, pk):
        course = get_object_or_404(Course, pk=pk)
        _hide_draft(request, course)
        qs = (
            Review.objects.filter(course=course)
            .select_related("student__student_profile")
            .prefetch_related("replies__author")
        )
        return Response(
            ReviewSerializer(qs, many=True, context={"request": request}).data
        )

    def post(self, request, pk):
        course = get_object_or_404(Course, pk=pk)
        if not request.user.is_student:
            return Response(
                {"detail": _("Only students can review courses.")},
                status=status.HTTP_403_FORBIDDEN,
            )
        if not is_enrolled(request.user, course):
            return Response(
                {"detail": _("You must be enrolled to review this course.")},
                status=status.HTTP_403_FORBIDDEN,
            )
        if Review.objects.filter(course=course, student=request.user).exists():
            return Response(
                {"detail": _("You have already reviewed this course.")},
                status=status.HTTP_409_CONFLICT,
            )
        serializer = ReviewSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        try:
            review = serializer.save(course=course, student=request.user)
        except IntegrityError:
            return Response(
                {"detail": _("You have already reviewed this course.")},
                status=status.HTTP_409_CONFLICT,
            )
        notify_review(review)
        logger.info(
            "Review created for course %s by user %s",
            course.id,
            request.user.id,
        )
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class MyCoursesView(RequestLoggingMixin, APIView):
    permission_classes = [IsStudent]

    def get(self, request):
        courses = get_enrolled_courses(request.user)
        data = EnrolledCourseSerializer(
            courses, many=True, context={"request": request}
        ).data
        return Response({"results": data})


class TeachingCoursesView(RequestLoggingMixin, APIView):
    permission_classes = [IsTeacher]

    def get(self, request):
        courses = get_teaching_courses(request.user)
        data = CourseListSerializer(
            courses, many=True, context={"request": request}
        ).data
        return Response({"results": data})


class TeachingStatsView(RequestLoggingMixin, APIView):
    permission_classes = [IsTeacher]

    def get(self, request):
        return Response(get_teaching_stats(request.user))


class PublicProfileView(RequestLoggingMixin, APIView):
    permission_classes = [AllowAny]

    def get(self, request, pk):
        user = get_object_or_404(User, pk=pk, is_active=True)
        # Teachers are part of the public catalog. Everyone else is only shown
        # to people with an account.
        if not user.is_teacher and not request.user.is_authenticated:
            raise NotAuthenticated()
        return Response(
            PublicProfileSerializer(user, context={"request": request}).data
        )


# --- Sections ----------------------------------------------------------------


class SectionDetailView(RequestLoggingMixin, APIView):
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.request.method in ("PATCH", "PUT", "DELETE"):
            return [IsAuthenticated()]
        return [AllowAny()]

    def _get_section(self, pk):
        return get_object_or_404(Section.objects.select_related("course"), pk=pk)

    def get(self, request, pk):
        section = self._get_section(pk)
        course = section.course
        if not (course.is_published or is_course_owner(request.user, course)):
            return Response(
                {"detail": _("Not found.")}, status=status.HTTP_404_NOT_FOUND
            )
        serializer = SectionSerializer(
            section, context=_enrolled_context(request, course)
        )
        return Response(serializer.data)

    def patch(self, request, pk):
        section = self._get_section(pk)
        _check_object_permission(self, request, IsCourseOwner, section)
        serializer = SectionWriteSerializer(
            section,
            data=request.data,
            partial=True,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        section = self._get_section(pk)
        _check_object_permission(self, request, IsCourseOwner, section)
        section.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class SectionLessonsView(RequestLoggingMixin, APIView):
    """Nested list/create of lessons under a section."""

    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated()]
        return [AllowAny()]

    def _get_section(self, pk):
        return get_object_or_404(Section.objects.select_related("course"), pk=pk)

    def get(self, request, pk):
        section = self._get_section(pk)
        course = section.course
        if not (course.is_published or is_course_owner(request.user, course)):
            return Response(
                {"detail": _("Not found.")}, status=status.HTTP_404_NOT_FOUND
            )
        serializer = LessonSerializer(
            section.lessons.all(),
            many=True,
            context=_lesson_list_context(request, course),
        )
        return Response(serializer.data)

    def post(self, request, pk):
        section = self._get_section(pk)
        course = section.course
        if not is_course_owner(request.user, course):
            return Response(
                {"detail": _("You do not have permission to modify this course.")},
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = LessonWriteSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save(section=section)
        logger.info(
            "Lesson created under section %s by user %s",
            section.id,
            request.user.id,
        )
        return Response(serializer.data, status=status.HTTP_201_CREATED)


# --- Lessons -----------------------------------------------------------------


class LessonDetailView(RequestLoggingMixin, APIView):
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.request.method in ("PATCH", "PUT", "DELETE"):
            return [IsAuthenticated()]
        return [AllowAny()]

    def _get_lesson(self, pk):
        return get_object_or_404(
            Lesson.objects.select_related("section", "section__course"), pk=pk
        )

    def get(self, request, pk):
        lesson = self._get_lesson(pk)
        _hide_draft(request, lesson.section.course)
        _check_object_permission(self, request, IsEnrolledOrPreview, lesson)
        serializer = LessonSerializer(lesson, context={"request": request})
        return Response(serializer.data)

    def patch(self, request, pk):
        lesson = self._get_lesson(pk)
        _check_object_permission(self, request, IsCourseOwner, lesson)
        serializer = LessonWriteSerializer(
            lesson,
            data=request.data,
            partial=True,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        lesson = self._get_lesson(pk)
        _check_object_permission(self, request, IsCourseOwner, lesson)
        lesson.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class LessonCompleteView(RequestLoggingMixin, APIView):
    permission_classes = [IsStudent]

    def post(self, request, pk):
        lesson = get_object_or_404(
            Lesson.objects.select_related("section", "section__course"), pk=pk
        )
        if not _can_track(request.user, lesson):
            return Response(
                {"detail": _("Enroll in this course to track progress.")},
                status=status.HTTP_403_FORBIDDEN,
            )
        progress = mark_lesson_complete(request.user, lesson)
        return Response(
            {
                "lesson": lesson.id,
                "is_completed": progress.is_completed,
                "completed_at": progress.completed_at,
            }
        )


class LessonIncompleteView(RequestLoggingMixin, APIView):
    permission_classes = [IsStudent]

    def post(self, request, pk):
        lesson = get_object_or_404(
            Lesson.objects.select_related("section", "section__course"), pk=pk
        )
        if not _can_track(request.user, lesson):
            return Response(
                {"detail": _("Enroll in this course to track progress.")},
                status=status.HTTP_403_FORBIDDEN,
            )
        progress = mark_lesson_incomplete(request.user, lesson)
        return Response(
            {
                "lesson": lesson.id,
                "is_completed": progress.is_completed,
                "completed_at": progress.completed_at,
            }
        )


class LessonCommentsView(RequestLoggingMixin, APIView):
    """Nested list/create of comments under a lesson (one-level replies)."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated()]
        return [AllowAny()]

    def get(self, request, pk):
        lesson = get_object_or_404(
            Lesson.objects.select_related("section", "section__course"), pk=pk
        )
        _hide_draft(request, lesson.section.course)
        _check_object_permission(self, request, IsEnrolledOrPreview, lesson)
        qs = (
            Comment.objects.filter(lesson=lesson, parent__isnull=True)
            .select_related("author")
            .prefetch_related("replies__author")
        )
        return Response(
            CommentSerializer(qs, many=True, context={"request": request}).data
        )

    def post(self, request, pk):
        lesson = get_object_or_404(
            Lesson.objects.select_related("section", "section__course"), pk=pk
        )
        course = lesson.section.course
        allowed = (
            request.user.is_admin
            or course.teacher_id == request.user.id
            or is_enrolled(request.user, course)
        )
        if not allowed:
            return Response(
                {"detail": _("You must be enrolled to comment on this lesson.")},
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = CommentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        parent = serializer.validated_data.get("parent")
        if parent is not None:
            if parent.lesson_id != lesson.id:
                return Response(
                    {"parent": _("Parent comment belongs to a different lesson.")},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if parent.parent_id is not None:
                return Response(
                    {"parent": _("Replies can only be one level deep.")},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        comment = Comment.objects.create(
            lesson=lesson,
            author=request.user,
            body=serializer.validated_data["body"],
            parent=parent,
        )
        notify_comment(comment)
        logger.info(
            "Comment created on lesson %s by user %s", lesson.id, request.user.id
        )
        return Response(
            CommentSerializer(comment, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


# --- Reviews (flat detail) ---------------------------------------------------


class ReviewDetailView(RequestLoggingMixin, APIView):
    def get_permissions(self):
        if self.request.method in ("PATCH", "PUT", "DELETE"):
            return [IsAuthenticated()]
        return [AllowAny()]

    def _get_review(self, pk):
        reviews = Review.objects.select_related("student", "course").prefetch_related(
            "replies__author"
        )
        return get_object_or_404(reviews, pk=pk)

    def get(self, request, pk):
        review = self._get_review(pk)
        _hide_draft(request, review.course)
        return Response(ReviewSerializer(review, context={"request": request}).data)

    def patch(self, request, pk):
        review = self._get_review(pk)
        _check_object_permission(self, request, IsReviewAuthor, review)
        serializer = ReviewSerializer(
            review, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        review = self._get_review(pk)
        _check_object_permission(self, request, IsReviewAuthor, review)
        review.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ReviewRepliesView(RequestLoggingMixin, APIView):
    """Reply to a review. The replies are listed with the review itself."""

    def post(self, request, pk):
        review = get_object_or_404(Review.objects.select_related("course"), pk=pk)
        course = review.course
        _hide_draft(request, course)
        allowed = is_course_owner(request.user, course) or is_enrolled(
            request.user, course
        )
        if not allowed:
            return Response(
                {"detail": _("You must be enrolled to reply to this review.")},
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = ReviewReplySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reply = serializer.save(review=review, author=request.user)
        notify_review_reply(reply)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class ReviewReplyDetailView(RequestLoggingMixin, APIView):
    def delete(self, request, pk):
        reply = get_object_or_404(
            ReviewReply.objects.select_related("review__course"), pk=pk
        )
        _check_object_permission(self, request, IsCommentAuthorOrModerator, reply)
        reply.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# --- Comments (flat detail) --------------------------------------------------


class CommentDetailView(RequestLoggingMixin, APIView):
    def get_permissions(self):
        if self.request.method in ("PATCH", "PUT", "DELETE"):
            return [IsAuthenticated()]
        return [AllowAny()]

    def _get_comment(self, pk):
        return get_object_or_404(
            Comment.objects.select_related(
                "author", "lesson", "lesson__section__course"
            ),
            pk=pk,
        )

    def get(self, request, pk):
        comment = self._get_comment(pk)
        _hide_draft(request, comment.lesson.section.course)
        _check_object_permission(self, request, IsEnrolledOrPreview, comment.lesson)
        data = CommentSerializer(comment, context={"request": request}).data
        return Response(data)

    def patch(self, request, pk):
        comment = self._get_comment(pk)
        _check_object_permission(self, request, IsCommentAuthor, comment)
        serializer = CommentSerializer(
            comment,
            data=request.data,
            partial=True,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        comment = self._get_comment(pk)
        _check_object_permission(self, request, IsCommentAuthorOrModerator, comment)
        comment.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
