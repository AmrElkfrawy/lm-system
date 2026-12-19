from rest_framework import serializers

from api.apis.courses.serializers import _user_mini
from api.models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    actor = serializers.SerializerMethodField()
    course_title = serializers.CharField(source="course.title")
    lesson_title = serializers.CharField(source="lesson.title", allow_null=True)

    class Meta:
        model = Notification
        fields = [
            "id",
            "kind",
            "actor",
            "course",
            "course_title",
            "lesson",
            "lesson_title",
            "is_read",
            "created_at",
        ]

    def get_actor(self, obj):
        return _user_mini(obj.actor)
