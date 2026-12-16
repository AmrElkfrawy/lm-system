from django.contrib.auth import get_user_model
from django.core.exceptions import ObjectDoesNotExist

from rest_framework import serializers

from api.models import Category, Interest, Skill

User = get_user_model()


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "slug"]
        read_only_fields = ["id", "slug"]


class InterestSerializer(serializers.ModelSerializer):
    class Meta:
        model = Interest
        fields = ["id", "name", "slug"]
        read_only_fields = ["id", "slug"]


class SkillSerializer(serializers.ModelSerializer):
    class Meta:
        model = Skill
        fields = ["id", "name", "slug"]
        read_only_fields = ["id", "slug"]


class AdminUserSerializer(serializers.ModelSerializer):
    is_verified = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "role",
            "is_active",
            "is_staff",
            "date_joined",
            "is_verified",
        ]
        read_only_fields = ["id", "email", "is_staff", "date_joined"]

    def update(self, instance, validated_data):
        # An admin's decision replaces the user's own, so logging in can't undo it.
        if "is_active" in validated_data:
            instance.self_deactivated = False
        return super().update(instance, validated_data)

    def get_is_verified(self, obj):
        try:
            return obj.teacher_profile.is_verified
        except ObjectDoesNotExist:
            return None
