from django.urls import path

from api.apis.courses.views import (
    CategoryListView,
    CommentDetailView,
    CourseDetailView,
    CourseEnrollView,
    CourseListCreateView,
    CourseProgressView,
    CoursePurchaseView,
    CourseReviewsView,
    CourseSectionsView,
    LessonCommentsView,
    LessonCompleteView,
    LessonDetailView,
    LessonIncompleteView,
    MyCoursesView,
    PublicProfileView,
    ReviewDetailView,
    ReviewRepliesView,
    ReviewReplyDetailView,
    SectionDetailView,
    SectionLessonsView,
    TeachingCoursesView,
    TeachingStatsView,
)

urlpatterns = [
    path("categories/", CategoryListView.as_view(), name="category-list"),
    # Courses
    path("courses/", CourseListCreateView.as_view(), name="course-list"),
    path("courses/<int:pk>/", CourseDetailView.as_view(), name="course-detail"),
    path(
        "courses/<int:pk>/enroll/",
        CourseEnrollView.as_view(),
        name="course-enroll",
    ),
    path(
        "courses/<int:pk>/purchase/",
        CoursePurchaseView.as_view(),
        name="course-purchase",
    ),
    path(
        "courses/<int:pk>/progress/",
        CourseProgressView.as_view(),
        name="course-progress",
    ),
    path(
        "courses/<int:pk>/reviews/",
        CourseReviewsView.as_view(),
        name="course-reviews",
    ),
    path(
        "courses/<int:pk>/sections/",
        CourseSectionsView.as_view(),
        name="course-sections",
    ),
    path("me/courses/", MyCoursesView.as_view(), name="my-courses"),
    path("me/teaching/", TeachingCoursesView.as_view(), name="teaching-courses"),
    path("me/teaching/stats/", TeachingStatsView.as_view(), name="teaching-stats"),
    path("users/<int:pk>/", PublicProfileView.as_view(), name="public-profile"),
    # Sections
    path("sections/<int:pk>/", SectionDetailView.as_view(), name="section-detail"),
    path(
        "sections/<int:pk>/lessons/",
        SectionLessonsView.as_view(),
        name="section-lessons",
    ),
    # Lessons
    path("lessons/<int:pk>/", LessonDetailView.as_view(), name="lesson-detail"),
    path(
        "lessons/<int:pk>/complete/",
        LessonCompleteView.as_view(),
        name="lesson-complete",
    ),
    path(
        "lessons/<int:pk>/incomplete/",
        LessonIncompleteView.as_view(),
        name="lesson-incomplete",
    ),
    path(
        "lessons/<int:pk>/comments/",
        LessonCommentsView.as_view(),
        name="lesson-comments",
    ),
    # Reviews (flat) & Comments (flat)
    path("reviews/<int:pk>/", ReviewDetailView.as_view(), name="review-detail"),
    path(
        "reviews/<int:pk>/replies/",
        ReviewRepliesView.as_view(),
        name="review-replies",
    ),
    path(
        "review-replies/<int:pk>/",
        ReviewReplyDetailView.as_view(),
        name="review-reply-detail",
    ),
    path("comments/<int:pk>/", CommentDetailView.as_view(), name="comment-detail"),
]
