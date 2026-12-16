from django.conf import settings

from api.models import Role


def get_avatar_url(profile, request=None):
    if profile is not None and profile.avatar:
        url = profile.avatar.url
    else:
        url = settings.DEFAULT_AVATAR_URL
    if request is not None:
        return request.build_absolute_uri(url)
    return url


def _serialize_tags(queryset):
    return [{"id": tag.id, "name": tag.name, "slug": tag.slug} for tag in queryset]


def serialize_profile(profile, role, request=None):
    if profile is None:
        return None

    if role == Role.STUDENT:
        return {
            "bio": profile.bio,
            "avatar": get_avatar_url(profile, request),
            "education_level": profile.education_level,
            "learning_goal": profile.learning_goal,
            "interests": _serialize_tags(profile.interests.all()),
        }

    if role == Role.TEACHER:
        return {
            "bio": profile.bio,
            "avatar": get_avatar_url(profile, request),
            "headline": profile.headline,
            "years_of_experience": profile.years_of_experience,
            "website": profile.website,
            "linkedin": profile.linkedin,
            "is_verified": profile.is_verified,
            "skills": _serialize_tags(profile.skills.all()),
        }

    return None


def _apply_user_fields(user, data):
    changed = False
    for field in ("first_name", "last_name"):
        if field in data:
            setattr(user, field, data[field])
            changed = True
    if changed:
        user.save(update_fields=["first_name", "last_name"])


def update_student_profile(user, data):
    profile = user.student_profile
    _apply_user_fields(user, data)

    for field in ("bio", "education_level", "learning_goal"):
        if field in data:
            setattr(profile, field, data[field])
    profile.save()

    if "interests" in data:
        profile.interests.set(data["interests"])

    return profile


def update_teacher_profile(user, data):
    profile = user.teacher_profile
    _apply_user_fields(user, data)

    for field in ("bio", "headline", "years_of_experience", "website", "linkedin"):
        if field in data:
            setattr(profile, field, data[field])
    profile.save()

    if "skills" in data:
        profile.skills.set(data["skills"])

    return profile


def set_avatar(profile, image):
    old_name = profile.avatar.name
    profile.avatar = image
    profile.save(update_fields=["avatar", "updated_at"])
    # Deleted last, so a new photo with the same file name gets a new URL.
    # Browsers would keep showing the old photo otherwise.
    if old_name:
        profile.avatar.storage.delete(old_name)
    return profile


def remove_avatar(profile):
    if profile.avatar:
        profile.avatar.delete(save=False)
        profile.avatar = None
        profile.save(update_fields=["avatar", "updated_at"])
    return profile


def verify_teacher(teacher_profile, is_verified=True):
    teacher_profile.is_verified = is_verified
    teacher_profile.save(update_fields=["is_verified", "updated_at"])
    return teacher_profile
