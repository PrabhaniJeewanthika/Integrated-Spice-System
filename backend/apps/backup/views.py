import os
from pathlib import Path

from django.http import FileResponse
from rest_framework import status
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .models import BackupRecord, BackupSchedule
from .serializers import BackupRecordSerializer, BackupScheduleSerializer


class CreateBackupView(APIView):
    """POST /backup/create/ — trigger a new backup."""
    def post(self, request):
        backup_type  = request.data.get("backup_type", "MANUAL")
        storage_type = request.data.get("storage_type", "LOCAL")
        notes        = request.data.get("notes", "")
        record = services.create_backup(
            backup_type=backup_type, storage=storage_type,
            notes=notes, created_by=request.user,
        )
        return Response(BackupRecordSerializer(record).data, status=status.HTTP_201_CREATED)


class BackupListView(APIView):
    """GET /backup/list/ — list all backup records."""
    def get(self, request):
        qs = BackupRecord.objects.all()
        btype   = request.query_params.get("type")
        bstatus = request.query_params.get("status")
        if btype:
            qs = qs.filter(backup_type=btype)
        if bstatus:
            qs = qs.filter(status=bstatus)
        return Response(BackupRecordSerializer(qs, many=True).data)


class BackupDetailView(APIView):
    """GET/DELETE /backup/<pk>/"""
    def get(self, request, pk):
        try:
            return Response(BackupRecordSerializer(BackupRecord.objects.get(pk=pk)).data)
        except BackupRecord.DoesNotExist:
            return Response({"error": "Not found"}, status=404)

    def delete(self, request, pk):
        try:
            record = BackupRecord.objects.get(pk=pk)
            if record.file_path:
                try:
                    os.remove(record.file_path)
                except FileNotFoundError:
                    pass
            record.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except BackupRecord.DoesNotExist:
            return Response({"error": "Not found"}, status=404)


class RestoreBackupView(APIView):
    """POST /backup/<pk>/restore/ — restore from a stored backup record."""
    def post(self, request, pk):
        flush = str(request.data.get("flush_first", "false")).lower() == "true"
        try:
            logs = services.restore_backup(pk, flush_first=flush)
            return Response({"success": True, "logs": logs})
        except Exception as exc:
            return Response({"success": False, "error": str(exc)}, status=400)


class DownloadBackupView(APIView):
    """GET /backup/<pk>/download/ — stream the zip file."""
    def get(self, request, pk):
        try:
            record = BackupRecord.objects.get(pk=pk)
        except BackupRecord.DoesNotExist:
            return Response({"error": "Not found"}, status=404)

        if not record.file_path or not Path(record.file_path).exists():
            return Response({"error": "File not available locally."}, status=404)

        return FileResponse(
            open(record.file_path, "rb"),
            content_type="application/zip",
            as_attachment=True,
            filename=record.filename,
        )


class DisasterRecoveryView(APIView):
    """POST /backup/disaster-recovery/ — restore from an uploaded file."""
    parser_classes = [MultiPartParser]

    def post(self, request):
        uploaded  = request.FILES.get("backup_file")
        flush     = str(request.data.get("flush_first", "false")).lower() == "true"
        if not uploaded:
            return Response({"error": "No file uploaded. Send 'backup_file' as multipart."}, status=400)
        try:
            logs = services.restore_from_upload(uploaded, flush_first=flush)
            return Response({"success": True, "logs": logs})
        except Exception as exc:
            return Response({"success": False, "error": str(exc)}, status=400)


class BackupScheduleView(APIView):
    """GET/PUT /backup/schedule/ — read or update the schedule config."""
    def get(self, request):
        return Response(BackupScheduleSerializer(services.get_schedule()).data)

    def put(self, request):
        sched = services.get_schedule()
        ser   = BackupScheduleSerializer(sched, data=request.data, partial=True)
        if ser.is_valid():
            obj = ser.save(updated_by=request.user)
            try:
                from .scheduler import reschedule
                reschedule()
            except Exception:
                pass
            return Response(BackupScheduleSerializer(obj).data)
        return Response(ser.errors, status=400)


class StorageStatsView(APIView):
    """GET /backup/storage/ — disk + backup directory stats."""
    def get(self, request):
        stats = services.get_storage_stats()
        stats["local_files"] = services.list_local_files()
        return Response(stats)


class CloudTestView(APIView):
    """POST /backup/cloud-test/ — verify cloud credentials."""
    def post(self, request):
        result = services.test_cloud_connection()
        code   = 200 if result["ok"] else 400
        return Response(result, status=code)
