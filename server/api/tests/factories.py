import factory
from django.contrib.auth import get_user_model

from api.models import (
    Category,
    ChatRequest,
    ChatRequestStatus,
    Comment,
    Conversation,
    ConversationParticipant,
    Course,
    CourseStatus,
    Enrollment,
    Interest,
    Lesson,
    LessonContentType,
    Message,
    Notification,
    NotificationKind,
    Review,
    Role,
    Section,
    Skill,
    normalize_pair,
)

User = get_user_model()


class UserFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = User
        skip_postgeneration_save = True

    email = factory.Sequence(lambda n: f"user{n}@example.com")
    first_name = "Test"
    last_name = "User"
    role = Role.STUDENT

    @factory.post_generation
    def password(obj, create, extracted, **kwargs):
        # Default to an unusable password (no hashing) so tests that don't
        # exercise password/login behaviour stay fast. Pass password="..."
        # when a real, checkable password is required.
        obj.set_password(extracted)  # extracted=None -> unusable password
        if create:
            obj.save()


class StudentFactory(UserFactory):
    role = Role.STUDENT


class TeacherFactory(UserFactory):
    role = Role.TEACHER


class AdminFactory(UserFactory):
    role = Role.ADMIN
    is_staff = True
    is_superuser = True


class InterestFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Interest

    name = factory.Sequence(lambda n: f"Interest {n}")


class SkillFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Skill

    name = factory.Sequence(lambda n: f"Skill {n}")


class CategoryFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Category

    name = factory.Sequence(lambda n: f"Category {n}")


class CourseFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Course

    teacher = factory.SubFactory(TeacherFactory)
    title = factory.Sequence(lambda n: f"Course {n}")
    description = "A course description."
    price = 0
    status = CourseStatus.PUBLISHED


class SectionFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Section

    course = factory.SubFactory(CourseFactory)
    title = factory.Sequence(lambda n: f"Section {n}")
    order = factory.Sequence(lambda n: n)


class LessonFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Lesson

    section = factory.SubFactory(SectionFactory)
    title = factory.Sequence(lambda n: f"Lesson {n}")
    content_type = LessonContentType.VIDEO
    order = factory.Sequence(lambda n: n)
    is_free = False


class EnrollmentFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Enrollment

    student = factory.SubFactory(StudentFactory)
    course = factory.SubFactory(CourseFactory)


class ReviewFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Review

    course = factory.SubFactory(CourseFactory)
    student = factory.SubFactory(StudentFactory)
    rating = 5
    comment = "Great course!"


class CommentFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Comment

    lesson = factory.SubFactory(LessonFactory)
    author = factory.SubFactory(StudentFactory)
    body = "A comment."


class NotificationFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Notification

    recipient = factory.SubFactory(TeacherFactory)
    actor = factory.SubFactory(StudentFactory)
    kind = NotificationKind.ENROLLMENT
    course = factory.SubFactory(CourseFactory)


class ChatRequestFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = ChatRequest

    sender = factory.SubFactory(StudentFactory)
    receiver = factory.SubFactory(TeacherFactory)
    status = ChatRequestStatus.PENDING


class ConversationFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Conversation

    @classmethod
    def _create(cls, model_class, *args, **kwargs):
        user_a = kwargs.pop("user_a", None) or StudentFactory()
        user_b = kwargs.pop("user_b", None) or TeacherFactory()
        user_a, user_b = normalize_pair(user_a, user_b)
        conversation = model_class.objects.create(
            user_a=user_a, user_b=user_b, **kwargs
        )
        ConversationParticipant.objects.create(conversation=conversation, user=user_a)
        ConversationParticipant.objects.create(conversation=conversation, user=user_b)
        return conversation


class MessageFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Message

    conversation = factory.SubFactory(ConversationFactory)
    sender = factory.SelfAttribute("conversation.user_a")
    text = "Hello there."
