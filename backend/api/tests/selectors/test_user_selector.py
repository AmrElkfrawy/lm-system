import pytest

from api.selectors import get_user_by_email
from api.tests.factories import UserFactory


@pytest.mark.django_db
def test_get_user_by_email_returns_user():
    UserFactory(email="user@example.com")

    user = get_user_by_email("user@example.com")

    assert user is not None
    assert user.email == "user@example.com"


@pytest.mark.django_db
def test_get_user_by_email_returns_none_when_not_found():
    user = get_user_by_email("missing@example.com")

    assert user is None


@pytest.mark.django_db
def test_get_user_by_email_ignores_capitals():
    user = UserFactory(email="user@example.com")

    assert get_user_by_email("USER@example.com") == user
