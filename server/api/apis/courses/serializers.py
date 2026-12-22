from django.utils.translation import gettext as _

from decimal import Decimal

from rest_framework import serializers

from api.models import (
    Category,
    Comment,
    Course,
    Enrollment,
    Lesson,
    LessonContentType,
    Review,
    ReviewReply,
    Section,
)
from api.selectors import get_next_order, get_profile_courses, get_profile_for_user
from api.services.profile import get_avatar_url

MAX_VIDEO_SIZE = 500 * 1024 * 1024  # 500 MB
MAX_PDF_SIZE = 25 * 1024 * 1024  # 25 MB
MAX_THUMBNAIL_SIZE = 5 * 1024 * 1024  # 5 MB
MIN_PRICE = Decimal("0.50")  # Stripe refuses smaller payments


def _validate_size(value, max_bytes, label):
    if value and value.size > max_bytes:
        mb = max_bytes // (1024 * 1024)
        raise serializers.ValidationError(
            _("%(label)s file too large (max %(mb)s MB).") % {"label": label, "mb": mb}
        )
    return value


def _user_mini(user):
    return {
        "id": user.id,
        "first_name": user.first_name,
        "last_name": user.last_name,
    }


def _absolute_url(file, context):
    if not file:
        return None
    request = context.get("request")
    return request.build_absolute_uri(file.url) if request else file.url


def _can_access_lesson(lesson, context):
    if lesson.is_free:
        return True
    request = context.get("request")
    user = getattr(request, "user", None)
    if not (user and user.is_authenticated):
        return False
    if user.is_admin:
        return True
    course = lesson.section.course
    if course.teacher_id == user.id:
        return True
    enrolled_course_ids = context.get("enrolled_course_ids")
    if enrolled_course_ids is not None:
        return course.id in enrolled_course_ids
    return Enrollment.objects.filter(student=user, course=course).exists()


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "slug"]
        read_only_fields = ["id", "slug"]


class LessonSerializer(serializers.ModelSerializer):
    content_url = serializers.SerializerMethodField()
    is_locked = serializers.SerializerMethodField()

    class Meta:
        model = Lesson
        fields = [
            "id",
            "section",
            "title",
            "caption",
            "content_type",
            "duration_seconds",
            "order",
            "is_free",
            "content_url",
            "is_locked",
            "created_at",
            "updated_at",
        ]

    def get_content_url(self, obj):
        if not _can_access_lesson(obj, self.context):
            return None
        return _absolute_url(obj.content_file, self.context)

    def get_is_locked(self, obj):
        return not _can_access_lesson(obj, self.context)


class LessonWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Lesson
        fields = [
            "id",
            "section",
            "title",
            "caption",
            "content_type",
            "video",
            "pdf",
            "duration_seconds",
            "order",
            "is_free",
        ]
        # ``section`` is derived from the nested URL, not the request body.
        read_only_fields = ["id", "section"]

    def validate_video(self, value):
        return _validate_size(value, MAX_VIDEO_SIZE, _("Video"))

    def validate_pdf(self, value):
        return _validate_size(value, MAX_PDF_SIZE, _("PDF"))

    def validate(self, data):
        content_type = data.get("content_type") or getattr(
            self.instance, "content_type", None
        )
        video = data.get("video", getattr(self.instance, "video", None))
        pdf = data.get("pdf", getattr(self.instance, "pdf", None))

        if content_type == LessonContentType.VIDEO and not video:
            raise serializers.ValidationError(
                {"video": _("A video file is required for video lessons.")}
            )
        if content_type == LessonContentType.PDF and not pdf:
            raise serializers.ValidationError(
                {"pdf": _("A PDF file is required for PDF lessons.")}
            )
        return data

    def create(self, validated_data):
        if "order" not in validated_data:
            validated_data["order"] = get_next_order(validated_data["section"].lessons)
        return super().create(validated_data)


class SectionSerializer(serializers.ModelSerializer):
    lessons = LessonSerializer(many=True, read_only=True)

    class Meta:
        model = Section
        fields = ["id", "course", "title", "order", "lessons"]
        read_only_fields = ["id"]


class SectionWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Section
        fields = ["id", "course", "title", "order"]
        # ``course`` is derived from the nested URL, not the request body.
        read_only_fields = ["id", "course"]

    def create(self, validated_data):
        if "order" not in validated_data:
            validated_data["order"] = get_next_order(validated_data["course"].sections)
        return super().create(validated_data)


