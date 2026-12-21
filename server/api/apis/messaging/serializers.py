from django.utils.translation import gettext as _

from rest_framework import serializers

from api.models import ChatRequest, Conversation, Message, MessageAttachmentType

MAX_IMAGE_SIZE = 5 * 1024 * 1024
MAX_PDF_SIZE = 10 * 1024 * 1024
MAX_WORD_SIZE = 10 * 1024 * 1024


def _user_mini(user):
    return {
        "id": user.id,
        "first_name": user.first_name,
        "last_name": user.last_name,
    }


def _validate_size(value, max_bytes, label):
    if value.size > max_bytes:
        mb = max_bytes // (1024 * 1024)
        raise serializers.ValidationError(
            _("%(label)s file too large (max %(mb)s MB).") % {"label": label, "mb": mb}
        )
    return value


class ChatRequestCreateSerializer(serializers.Serializer):
    receiver_id = serializers.IntegerField(min_value=1)


class ChatRequestSerializer(serializers.ModelSerializer):
    sender = serializers.SerializerMethodField()

    class Meta:
        model = ChatRequest
        fields = ("id", "sender", "status", "created_at")
        read_only_fields = fields

    def get_sender(self, obj):
        return _user_mini(obj.sender)


class ConversationListSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    other_participant = serializers.SerializerMethodField()
    last_message_at = serializers.DateTimeField(allow_null=True)
    unread_count = serializers.SerializerMethodField()
    latest_message = serializers.SerializerMethodField()

    def get_other_participant(self, obj):
        user = obj._cached_other_user
        return _user_mini(user)

    def get_unread_count(self, obj):
        return getattr(obj, "_cached_unread_count", 0)

    def get_latest_message(self, obj):
        message = getattr(obj, "_cached_latest_message", None)
        if message is None:
            return None
        return MessagePreviewSerializer(message, context=self.context).data


class ConversationDetailSerializer(ConversationListSerializer):
    created_at = serializers.DateTimeField()


class MessagePreviewSerializer(serializers.ModelSerializer):
    sender = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = (
            "id",
            "sender",
            "text",
            "attachment_type",
            "is_deleted",
            "created_at",
        )

    def get_sender(self, obj):
        return _user_mini(obj.sender)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if instance.is_deleted:
            data["text"] = ""
        return data


class ReplyPreviewSerializer(serializers.ModelSerializer):
    sender = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = ("id", "sender", "text", "attachment_type", "is_deleted")

    def get_sender(self, obj):
        return _user_mini(obj.sender)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if instance.is_deleted:
            data["text"] = ""
        else:
            text = data.get("text") or ""
            if len(text) > 120:
                data["text"] = text[:117] + "..."
        return data


class MessageSerializer(serializers.ModelSerializer):
    sender = serializers.SerializerMethodField()
    reply_to_preview = serializers.SerializerMethodField()
    receipt_status = serializers.SerializerMethodField()
    attachment = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = (
            "id",
            "sender",
            "text",
            "attachment",
            "attachment_type",
            "reply_to_preview",
            "is_edited",
            "is_deleted",
            "created_at",
            "receipt_status",
        )

    def get_sender(self, obj):
        return _user_mini(obj.sender)

    def get_attachment(self, obj):
        if obj.is_deleted or not obj.attachment:
            return None
        request = self.context.get("request")
        url = obj.attachment.url
        if request is not None:
            return request.build_absolute_uri(url)
        return url

    def get_reply_to_preview(self, obj):
        if obj.reply_to_id is None:
            return None
        return ReplyPreviewSerializer(obj.reply_to, context=self.context).data

    def get_receipt_status(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if user is None or not user.is_authenticated:
            return None

        sent_at = obj.created_at
        if obj.sender_id == user.id:
            receipt = obj.receipts.exclude(recipient=user).first()
            if receipt is None:
                receipt = obj.receipts.first()
            return {
                "sent_at": sent_at,
                "delivered_at": receipt.delivered_at if receipt else None,
                "seen_at": receipt.seen_at if receipt else None,
            }

        receipt = obj.receipts.filter(recipient=user).first()
        return {
            "sent_at": sent_at,
            "delivered_at": receipt.delivered_at if receipt else None,
            "seen_at": receipt.seen_at if receipt else None,
        }

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if instance.is_deleted:
            data["text"] = ""
            data["attachment"] = None
        return data


class MessageCreateSerializer(serializers.Serializer):
    text = serializers.CharField(required=False, allow_blank=True, default="")
    reply_to = serializers.PrimaryKeyRelatedField(
        queryset=Message.objects.all(), required=False, allow_null=True
    )
    attachment = serializers.FileField(required=False, allow_null=True)

    def validate_attachment(self, value):
        if value is None:
            return value
        ext = value.name.rsplit(".", 1)[-1].lower()
        if ext in ("jpg", "jpeg", "png", "gif", "webp"):
            return _validate_size(value, MAX_IMAGE_SIZE, _("Image"))
        if ext == "pdf":
            return _validate_size(value, MAX_PDF_SIZE, _("PDF"))
        if ext in ("doc", "docx"):
            return _validate_size(value, MAX_WORD_SIZE, _("Word document"))
        raise serializers.ValidationError(_("Unsupported attachment type."))

    def validate(self, attrs):
        text = attrs.get("text", "")
        attachment = attrs.get("attachment")
        has_text = bool(text and text.strip())
        if not has_text and not attachment:
            raise serializers.ValidationError(
                _("Message must contain text or an attachment.")
            )
        return attrs


class MessageEditSerializer(serializers.Serializer):
    text = serializers.CharField()

    def validate_text(self, value):
        if not value or not value.strip():
            raise serializers.ValidationError(_("Text cannot be empty."))
        return value.strip()


class UserPresenceSerializer(serializers.Serializer):
    user = serializers.SerializerMethodField()
    is_online = serializers.BooleanField()
    last_seen = serializers.DateTimeField(allow_null=True)

    def get_user(self, obj):
        user = getattr(obj, "user", None)
        if user is None:
            return None
        return _user_mini(user)
