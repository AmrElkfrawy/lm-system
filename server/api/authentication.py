from django.utils.translation import gettext as _

from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken


class VersionedJWTAuthentication(JWTAuthentication):
    """Reject tokens that were issued before the user's last password change.

    Every SimpleJWT token carries an ``iat`` (issued-at) claim. When a user
    changes or resets their password we stamp ``password_changed_at`` on the
    user, so any token minted before that moment is considered invalid.
    """

    def get_user(self, validated_token):
        user = super().get_user(validated_token)

        changed_at = getattr(user, "password_changed_at", None)
        iat = validated_token.get("iat")
        if changed_at and iat is not None and int(changed_at.timestamp()) > int(iat):
            raise InvalidToken(_("Token is no longer valid, please log in again."))

        return user
