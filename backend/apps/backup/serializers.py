from rest_framework import serializers
from .models import BackupRecord, BackupSchedule


class BackupRecordSerializer(serializers.ModelSerializer):
    created_by_name = serializers.SerializerMethodField()
    file_available  = serializers.BooleanField(read_only=True)
    file_size_kb    = serializers.SerializerMethodField()

    class Meta:
        model  = BackupRecord
        fields = [
            "id", "backup_type", "storage_type", "status",
            "filename", "file_path", "file_size", "file_size_kb",
            "cloud_path", "created_at", "completed_at",
            "duration_secs", "error_message", "notes",
            "tables_count", "created_by_name", "file_available",
        ]

    def get_created_by_name(self, obj):
        return obj.created_by.get_full_name() or obj.created_by.username if obj.created_by else "System"

    def get_file_size_kb(self, obj):
        if not obj.file_size:
            return "—"
        kb = obj.file_size / 1024
        if kb >= 1024:
            return f"{kb/1024:.2f} MB"
        return f"{kb:.1f} KB"


class BackupScheduleSerializer(serializers.ModelSerializer):
    class Meta:
        model  = BackupSchedule
        fields = [
            "id", "daily_enabled", "daily_time", "weekly_enabled",
            "weekly_day", "weekly_time", "include_media", "local_retention",
            "cloud_enabled", "cloud_provider", "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]
