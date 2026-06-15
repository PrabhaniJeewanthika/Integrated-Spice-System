"""
APScheduler-backed cron for daily/weekly automatic backups.
APScheduler is optional — if not installed, this module raises ImportError
which BackupConfig.ready() silently catches.
"""
import logging
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger

logger = logging.getLogger(__name__)
_scheduler: BackgroundScheduler | None = None


def _run(backup_type: str):
    from .services import create_backup
    logger.info("Auto-backup started: %s", backup_type)
    r = create_backup(backup_type=backup_type)
    logger.info("Auto-backup finished: %s — %s", backup_type, r.status)


def start():
    global _scheduler
    if _scheduler and _scheduler.running:
        return
    _scheduler = BackgroundScheduler(timezone="Asia/Colombo")
    reschedule()
    _scheduler.start()
    logger.info("Backup scheduler started.")


def reschedule():
    global _scheduler
    if not _scheduler:
        return
    from .services import get_schedule
    schedule = get_schedule()
    _scheduler.remove_all_jobs()

    if schedule.daily_enabled:
        h, m = _parse_time(schedule.daily_time)
        _scheduler.add_job(_run, CronTrigger(hour=h, minute=m),
                           args=["DAILY"], id="backup_daily", replace_existing=True)
        logger.info("Daily backup scheduled at %02d:%02d", h, m)

    if schedule.weekly_enabled:
        h, m  = _parse_time(schedule.weekly_time)
        day_short = schedule.weekly_day[:3].lower()
        _scheduler.add_job(_run, CronTrigger(day_of_week=day_short, hour=h, minute=m),
                           args=["WEEKLY"], id="backup_weekly", replace_existing=True)
        logger.info("Weekly backup scheduled on %s at %02d:%02d", schedule.weekly_day, h, m)


def _parse_time(time_str: str):
    parts = time_str.split(":")
    return int(parts[0]), int(parts[1]) if len(parts) > 1 else 0
