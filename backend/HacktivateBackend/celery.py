from __future__ import absolute_import, unicode_literals
import os
from celery import Celery

from django.conf import settings

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'HacktivateBackend.settings')

app = Celery('HacktivateBackend')
app.conf.enable_utc = False
app.conf.update(timezone='Asia/Kolkata')

# Explicitly set broker connection retry on startup
app.conf.broker_connection_retry_on_startup = True

# Load configuration from Django settings
app.config_from_object('django.conf:settings', namespace='CELERY')

app.autodiscover_tasks(lambda: settings.INSTALLED_APPS)
# Automatically discover tasks
# app.autodiscover_tasks()

# @app.task(bind=True)
# def debug_task(self):
#     print(f'Request: {self.request!r}')
