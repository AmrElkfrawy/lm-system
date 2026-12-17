from django.urls import path

from api.apis.payments.views import StripeWebhookView

urlpatterns = [
    path("payments/webhook/", StripeWebhookView.as_view(), name="stripe-webhook"),
]
