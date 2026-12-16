"""Background jobs. CELERY_BEAT_SCHEDULE in the settings says when they run."""

import logging

from celery import shared_task
from django.conf import settings
from django.utils import timezone

logger = logging.getLogger(__name__)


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
