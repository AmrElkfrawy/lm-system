import logging
from logging.handlers import WatchedFileHandler

import pytest
from django.conf import settings as django_settings

from api.tasks import rotate_logs
from config.celery import app


@pytest.fixture
def logs(settings, tmp_path):
    settings.LOGS_DIR = tmp_path
    return tmp_path


def test_rotating_keeps_every_line_and_the_server_moves_to_a_new_file(logs):
    handler = WatchedFileHandler(logs / "app.log", delay=True)
    server = logging.Logger("server")
    server.addHandler(handler)

    server.info("before")
    rotate_logs()
    server.info("after")
    handler.close()

    [rotated] = logs.glob("app-*.log")
    assert rotated.read_text() == "before\n"
    assert (logs / "app.log").read_text() == "after\n"


def test_only_the_newest_files_are_kept(logs, settings):
    settings.LOG_FILES_KEPT = 2
    for day in ("01", "02", "03"):
        (logs / f"app-2020-01-{day}_030000.log").write_text(day)
    (logs / "app.log").write_text("now")
    (logs / "other.log").write_text("not ours")

    rotate_logs()

    old, newest = sorted(logs.glob("app-*.log"))
    assert (old.read_text(), newest.read_text()) == ("03", "now")
    assert (logs / "other.log").exists()


@pytest.mark.parametrize("content", [None, ""])
def test_nothing_happens_without_log_lines(logs, content):
    if content is not None:
        (logs / "app.log").write_text(content)
    rotate_logs()
    assert not list(logs.glob("app-*.log"))


def test_scheduled_tasks_exist():
    app.loader.import_default_modules()
    for job in django_settings.CELERY_BEAT_SCHEDULE.values():
        assert job["task"] in app.tasks