class CourseListSerializer(serializers.ModelSerializer):
    teacher = serializers.SerializerMethodField()
    category = CategorySerializer(read_only=True)
    thumbnail = serializers.SerializerMethodField()
    is_free = serializers.BooleanField(read_only=True)
    average_rating = serializers.SerializerMethodField()
    reviews_count = serializers.IntegerField(read_only=True)
    students_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Course
        fields = [
            "id",
            "title",
            "description",
            "teacher",
            "category",
            "thumbnail",
            "price",
            "is_free",
            "status",
            "average_rating",
            "reviews_count",
            "students_count",
            "created_at",
            "updated_at",
        ]

    def get_teacher(self, obj):
        return _user_mini(obj.teacher)

    def get_thumbnail(self, obj):
        return _absolute_url(obj.thumbnail, self.context)

    def get_average_rating(self, obj):
        value = getattr(obj, "average_rating", None)
        return round(value, 2) if value is not None else None


class EnrolledCourseSerializer(CourseListSerializer):
    total_lessons = serializers.IntegerField(read_only=True)
    completed_lessons = serializers.IntegerField(read_only=True)
    next_lesson_id = serializers.IntegerField(read_only=True)

    class Meta(CourseListSerializer.Meta):
        fields = CourseListSerializer.Meta.fields + [
            "total_lessons",
            "completed_lessons",
            "next_lesson_id",
        ]


class PublicProfileSerializer(serializers.Serializer):
    """What other people may see of a user. Never add private fields like email."""

    def to_representation(self, user):
        profile = get_profile_for_user(user)
        return {
            **_user_mini(user),
            "role": user.role,
            "avatar": get_avatar_url(profile, self.context["request"]),
            "bio": profile.bio if profile else "",
            "courses": CourseListSerializer(
                get_profile_courses(user), many=True, context=self.context
            ).data,
        }


class CourseDetailSerializer(CourseListSerializer):
    sections = SectionSerializer(many=True, read_only=True)
    is_enrolled = serializers.SerializerMethodField()

    class Meta(CourseListSerializer.Meta):
        fields = CourseListSerializer.Meta.fields + ["sections", "is_enrolled"]

    def get_is_enrolled(self, obj):
        return bool(self.context.get("is_enrolled"))


class CourseWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Course
        fields = [
            "id",
            "title",
            "description",
            "category",
            "thumbnail",
            "price",
            "status",
        ]
        read_only_fields = ["id"]

    def validate_price(self, value):
        if value < 0:
            raise serializers.ValidationError(_("Price cannot be negative."))
        if 0 < value < MIN_PRICE:
            raise serializers.ValidationError(
                _("A paid course costs at least $%(price)s.") % {"price": MIN_PRICE}
            )
        return value

    def validate_thumbnail(self, value):
        return _validate_size(value, MAX_THUMBNAIL_SIZE, _("Thumbnail"))


class ReviewReplySerializer(serializers.ModelSerializer):
    author = serializers.SerializerMethodField()

    class Meta:
        model = ReviewReply
        fields = ["id", "author", "body", "created_at"]

    def get_author(self, obj):
        return _user_mini(obj.author)


class ReviewSerializer(serializers.ModelSerializer):
    student = serializers.SerializerMethodField()
    replies = ReviewReplySerializer(many=True, read_only=True)

    class Meta:
        model = Review
        fields = [
            "id",
            "course",
            "student",
            "rating",
            "comment",
            "replies",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "course", "student", "created_at", "updated_at"]

    def get_student(self, obj):
        profile = get_profile_for_user(obj.student)
        return {
            **_user_mini(obj.student),
            "avatar": get_avatar_url(profile, self.context["request"]),
        }


class CommentSerializer(serializers.ModelSerializer):
    author = serializers.SerializerMethodField()
    replies = serializers.SerializerMethodField()

    class Meta:
        model = Comment
        fields = [
            "id",
            "lesson",
            "author",
            "body",
            "parent",
            "replies",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "lesson",
            "author",
            "parent",
            "replies",
            "created_at",
            "updated_at",
        ]

    def get_author(self, obj):
        return _user_mini(obj.author)

    def get_replies(self, obj):
        if obj.parent_id is not None:
            return []
        return CommentSerializer(
            obj.replies.all(), many=True, context=self.context
        ).data


class CommentCreateSerializer(serializers.Serializer):
    body = serializers.CharField()
    parent = serializers.PrimaryKeyRelatedField(
        queryset=Comment.objects.all(), required=False, allow_null=True
    )


class EnrollmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Enrollment
        fields = ["id", "course", "enrolled_at"]
