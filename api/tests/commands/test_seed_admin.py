import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command

from api.models import Role

User = get_user_model()


@pytest.mark.django_db
def test_seed_admin_creates_admin_account():
    call_command(
        "seed_admin",
        email="admin@example.com",
        password="securepass123",
    )

    user = User.objects.get(email="admin@example.com")
    assert user.role == Role.ADMIN
    assert user.is_staff is True
    assert user.is_superuser is True
    assert user.first_name == "Admin"
    assert user.last_name == "User"
    assert user.check_password("securepass123")


@pytest.mark.django_db
def test_seed_admin_custom_name(capsys):
    call_command(
        "seed_admin",
        email="admin@example.com",
        password="securepass123",
        first_name="Amr",
        last_name="Elkfrawy",
    )

    user = User.objects.get(email="admin@example.com")
    assert user.first_name == "Amr"
    assert user.last_name == "Elkfrawy"

    output = capsys.readouterr().out
    assert "Admin account created: admin@example.com" in output


@pytest.mark.django_db
def test_seed_admin_existing_email_shows_warning(capsys):
    User.objects.create_user(
        email="existing@example.com",
        first_name="Existing",
        last_name="User",
        password="test1234",
    )

    call_command(
        "seed_admin",
        email="existing@example.com",
        password="newpassword",
    )

    assert User.objects.filter(email="existing@example.com").count() == 1

    output = capsys.readouterr().out
    assert "User with email existing@example.com already exists." in output
