from django.contrib.auth import get_user_model


def get_user_by_email(email):
    """Ignore capitals, but prefer an exact match if older accounts differ only by case."""
    users = get_user_model().objects.filter(email__iexact=email).order_by("id")
    return users.filter(email=email).first() or users.first()
