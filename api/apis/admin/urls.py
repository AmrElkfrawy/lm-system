from rest_framework.routers import DefaultRouter

from api.apis.admin.views import AdminUserViewSet, InterestViewSet, SkillViewSet

router = DefaultRouter()
router.register("users", AdminUserViewSet, basename="admin-user")
router.register("interests", InterestViewSet, basename="admin-interest")
router.register("skills", SkillViewSet, basename="admin-skill")

urlpatterns = router.urls
