import logging

import stripe
from django.conf import settings
from django.shortcuts import get_object_or_404, redirect
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from api.models import Payment
from api.services import check_payment, handle_stripe_event

logger = logging.getLogger(__name__)


class StripeWebhookView(APIView):
    """Stripe calls this after a payment. Its signature takes the place of a login."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        try:
            event = stripe.Webhook.construct_event(
                request.body,
                request.headers.get("Stripe-Signature"),
                settings.STRIPE_WEBHOOK_SECRET,
            )
        except (ValueError, stripe.SignatureVerificationError) as exc:
            logger.warning("Refused a Stripe webhook: %s", exc)
            return Response(
                {"detail": "Invalid signature."}, status=status.HTTP_400_BAD_REQUEST
            )
        handle_stripe_event(event)
        return Response(status=status.HTTP_200_OK)


class PaymentReturnView(APIView):
    """Stripe sends students here after they pay. They continue to the course page."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request, reference):
        payment = get_object_or_404(Payment, reference=reference)
        try:
            check_payment(payment)
        except stripe.StripeError:
            # The webhook will enroll them, or a new click on the button
            logger.exception("Could not check payment %s", reference)
        return redirect(f"/courses/{payment.course_id}")
