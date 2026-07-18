import factory
from django.contrib.auth import get_user_model

from api.models import Interest, Role, Skill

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
