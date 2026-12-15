from django.contrib.auth import get_user_model


def get_user_by_email(email):
    User = get_user_model()
    try:
        user = User.objects.get(email=email)
    except User.DoesNotExist:
        return None
    return user
