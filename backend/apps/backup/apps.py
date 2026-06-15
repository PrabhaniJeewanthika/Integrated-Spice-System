import os
import logging
from django.apps import AppConfig

logger = logging.getLogger(__name__)


class BackupConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.backup"
    verbose_name = "Backup & Recovery"

    def ready(self):
        # Only start scheduler in the main process (not in migration runner, etc.)
        if os.environ.get("RUN_MAIN") != "true" and not os.environ.get("DJANGO_ALLOW_ASYNC_UNSAFE"):
            return
        try:
            from .scheduler import start
            start()
        except ImportError:
            logger.info("APScheduler not installed — auto-scheduling disabled. pip install apscheduler to enable.")
        except Exception as exc:
            logger.warning("Could not start backup scheduler: %s", exc)
