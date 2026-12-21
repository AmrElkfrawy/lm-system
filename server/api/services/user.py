import hashlib
import logging
import secrets
from datetime import timedelta

import jwt
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, make_password
from django.core.mail import send_mail
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework.exceptions import ValidationError
from rest_framework_simplejwt.tokens import RefreshToken, TokenError

from api.models import Role
from api.selectors import get_profile_for_user, get_user_by_email
from api.services.profile import serialize_profile

User = get_user_model()
logger = logging.getLogger(__name__)

# Google signs its sign-in tokens with the keys published here. They are kept for a few minutes.
_google_keys = jwt.PyJWKClient("https://www.googleapis.com/oauth2/v3/certs")

CODE_LENGTH = getattr(settings, "PASSWORD_RESET_CODE_LENGTH", 6)
CODE_TTL_MINUTES = getattr(settings, "PASSWORD_RESET_CODE_TTL_MINUTES", 10)
TOKEN_TTL_MINUTES = getattr(settings, "PASSWORD_RESET_TOKEN_TTL_MINUTES", 10)
MAX_ATTEMPTS = getattr(settings, "PASSWORD_RESET_MAX_ATTEMPTS", 5)


def get_tokens_for_user(user):
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


def get_user_info(user, request=None):
    info = {
        "id": user.id,
        "email": user.email,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "role": user.role,
    }
    profile = get_profile_for_user(user)
    profile_data = serialize_profile(profile, user.role, request)
    if profile_data is not None:
        info["profile"] = profile_data
    return info


def build_auth_response(user, request=None):
    return {
        "tokens": get_tokens_for_user(user),
        "user": get_user_info(user, request),
    }


def user_register(
    *, email, password, first_name, last_name, role=Role.STUDENT, request=None
):
    user = User.objects.create_user(
        email=email,
        password=password,
        first_name=first_name,
        last_name=last_name,
        role=role,
    )
    return build_auth_response(user, request)


def log_in(user, request=None):
    """Every way of logging in ends here, after the user proved who they are."""
    if not user.is_active:
        if not user.self_deactivated:
            raise ValidationError({"error": [_("This account is deactivated.")]})
        reactivate_user(user)
        logger.info("User %s reactivated their account", user.id)
    return build_auth_response(user, request)


def get_google_user(credential, role=None):
    """Find the account a Google sign-in token is for. With a role, create a missing one."""
    try:
        claims = jwt.decode(
            credential,
            _google_keys.get_signing_key_from_jwt(credential).key,
            algorithms=["RS256"],
            audience=settings.GOOGLE_CLIENT_ID,
            issuer=["https://accounts.google.com", "accounts.google.com"],
            leeway=10,  # for a server clock a few seconds off
        )
    except jwt.PyJWTError as exc:
        logger.warning("Google sign-in token refused: %s", exc)
        raise ValidationError(
            {"error": _("Google sign-in failed. Please try again.")}
        ) from exc

    email = claims.get("email", "")
    # Only for Gmail and Workspace does Google vouch that the person still owns the address
    if not claims.get("email_verified") or not (
        email.lower().endswith("@gmail.com") or claims.get("hd")
    ):
        raise ValidationError(
            {
                "error": _(
                    "Use a Gmail or Google Workspace account, "
                    "or your email and a password."
                )
            }
        )

    user = get_user_by_email(email)
    if user is None:
        if role is None:
            raise ValidationError(
                {"error": _("No account uses this Google email yet. Create one first.")}
            )
        user = User.objects.create_user(
            email=email,
            first_name=claims.get("given_name", ""),
            last_name=claims.get("family_name", ""),
            role=role,
        )
    elif user.is_admin:
        raise ValidationError(
            {"error": _("Admin accounts log in on the Django admin site.")}
        )
    return user


def log_out(refresh_token):
    """Stop a refresh token from working, on every device it was copied to."""
    try:
        RefreshToken(refresh_token).blacklist()
    except TokenError:
        pass  # Missing, expired or already logged out: nothing left to stop


