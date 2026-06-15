"""
Backup & Recovery core services.

Strategy:
  - Database: Django dumpdata (JSON fixture) — portable, no mysqldump required
  - Media:    Archived into the same zip (optional, controlled by schedule config)
  - Archive:  ZIP (DEFLATED) saved to BACKUP_DIR
  - Cloud:    Optional upload to AWS S3 via boto3 (install separately: pip install boto3)
  - Restore:  Django loaddata from the extracted fixture file
"""

import io, os, json, zipfile, time, logging
from datetime import datetime, timedelta
from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.utils import timezone

logger = logging.getLogger(__name__)

BACKUP_DIR: Path = Path(getattr(settings, "BACKUP_DIR", Path(settings.BASE_DIR) / "backups"))
BACKUP_DIR.mkdir(parents=True, exist_ok=True)


# ── Schedule helper ────────────────────────────────────────────────────────────

def get_schedule():
    from .models import BackupSchedule
    obj, _ = BackupSchedule.objects.get_or_create(pk=1)
    return obj


# ── Create backup ──────────────────────────────────────────────────────────────

def create_backup(backup_type="MANUAL", storage="LOCAL", notes="", created_by=None):
    from .models import BackupRecord

    record = BackupRecord.objects.create(
        backup_type=backup_type, storage_type=storage,
        status="RUNNING", notes=notes, created_by=created_by,
    )
    t0 = time.time()

    try:
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        zip_name  = f"backup_{backup_type.lower()}_{timestamp}_{record.id}.zip"
        zip_path  = BACKUP_DIR / zip_name

        # 1. Database dump
        buf = io.StringIO()
        call_command("dumpdata", "--natural-foreign", "--natural-primary",
                     "--indent", "2", stdout=buf, verbosity=0)
        db_json = buf.getvalue()

        tables_count = 0
        try:
            data = json.loads(db_json)
            tables_count = len(set(r["model"] for r in data))
        except Exception:
            pass

        # 2. Build zip archive
        schedule = get_schedule()
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
            zf.writestr(f"database_{timestamp}.json", db_json)

            if schedule.include_media:
                media_root = Path(settings.MEDIA_ROOT)
                if media_root.exists():
                    for fp in media_root.rglob("*"):
                        if fp.is_file():
                            zf.write(fp, f"media/{fp.relative_to(media_root)}")

            meta = {
                "backup_id":   record.id,
                "backup_type": backup_type,
                "created_at":  timestamp,
                "tables":      tables_count,
                "app":         "Paradise Spices & Herbs (Pvt) Ltd",
            }
            zf.writestr("metadata.json", json.dumps(meta, indent=2))

        file_size = os.path.getsize(zip_path)

        record.filename      = zip_name
        record.file_path     = str(zip_path)
        record.file_size     = file_size
        record.tables_count  = tables_count
        record.status        = "SUCCESS"
        record.completed_at  = timezone.now()
        record.duration_secs = round(time.time() - t0, 2)

        # 3. Optional cloud upload
        if storage in ("CLOUD", "BOTH") and schedule.cloud_enabled:
            try:
                cloud_path = _upload_to_cloud(zip_path, zip_name, schedule)
                record.cloud_path = cloud_path
                if storage == "CLOUD":
                    os.remove(zip_path)
                    record.file_path = ""
            except Exception as ce:
                record.error_message += f"\nCloud upload failed: {ce}"
                logger.warning("Cloud upload failed: %s", ce)

        record.save()
        _prune_old_local(schedule.local_retention)
        return record

    except Exception as exc:
        logger.exception("Backup creation failed")
        record.status        = "FAILED"
        record.error_message = str(exc)
        record.completed_at  = timezone.now()
        record.duration_secs = round(time.time() - t0, 2)
        record.save()
        return record


# ── Restore from record ────────────────────────────────────────────────────────

def restore_backup(record_id, flush_first=False):
    from .models import BackupRecord
    record = BackupRecord.objects.get(pk=record_id)

    if record.status != "SUCCESS":
        raise ValueError("Only successful backups can be restored.")
    if not record.file_path or not Path(record.file_path).exists():
        raise FileNotFoundError(f"Backup file missing on disk: {record.file_path or '(no path)'}")

    return _restore_from_zip(Path(record.file_path), flush_first)


# ── Disaster recovery (uploaded file) ─────────────────────────────────────────

def restore_from_upload(uploaded_file, flush_first=False):
    import tempfile
    name = getattr(uploaded_file, "name", "restore.zip")

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_path = os.path.join(tmpdir, name)
        with open(tmp_path, "wb") as f:
            for chunk in uploaded_file.chunks():
                f.write(chunk)

        if name.lower().endswith(".zip"):
            return _restore_from_zip(Path(tmp_path), flush_first)
        elif name.lower().endswith(".json"):
            return _load_fixture(tmp_path, flush_first)
        else:
            raise ValueError("Unsupported file type. Upload a .zip backup archive or .json fixture.")


