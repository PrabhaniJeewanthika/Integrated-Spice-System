from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("notifications", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="notification",
            name="category",
            field=models.CharField(
                choices=[("SUPPLIER", "Supplier"), ("INTERNAL", "Internal"), ("SYSTEM", "System")],
                default="SYSTEM",
                max_length=10,
            ),
        ),
        migrations.AddField(
            model_name="notification",
            name="recipient_name",
            field=models.CharField(blank=True, max_length=200, default=""),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name="notification",
            name="sent_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AlterField(
            model_name="notification",
            name="type",
            field=models.CharField(
                choices=[
                    ("LOW_STOCK",            "Low Stock Alert"),
                    ("SUPPLY_ORDER",         "Supply Order Sent"),
                    ("PURCHASE_REQUEST",     "Purchase Request"),
                    ("MATERIAL_REQUIREMENT", "Material Requirement"),
                    ("DELIVERY_REMINDER",    "Delivery Reminder"),
                    ("PRODUCTION_ALERT",     "Production Alert"),
                    ("ORDER_ALERT",          "Order Alert"),
                    ("SYSTEM",              "System"),
                ],
                default="SYSTEM",
                max_length=22,
            ),
        ),
    ]
