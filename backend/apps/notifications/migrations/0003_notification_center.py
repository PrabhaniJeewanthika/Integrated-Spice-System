from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("notifications", "0002_sms_module"),
    ]

    operations = [
        migrations.AddField(
            model_name="notification",
            name="email_to",
            field=models.EmailField(blank=True, max_length=254),
        ),
        migrations.AddField(
            model_name="notification",
            name="email_sent_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AlterField(
            model_name="notification",
            name="type",
            field=models.CharField(
                max_length=22,
                choices=[
                    ("LOW_STOCK",            "Low Stock Alert"),
                    ("SUPPLY_ORDER",         "Supply Order Sent"),
                    ("PURCHASE_REQUEST",     "Purchase Request"),
                    ("MATERIAL_REQUIREMENT", "Material Requirement"),
                    ("DELIVERY_REMINDER",    "Delivery Reminder"),
                    ("PRODUCTION_ALERT",     "Production Alert"),
                    ("ORDER_ALERT",          "Order Alert"),
                    ("PREDICTION_ALERT",     "Prediction Alert"),
                    ("SYSTEM",               "System"),
                ],
                default="SYSTEM",
            ),
        ),
    ]
