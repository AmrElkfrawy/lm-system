import logging

import stripe
from django.conf import settings
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from api.services import handle_stripe_event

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