def get_refreshed_tokens(refresh_token):
    try:
        refresh = RefreshToken(refresh_token)
    except TokenError as exc:
        raise ValidationError({"refresh": str(exc)}) from exc

    user_id = refresh.get("user_id")
    iat = refresh.get("iat")
    user = User.objects.filter(id=user_id).first()
    if user is None or not user.is_active:
        raise ValidationError({"refresh": _("Token is no longer valid.")})
    if user.password_changed_at and iat is not None:
        if int(user.password_changed_at.timestamp()) > int(iat):
            raise ValidationError({"refresh": _("Token is no longer valid.")})

    return {
        "access": str(refresh.access_token),
        "refresh": refresh_token,
    }


def change_password(user, new_password):
    # We never issue a token in the same request as a password change (clients
    # must re-authenticate), so stamping the exact change time minimises the
    # window in which previously issued tokens remain valid.
    user.set_password(new_password)
    user.password_changed_at = timezone.now()
    user.save(update_fields=["password", "password_changed_at"])
    return user


def deactivate_user(user, by_self=False):
    """Turn an account off. Only users who did it themselves can undo it."""
    user.is_active = False
    user.self_deactivated = by_self
    user.save(update_fields=["is_active", "self_deactivated"])
    return user


def reactivate_user(user):
    user.is_active = True
    user.self_deactivated = False
    user.save(update_fields=["is_active", "self_deactivated"])
    return user


def _hash_token(raw_token):
    return hashlib.sha256(raw_token.encode()).hexdigest()


def send_password_reset_code(email):
    from api.models import PasswordResetCode

    user = get_user_by_email(email)
    if user is None or not user.is_active:
        return

    PasswordResetCode.objects.filter(user=user, is_used=False).update(is_used=True)

    code = f"{secrets.randbelow(10 ** CODE_LENGTH):0{CODE_LENGTH}d}"
    PasswordResetCode.objects.create(
        user=user,
        code_hash=make_password(code),
        expires_at=timezone.now() + timedelta(minutes=CODE_TTL_MINUTES),
    )

    send_mail(
        subject=_("Your password reset code"),
        message=_(
            "Your password reset code is %(code)s. It expires in %(minutes)s minutes."
        )
        % {"code": code, "minutes": CODE_TTL_MINUTES},
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=False,
    )


def verify_password_reset_code(email, code):
    from api.models import PasswordResetCode

    generic_error = ValidationError({"code": _("Invalid or expired code.")})

    user = get_user_by_email(email)
    if user is None:
        raise generic_error

    record = (
        PasswordResetCode.objects.filter(user=user, is_used=False, is_verified=False)
        .order_by("-created_at")
        .first()
    )
    if record is None or record.is_expired():
        raise generic_error

    if record.attempts >= MAX_ATTEMPTS:
        record.is_used = True
        record.save(update_fields=["is_used"])
        raise generic_error

    if not check_password(code, record.code_hash):
        record.attempts += 1
        if record.attempts >= MAX_ATTEMPTS:
            record.is_used = True
        record.save(update_fields=["attempts", "is_used"])
        raise generic_error

    reset_token = secrets.token_urlsafe(32)
    record.reset_token_hash = _hash_token(reset_token)
    record.is_verified = True
    record.expires_at = timezone.now() + timedelta(minutes=TOKEN_TTL_MINUTES)
    record.save(update_fields=["reset_token_hash", "is_verified", "expires_at"])

    return reset_token


def reset_password_with_token(reset_token, new_password):
    from api.models import PasswordResetCode

    record = (
        PasswordResetCode.objects.filter(
            reset_token_hash=_hash_token(reset_token),
            is_verified=True,
            is_used=False,
        )
        .order_by("-created_at")
        .first()
    )
    if record is None or record.is_expired():
        raise ValidationError({"reset_token": _("Invalid or expired reset token.")})

    user = record.user
    change_password(user, new_password)

    record.is_used = True
    record.save(update_fields=["is_used"])

    return user
