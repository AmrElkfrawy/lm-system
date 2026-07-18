import pytest
from django.contrib.auth import get_user_model

from api.selectors import get_user_by_email

User = get_user_model()


@pytest.mark.django_db
def test_get_user_by_email_returns_user():
    User.objects.create_user(
        email="user@example.com",
        first_name="John",
        last_name="Doe",
        password="securepass",
    )

    user = get_user_by_email("user@example.com")

    assert user is not None
    assert user.email == "user@example.com"


@pytest.mark.django_db
def test_get_user_by_email_returns_none_when_not_found():
    user = get_user_by_email("missing@example.com")

    assert user is None


@pytest.mark.django_db
def test_get_user_by_email_is_case_sensitive():
    User.objects.create_user(
        email="user@example.com",
        first_name="John",
        last_name="Doe",
    )

    assert get_user_by_email("USER@example.com") is None
