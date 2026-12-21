"""Background jobs. CELERY_BEAT_SCHEDULE in the settings says when they run."""

import logging
from datetime import timedelta

from celery import shared_task
from django.conf import settings
from django.core.management import call_command
from django.utils import timezone, translation

from api.models import Notification
from api.services import send_password_reset_code

logger = logging.getLogger(__name__)


# SMTP errors are OSErrors too. Each retry sends a new code and cancels the old one.
@shared_task(autoretry_for=(OSError,), retry_backoff=True, max_retries=3)
def send_password_reset_email(email, language=settings.LANGUAGE_CODE):
    """Run apart from the request, so the answer takes as long whether or not the account exists."""
    with translation.override(language):
        send_password_reset_code(email)


@shared_task
def rotate_logs():
    """Start a new app.log and delete the oldest ones.

    The handler in the settings notices that the file was renamed and opens a new
    one, so the server keeps running and no lines are lost.
    """
    log = settings.LOGS_DIR / "app.log"
    if not log.exists() or log.stat().st_size == 0:
        return

    # The time is there so that rotating twice in a day can't overwrite a file
    rotated = log.with_name(f"app-{timezone.now():%Y-%m-%d_%H%M%S}.log")
    log.rename(rotated)

    # The names contain the date, so sorting puts the oldest first
    for old in sorted(settings.LOGS_DIR.glob("app-*.log"))[: -settings.LOG_FILES_KEPT]:
        old.unlink()
    logger.info("Rotated the log to %s", rotated.name)


@shared_task
def delete_old_notifications():
    """Delete the notifications stored for more than 7 days, read or not."""
    week_ago = timezone.now() - timedelta(days=7)
    deleted, _ = Notification.objects.filter(created_at__lt=week_ago).delete()
    logger.info("Deleted %s old notifications", deleted)


@shared_task
def delete_expired_tokens():
    """Every login stores its refresh token, so remove the ones that have expired."""
    call_command("flushexpiredtokens")
