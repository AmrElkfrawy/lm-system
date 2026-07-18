import pytest
from django.contrib.auth import get_user_model

from api.models import Role

User = get_user_model()


@pytest.mark.django_db
def test_create_user_successful():
    email = "amr@example.com"
    first_name = "Amr"
    last_name = "Elkfrawy"
    password = "test1234"
    user = User.objects.create_user(
        email=email,
        first_name=first_name,
        last_name=last_name,
        password=password,
    )

    assert user.email == email
    assert user.first_name == first_name
    assert user.last_name == last_name
    assert user.check_password(password)


@pytest.mark.django_db
def test_create_user_without_email():
    with pytest.raises(ValueError):
        User.objects.create_user(email="", first_name="Amr", last_name="Elkfrawy")


@pytest.mark.django_db
def test_create_user_normalize_email():
    emails = [
        ["test1@EXAMPLE.com", "test1@example.com"],
        ["Test2@Example.com", "Test2@example.com"],
        ["TEST3@EXAMPLE.com", "TEST3@example.com"],
        ["test4@example.COM", "test4@example.com"],
    ]
    for email, expected_email in emails:
        user = User.objects.create_user(
            email=email, first_name="Amr", last_name="Elkfrawy"
        )
        assert user.email == expected_email


@pytest.mark.django_db
def test_create_superuser():
    user = User.objects.create_superuser(
        email="amr@example.com",
        first_name="Amr",
        last_name="Elkfrawy",
        password=None,
    )

    assert user.is_superuser
    assert user.is_staff
    assert user.role == Role.ADMIN


@pytest.mark.django_db
def test_user_default_role_is_student():
    user = User.objects.create_user(
        email="student@example.com",
        first_name="John",
        last_name="Doe",
        password="test1234",
    )
    assert user.role == Role.STUDENT


@pytest.mark.django_db
def test_user_has_role_helper():
    user = User.objects.create_user(
        email="teacher@example.com",
        first_name="Jane",
        last_name="Doe",
        role=Role.TEACHER,
    )
    assert user.has_role(Role.TEACHER) is True
    assert user.has_role(Role.TEACHER, Role.ADMIN) is True
    assert user.has_role(Role.STUDENT) is False


@pytest.mark.django_db
def test_user_role_properties():
    student = User.objects.create_user(
        email="s@example.com", first_name="S", last_name="S", role=Role.STUDENT
    )
    teacher = User.objects.create_user(
        email="t@example.com", first_name="T", last_name="T", role=Role.TEACHER
    )
    admin = User.objects.create_user(
        email="a@example.com", first_name="A", last_name="A", role=Role.ADMIN
    )

    assert student.is_student and not student.is_teacher and not student.is_admin
    assert teacher.is_teacher and not teacher.is_student and not teacher.is_admin
    assert admin.is_admin and not admin.is_student and not admin.is_teacher


@pytest.mark.django_db
def test_all_role_choices_exist():
    assert Role.STUDENT == "student"
    assert Role.TEACHER == "teacher"
    assert Role.ADMIN == "admin"
