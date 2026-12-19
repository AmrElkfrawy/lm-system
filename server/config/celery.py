import os

from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

app = Celery("config")
# Reads every setting that starts with CELERY_
app.config_from_object("django.conf:settings", namespace="CELERY")
# Finds tasks.py in the installed apps
app.autodiscover_tasks()
