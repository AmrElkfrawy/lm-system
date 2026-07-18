from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("api", "0003_messaging"),
    ]

    operations = [
        migrations.RemoveField(
            model_name="userpresence",
            name="is_online",
        ),
        migrations.AlterField(
            model_name="userpresence",
            name="last_seen",
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
