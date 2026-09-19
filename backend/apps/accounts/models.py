from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """
    Custom user model for the Integrated Spice Operations System.

    Extends Django's AbstractUser to add a `role` field used for role-based
    access control across the system (matches the proposal's user roles).
    """

    class Role(models.TextChoices):
        ADMIN = "Admin", "Admin"
        PRODUCTION_STAFF = "Production Staff", "Production Staff"
        ORDER_MANAGER = "Order Manager", "Order Manager"

    role = models.CharField(
        max_length=32,
        choices=Role.choices,
        default=Role.PRODUCTION_STAFF,
        help_text="Determines which system functions the user can access.",
    )

    # Placeholder for Sprint 2 MFA work (full TOTP/OTP flow added later)
    mfa_enabled = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.username} ({self.role})"

    @property
    def is_admin(self):
        return self.role == self.Role.ADMIN
