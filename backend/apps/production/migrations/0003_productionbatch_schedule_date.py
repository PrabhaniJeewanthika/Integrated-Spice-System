from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('production', '0002_qualitycheck'),
    ]

    operations = [
        migrations.AddField(
            model_name='productionbatch',
            name='schedule_date',
            field=models.DateField(blank=True, help_text='Planned production date', null=True),
        ),
    ]
