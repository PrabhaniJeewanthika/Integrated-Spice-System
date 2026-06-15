from django.urls import path
from . import views

urlpatterns = [
    path("create/",             views.CreateBackupView.as_view()),
    path("list/",               views.BackupListView.as_view()),
    path("schedule/",           views.BackupScheduleView.as_view()),
    path("storage/",            views.StorageStatsView.as_view()),
    path("cloud-test/",         views.CloudTestView.as_view()),
    path("disaster-recovery/",  views.DisasterRecoveryView.as_view()),
    path("<int:pk>/",           views.BackupDetailView.as_view()),
    path("<int:pk>/restore/",   views.RestoreBackupView.as_view()),
    path("<int:pk>/download/",  views.DownloadBackupView.as_view()),
]
