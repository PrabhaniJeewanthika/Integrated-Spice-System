from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("raw_materials", "0003_category_safety_expiry_adjustment"),
    ]

    operations = [
        migrations.AddField(
            model_name="rawmaterial",
            name="barcode",
            field=models.CharField(
                blank=True,
                help_text="Unique barcode / SKU for scanner integration",
                max_length=100,
                null=True,
                unique=True,
            ),
        ),
    ]
