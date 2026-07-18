from django.contrib.auth import get_user_model
from rest_framework.exceptions import ValidationError
from rest_framework_simplejwt.tokens import RefreshToken, TokenError

from api.models import Role

User = get_user_model()


def get_tokens_for_user(user):
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


def get_user_info(user):
    return {
        "id": user.id,
        "email": user.email,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "role": user.role,
    }


def build_auth_response(user):
    return {
        "tokens": get_tokens_for_user(user),
        "user": get_user_info(user),
    }


def user_register(*, email, password, first_name, last_name, role=Role.STUDENT):
    user = User.objects.create_user(
        email=email,
        password=password,
        first_name=first_name,
        last_name=last_name,
        role=role,
    )
    return build_auth_response(user)


def get_refreshed_tokens(refresh_token):
    try:
        refresh = RefreshToken(refresh_token)
    except TokenError as exc:
        raise ValidationError({"refresh": str(exc)}) from exc

    return {
        "access": str(refresh.access_token),
        "refresh": refresh_token,
    }
