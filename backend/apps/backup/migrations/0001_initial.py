from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]
    operations = [
        migrations.CreateModel(
            name="BackupSchedule",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ("daily_enabled",   models.BooleanField(default=False)),
                ("daily_time",      models.CharField(default="02:00", max_length=5)),
                ("weekly_enabled",  models.BooleanField(default=False)),
                ("weekly_day",      models.CharField(
                    choices=[("monday","Monday"),("tuesday","Tuesday"),("wednesday","Wednesday"),
                             ("thursday","Thursday"),("friday","Friday"),
                             ("saturday","Saturday"),("sunday","Sunday")],
                    default="monday", max_length=10)),
                ("weekly_time",     models.CharField(default="03:00", max_length=5)),
                ("include_media",   models.BooleanField(default=True)),
                ("local_retention", models.IntegerField(default=30)),
                ("cloud_enabled",   models.BooleanField(default=False)),
                ("cloud_provider",  models.CharField(
                    choices=[("s3","Amazon S3"),("gdrive","Google Drive")],
                    default="s3", max_length=20)),
                ("updated_at",      models.DateTimeField(auto_now=True)),
                ("updated_by",      models.ForeignKey(
                    blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL,
                    to=settings.AUTH_USER_MODEL)),
            ],
            options={"verbose_name": "Backup Schedule"},
        ),
        migrations.CreateModel(
            name="BackupRecord",
            fields=[
                ("id",           models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ("backup_type",  models.CharField(
                    choices=[("MANUAL","Manual"),("DAILY","Daily"),("WEEKLY","Weekly")],
                    max_length=10)),
                ("storage_type", models.CharField(
                    choices=[("LOCAL","Local"),("CLOUD","Cloud"),("BOTH","Local + Cloud")],
                    default="LOCAL", max_length=10)),
                ("status",       models.CharField(
                    choices=[("PENDING","Pending"),("RUNNING","Running"),
                             ("SUCCESS","Success"),("FAILED","Failed")],
                    default="PENDING", max_length=10)),
                ("filename",      models.CharField(blank=True, max_length=255)),
                ("file_path",     models.CharField(blank=True, max_length=512)),
                ("file_size",     models.BigIntegerField(default=0)),
                ("cloud_path",    models.CharField(blank=True, max_length=512)),
                ("created_at",    models.DateTimeField(auto_now_add=True)),
                ("completed_at",  models.DateTimeField(blank=True, null=True)),
                ("duration_secs", models.FloatField(default=0)),
                ("error_message", models.TextField(blank=True)),
                ("notes",         models.TextField(blank=True)),
                ("tables_count",  models.IntegerField(default=0)),
                ("created_by",    models.ForeignKey(
                    blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL,
                    to=settings.AUTH_USER_MODEL)),
            ],
            options={"ordering": ["-created_at"]},
        ),
    ]
