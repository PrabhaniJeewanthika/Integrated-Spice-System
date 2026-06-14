from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("raw_materials", "0002_add_image_to_rawmaterial"),
    ]

    operations = [
        migrations.AddField(
            model_name="rawmaterial",
            name="category",
            field=models.CharField(
                blank=True,
                choices=[
                    ("whole_spice", "Whole Spice"),
                    ("ground_spice", "Ground Spice"),
                    ("herb", "Herb"),
                    ("seed", "Seed"),
                    ("blend", "Blend"),
                    ("additive", "Additive"),
                    ("packaging", "Packaging"),
                    ("other", "Other"),
                ],
                default="",
                max_length=50,
            ),
        ),
        migrations.AddField(
            model_name="rawmaterial",
            name="safety_stock",
            field=models.DecimalField(
                decimal_places=3,
                default=0,
                help_text="Minimum buffer stock to maintain at all times",
                max_digits=12,
            ),
        ),
        migrations.AddField(
            model_name="rawmaterial",
            name="expiry_date",
            field=models.DateField(
                blank=True,
                null=True,
                help_text="Batch expiry date — set if materials have a shelf life",
            ),
        ),
        migrations.AlterField(
            model_name="rawmaterialmovement",
            name="movement_type",
            field=models.CharField(
                choices=[
                    ("IN", "Stock In"),
                    ("OUT", "Stock Out"),
                    ("ADJUSTMENT", "Adjustment"),
                    ("TRANSFER", "Transfer"),
                ],
                max_length=12,
            ),
        ),
        migrations.AlterField(
            model_name="rawmaterialmovement",
            name="reason",
            field=models.CharField(blank=True, max_length=500),
        ),
    ]