def _restore_from_zip(zip_path: Path, flush_first: bool):
    import tempfile
    with tempfile.TemporaryDirectory() as tmpdir:
        with zipfile.ZipFile(zip_path, "r") as zf:
            json_files = [n for n in zf.namelist()
                          if n.startswith("database_") and n.endswith(".json")]
            if not json_files:
                json_files = [n for n in zf.namelist()
                              if n.endswith(".json") and "metadata" not in n]
            if not json_files:
                raise ValueError("No database fixture found inside the backup archive.")

            fixture_name = json_files[0]
            zf.extract(fixture_name, tmpdir)
            fixture_path = os.path.join(tmpdir, fixture_name)

            logs = _load_fixture(fixture_path, flush_first)

            # Restore media files
            media_files = [n for n in zf.namelist() if n.startswith("media/")]
            if media_files:
                media_root = Path(settings.MEDIA_ROOT)
                for mf in media_files:
                    zf.extract(mf, media_root.parent)
                logs.append(f"Restored {len(media_files)} media file(s).")

    return logs


def _load_fixture(fixture_path: str, flush_first: bool):
    logs = []
    if flush_first:
        call_command("flush", "--no-input", verbosity=0)
        logs.append("Database flushed (all rows deleted).")

    buf = io.StringIO()
    call_command("loaddata", fixture_path, stdout=buf, verbosity=1)
    result = buf.getvalue().strip()
    logs.append(result or "Fixture loaded successfully.")
    return logs


# ── Storage stats ──────────────────────────────────────────────────────────────

def get_storage_stats():
    import shutil
    files = list(BACKUP_DIR.glob("backup_*.zip"))
    total_size = sum(f.stat().st_size for f in files if f.exists())
    try:
        _, _, free = shutil.disk_usage(BACKUP_DIR)
    except Exception:
        free = 0
    return {
        "backup_dir":  str(BACKUP_DIR),
        "local_count": len(files),
        "total_size":  total_size,
        "disk_free":   free,
    }


def list_local_files():
    files = []
    for f in sorted(BACKUP_DIR.glob("backup_*.zip"), key=lambda x: x.stat().st_mtime, reverse=True):
        st = f.stat()
        files.append({
            "filename": f.name,
            "path":     str(f),
            "size":     st.st_size,
            "modified": datetime.fromtimestamp(st.st_mtime).isoformat(),
        })
    return files


# ── Cloud helpers ──────────────────────────────────────────────────────────────

def _upload_to_cloud(zip_path: Path, zip_name: str, schedule):
    if schedule.cloud_provider == "s3":
        return _upload_s3(zip_path, zip_name)
    raise NotImplementedError(f"Cloud provider '{schedule.cloud_provider}' not yet supported.")


def _upload_s3(zip_path: Path, zip_name: str) -> str:
    try:
        import boto3
    except ImportError:
        raise ImportError("boto3 is required for S3 uploads. Run: pip install boto3")

    s3      = boto3.client(
        "s3",
        aws_access_key_id=getattr(settings, "AWS_ACCESS_KEY_ID", ""),
        aws_secret_access_key=getattr(settings, "AWS_SECRET_ACCESS_KEY", ""),
        region_name=getattr(settings, "AWS_S3_REGION", "ap-south-1"),
    )
    bucket  = getattr(settings, "AWS_STORAGE_BUCKET", "")
    key     = f"paradise-spices-backups/{zip_name}"
    s3.upload_file(str(zip_path), bucket, key)
    return f"s3://{bucket}/{key}"


def test_cloud_connection():
    schedule = get_schedule()
    if not schedule.cloud_enabled:
        return {"ok": False, "msg": "Cloud backup is not enabled."}
    if schedule.cloud_provider == "s3":
        try:
            import boto3
            s3 = boto3.client(
                "s3",
                aws_access_key_id=getattr(settings, "AWS_ACCESS_KEY_ID", ""),
                aws_secret_access_key=getattr(settings, "AWS_SECRET_ACCESS_KEY", ""),
                region_name=getattr(settings, "AWS_S3_REGION", "ap-south-1"),
            )
            s3.head_bucket(Bucket=getattr(settings, "AWS_STORAGE_BUCKET", ""))
            return {"ok": True, "msg": "S3 connection successful."}
        except ImportError:
            return {"ok": False, "msg": "boto3 not installed. Run: pip install boto3"}
        except Exception as e:
            return {"ok": False, "msg": str(e)}
    return {"ok": False, "msg": f"Provider '{schedule.cloud_provider}' not configured."}


# ── Prune old local backups ────────────────────────────────────────────────────

def _prune_old_local(retention_days: int):
    from .models import BackupRecord
    cutoff = timezone.now() - timedelta(days=retention_days)
    old    = BackupRecord.objects.filter(created_at__lt=cutoff, status="SUCCESS")
    for r in old:
        if r.file_path:
            try:
                os.remove(r.file_path)
            except FileNotFoundError:
                pass
            r.file_path = ""
            r.save(update_fields=["file_path"])
