from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    """Admin config showing the custom `role` and `mfa_enabled` fields."""

    list_display = ("username", "email", "role", "is_staff", "mfa_enabled")
    list_filter = ("role", "is_staff", "is_superuser", "is_active")

    fieldsets = BaseUserAdmin.fieldsets + (
        ("Spice System", {"fields": ("role", "mfa_enabled")}),
    )
    add_fieldsets = BaseUserAdmin.add_fieldsets + (
        ("Spice System", {"fields": ("role", "mfa_enabled")}),
    )
