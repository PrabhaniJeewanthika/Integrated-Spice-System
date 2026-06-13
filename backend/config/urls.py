"""
Root URL configuration.

All API endpoints are namespaced under /api/.
Auth endpoints live in the accounts app at /api/auth/.
"""
from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("apps.accounts.urls")),
]
