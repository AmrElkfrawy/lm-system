from django.core.management.base import BaseCommand

from api.models import User


class Command(BaseCommand):
    help = "Create the initial Admin account for bootstrapping the system."

    def add_arguments(self, parser):
        parser.add_argument("--email", required=True, help="Admin email address")
        parser.add_argument("--password", required=True, help="Admin password")
        parser.add_argument("--first-name", default="Admin", help="First name")
        parser.add_argument("--last-name", default="User", help="Last name")

    def handle(self, *args, **options):
        email = options["email"]
        if User.objects.filter(email=email).exists():
            self.stdout.write(
                self.style.WARNING(f"User with email {email} already exists.")
            )
            return

        user = User.objects.create_superuser(
            email=email,
            password=options["password"],
            first_name=options["first_name"],
            last_name=options["last_name"],
        )
        self.stdout.write(self.style.SUCCESS(f"Admin account created: {user.email}"))
