from django.db import migrations, models
from django.db.models import F


def date_old_payments(apps, schema_editor):
    # They have no other date: the checkout opening is the closest one
    Payment = apps.get_model("api", "Payment")
    Payment.objects.filter(status="completed").update(paid_at=F("created_at"))


class Migration(migrations.Migration):

    dependencies = [
        ("api", "0005_stripe_payments"),
    ]

    operations = [
        migrations.AddField(
            model_name="payment",
            name="paid_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.RunPython(date_old_payments, migrations.RunPython.noop),
    ]
