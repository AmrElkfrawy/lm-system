from django.conf import settings
from django.db import models


class UserPresence(models.Model):
    """Durable last-seen timestamp. Online state lives in Redis."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="presence",
    )
    last_seen = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"UserPresence(user={self.user_id}, last_seen={self.last_seen})"
