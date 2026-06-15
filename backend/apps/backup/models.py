from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()

DAYS = [
    ("monday", "Monday"), ("tuesday", "Tuesday"), ("wednesday", "Wednesday"),
    ("thursday", "Thursday"), ("friday", "Friday"),
    ("saturday", "Saturday"), ("sunday", "Sunday"),
]


class BackupSchedule(models.Model):
    """Singleton configuration for scheduled backups (pk=1 always)."""
    daily_enabled   = models.BooleanField(default=False)
    daily_time      = models.CharField(max_length=5, default="02:00")   # "HH:MM"
    weekly_enabled  = models.BooleanField(default=False)
    weekly_day      = models.CharField(max_length=10, choices=DAYS, default="monday")
    weekly_time     = models.CharField(max_length=5, default="03:00")   # "HH:MM"
    include_media   = models.BooleanField(default=True)
    local_retention = models.IntegerField(default=30)  # days to keep local files
    cloud_enabled   = models.BooleanField(default=False)
    cloud_provider  = models.CharField(max_length=20, default="s3",
                        choices=[("s3", "Amazon S3"), ("gdrive", "Google Drive")])
    updated_at      = models.DateTimeField(auto_now=True)
    updated_by      = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL)

    class Meta:
        verbose_name = "Backup Schedule"

    def __str__(self):
        return "Backup Schedule"


class BackupRecord(models.Model):
    TYPES    = [("MANUAL", "Manual"), ("DAILY", "Daily"), ("WEEKLY", "Weekly")]
    STORAGE  = [("LOCAL", "Local"), ("CLOUD", "Cloud"), ("BOTH", "Local + Cloud")]
    STATUSES = [("PENDING", "Pending"), ("RUNNING", "Running"),
                ("SUCCESS", "Success"), ("FAILED", "Failed")]

    backup_type   = models.CharField(max_length=10, choices=TYPES)
    storage_type  = models.CharField(max_length=10, choices=STORAGE, default="LOCAL")
    status        = models.CharField(max_length=10, choices=STATUSES, default="PENDING")
    filename      = models.CharField(max_length=255, blank=True)
    file_path     = models.CharField(max_length=512, blank=True)
    file_size     = models.BigIntegerField(default=0)    # bytes
    cloud_path    = models.CharField(max_length=512, blank=True)
    created_at    = models.DateTimeField(auto_now_add=True)
    completed_at  = models.DateTimeField(null=True, blank=True)
    duration_secs = models.FloatField(default=0)
    error_message = models.TextField(blank=True)
    created_by    = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL)
    notes         = models.TextField(blank=True)
    tables_count  = models.IntegerField(default=0)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.backup_type} backup {self.created_at:%Y-%m-%d %H:%M}"

    @property
    def file_available(self):
        import os
        return bool(self.file_path and os.path.exists(self.file_path))
