from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

User = get_user_model()

# Matches the demo accounts shown on the React sign-in page (Sprint 1).
DEMO_USERS = [
    {
        "username": "admin",
        "password": "admin123",
        "email": "admin@spice.local",
        "first_name": "System",
        "last_name": "Admin",
        "role": User.Role.ADMIN,
        "is_staff": True,
        "is_superuser": True,
    },
    {
        "username": "staff",
        "password": "staff123",
        "email": "staff@spice.local",
        "first_name": "Production",
        "last_name": "Staff",
        "role": User.Role.PRODUCTION_STAFF,
    },
    {
        "username": "order",
        "password": "order123",
        "email": "order@spice.local",
        "first_name": "Order",
        "last_name": "Manager",
        "role": User.Role.ORDER_MANAGER,
    },
]


class Command(BaseCommand):
    help = "Create demo users (admin / staff / order) for development."

    def handle(self, *args, **options):
        for data in DEMO_USERS:
            password = data.pop("password")
            username = data["username"]
            user, created = User.objects.get_or_create(
                username=username, defaults=data
            )
            if created:
                user.set_password(password)
                user.save()
                self.stdout.write(
                    self.style.SUCCESS(f"Created {username} ({user.role})")
                )
            else:
                self.stdout.write(f"User '{username}' already exists — skipped.")

        self.stdout.write(self.style.SUCCESS("Done seeding demo users."))
