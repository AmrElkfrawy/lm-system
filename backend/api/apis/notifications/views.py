from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from api.apis.notifications.serializers import NotificationSerializer
from api.selectors import is_course_owner


class NotificationListView(APIView):
    """Your own notifications, newest first."""

    def get(self, request):
        newest = request.user.notifications.select_related("actor", "course", "lesson")
        visible = [
            item
            # shortcut: only the newest 50, add pages when people miss older ones
            for item in newest[:50]
            if item.course.is_published or is_course_owner(request.user, item.course)
        ]
        return Response({"results": NotificationSerializer(visible, many=True).data})

    def delete(self, request):
        request.user.notifications.all().delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class NotificationReadView(APIView):
    """Mark a notification and all older ones as read.

    Clients send the newest one they have shown, so that one arriving in the
    meantime stays unread.
    """

    def post(self, request, pk):
        unread = request.user.notifications.filter(is_read=False)
        unread.filter(id__lte=pk).update(is_read=True)
        return Response(status=status.HTTP_204_NO_CONTENT)
