from django.db.models.signals import post_save
from django.dispatch import receiver

from api.models import Role, StudentProfile, TeacherProfile, User


@receiver(post_save, sender=User)
def create_role_profile(sender, instance, created, **kwargs):
    if not created:
        return

    if instance.role == Role.STUDENT:
        StudentProfile.objects.get_or_create(user=instance)
    elif instance.role == Role.TEACHER:
        TeacherProfile.objects.get_or_create(user=instance)
