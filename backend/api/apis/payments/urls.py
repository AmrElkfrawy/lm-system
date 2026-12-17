from django.urls import path

from api.apis.payments.views import PaymentReturnView, StripeWebhookView

urlpatterns = [
    path("payments/webhook/", StripeWebhookView.as_view(), name="stripe-webhook"),
    path(
        "payments/<uuid:reference>/return/",
        PaymentReturnView.as_view(),
        name="payment-return",
    ),
]
