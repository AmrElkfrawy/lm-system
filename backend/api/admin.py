from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from api.models import (
    Category,
    ChatRequest,
    Comment,
    Conversation,
    ConversationParticipant,
    Course,
    Enrollment,
    Interest,
    Lesson,
    LessonProgress,
    Message,
    MessageReceipt,
    Notification,
    Payment,
    Review,
    ReviewReply,
    Section,
    Skill,
    StudentProfile,
    TeacherProfile,
    User,
    UserPresence,
)


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ("email",)
    list_display = ("email", "first_name", "last_name", "role", "is_active", "is_staff")
    list_filter = ("role", "is_active", "is_staff")
    search_fields = ("email", "first_name", "last_name")

    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Personal info", {"fields": ("first_name", "last_name")}),
        ("Role", {"fields": ("role",)}),
        (
            "Permissions",
            {
                "fields": (
                    "is_active",
                    "self_deactivated",
                    "is_staff",
                    "is_superuser",
                    "groups",
                    "user_permissions",
                )
            },
        ),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": (
                    "email",
                    "first_name",
                    "last_name",
                    "role",
                    "password1",
                    "password2",
                ),
            },
        ),
    )

    def save_model(self, request, obj, form, change):
        # An admin's decision replaces the user's own, so logging in can't undo it.
        if "is_active" in form.changed_data:
            obj.self_deactivated = False
        super().save_model(request, obj, form, change)


@admin.register(Interest)
class InterestAdmin(admin.ModelAdmin):
    list_display = ("name", "slug")
    search_fields = ("name",)
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Skill)
class SkillAdmin(admin.ModelAdmin):
    list_display = ("name", "slug")
    search_fields = ("name",)
    prepopulated_fields = {"slug": ("name",)}


@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "education_level")
    search_fields = ("user__email",)
    filter_horizontal = ("interests",)


@admin.register(TeacherProfile)
class TeacherProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "years_of_experience", "is_verified")
    list_filter = ("is_verified",)
    search_fields = ("user__email",)
    filter_horizontal = ("skills",)


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug")
    search_fields = ("name",)
    prepopulated_fields = {"slug": ("name",)}


class SectionInline(admin.TabularInline):
    model = Section
    extra = 0


class LessonInline(admin.TabularInline):
    model = Lesson
    extra = 0


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ("title", "teacher", "category", "price", "status", "created_at")
    list_filter = ("status", "category")
    search_fields = ("title", "teacher__email")
    inlines = [SectionInline]


@admin.register(Section)
class SectionAdmin(admin.ModelAdmin):
    list_display = ("title", "course", "order")
    search_fields = ("title", "course__title")
    inlines = [LessonInline]


@admin.register(Lesson)
class LessonAdmin(admin.ModelAdmin):
    list_display = ("title", "section", "content_type", "is_free", "order")
    list_filter = ("content_type", "is_free")
    search_fields = ("title",)


@admin.register(Enrollment)
class EnrollmentAdmin(admin.ModelAdmin):
    list_display = ("student", "course", "enrolled_at")
    search_fields = ("student__email", "course__title")


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("reference", "student", "course", "amount", "status", "provider")
    list_filter = ("status", "provider")
    search_fields = ("student__email", "course__title", "reference")


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ("course", "student", "rating", "created_at")
    list_filter = ("rating",)
    search_fields = ("course__title", "student__email")


@admin.register(ReviewReply)
class ReviewReplyAdmin(admin.ModelAdmin):
    list_display = ("review", "author", "created_at")
    search_fields = ("author__email", "review__course__title")


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ("lesson", "author", "parent", "created_at")
    search_fields = ("author__email", "lesson__title")


@admin.register(LessonProgress)
class LessonProgressAdmin(admin.ModelAdmin):
    list_display = ("student", "lesson", "is_completed", "completed_at")
    list_filter = ("is_completed",)
    search_fields = ("student__email", "lesson__title")


@admin.register(ChatRequest)
class ChatRequestAdmin(admin.ModelAdmin):
    list_display = ("sender", "receiver", "status", "created_at")
    list_filter = ("status",)
    search_fields = ("sender__email", "receiver__email")


@admin.register(Conversation)
class ConversationAdmin(admin.ModelAdmin):
    list_display = ("user_a", "user_b", "last_message_at", "created_at")
    search_fields = ("user_a__email", "user_b__email")


@admin.register(ConversationParticipant)
class ConversationParticipantAdmin(admin.ModelAdmin):
    list_display = ("conversation", "user", "last_read_at")
    search_fields = ("user__email",)


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = (
        "conversation",
        "sender",
        "attachment_type",
        "is_deleted",
        "created_at",
    )
    list_filter = ("is_deleted", "attachment_type")
    search_fields = ("sender__email", "text")


@admin.register(MessageReceipt)
class MessageReceiptAdmin(admin.ModelAdmin):
    list_display = ("message", "recipient", "delivered_at", "seen_at")
    search_fields = ("recipient__email",)


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("recipient", "kind", "actor", "course", "is_read", "created_at")
    list_filter = ("kind", "is_read")
    search_fields = ("recipient__email", "course__title")


@admin.register(UserPresence)
class UserPresenceAdmin(admin.ModelAdmin):
    list_display = ("user", "last_seen")
