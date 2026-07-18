from django.conf import settings
from django.core.validators import FileExtensionValidator
from django.db import models

from .base import TimeStampedModel

IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "gif", "webp"]
PDF_EXTENSIONS = ["pdf"]
WORD_EXTENSIONS = ["doc", "docx"]


class MessageAttachmentType(models.TextChoices):
    IMAGE = "image", "Image"
    PDF = "pdf", "PDF"
    WORD = "word", "Word"


class Message(TimeStampedModel):
    conversation = models.ForeignKey(
        "api.Conversation",
        on_delete=models.CASCADE,
        related_name="messages",
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sent_messages",
    )
    text = models.TextField(blank=True)
    attachment = models.FileField(
        upload_to="message_attachments/",
        null=True,
        blank=True,
        validators=[
            FileExtensionValidator(
                allowed_extensions=IMAGE_EXTENSIONS
                + PDF_EXTENSIONS
                + WORD_EXTENSIONS
            )
        ],
    )
    attachment_type = models.CharField(
        max_length=10,
        choices=MessageAttachmentType.choices,
        null=True,
        blank=True,
    )
    reply_to = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="replies",
    )
    is_edited = models.BooleanField(default=False)
    is_deleted = models.BooleanField(default=False)

    class Meta:
        ordering = ["created_at", "id"]
        indexes = [
            models.Index(fields=["conversation", "-created_at"]),
            models.Index(fields=["conversation", "id"]),
        ]

    def __str__(self):
        return f"Message(conversation={self.conversation_id}, sender={self.sender_id})"
