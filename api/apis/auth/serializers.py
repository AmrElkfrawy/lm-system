from django.contrib.auth import get_user_model

from api.models import Role
from api.selectors import get_user_by_email
from rest_framework import serializers


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    role = serializers.ChoiceField(
        choices=[Role.STUDENT, Role.TEACHER],
        default=Role.STUDENT,
        required=False,
    )

    def validate_email(self, value):
        User = get_user_model()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def validate_password(self, value):
        if len(value) < 8:
            raise serializers.ValidationError("Password must be at least 8 characters.")
        return value

    def validate(self, data):
        if data["password"] != data["confirm_password"]:
            raise serializers.ValidationError(
                {"confirm_password": "Passwords do not match."}
            )
        data.pop("confirm_password")
        return data


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, data):
        user = get_user_by_email(data["email"])
        if not user or not user.check_password(data["password"]):
            raise serializers.ValidationError({"error": "Invalid email or password."})
        data["user"] = user
        return data


class TokenRefreshSerializer(serializers.Serializer):
    refresh = serializers.CharField()
