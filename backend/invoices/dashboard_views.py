from decimal import Decimal

from django.db.models import Count, Sum, Q
from django.utils import timezone

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status

from companies.models import Company

from .models import Invoice
from .serializers import InvoiceListSerializer


# ==========================================
# DASHBOARD SUMMARY API
# ==========================================

class DashboardView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        # ==========================================
        # CURRENT MONTH DATE RANGE
        # ==========================================

        today = timezone.localdate()

        month_start = today.replace(day=1)

        if today.month == 12:

            next_month_start = month_start.replace(

                year=today.year + 1,

                month=1

            )

        else:

            next_month_start = month_start.replace(

                month=today.month + 1

            )

        # ==========================================
        # TOTAL ACTIVE COMPANIES
        # ==========================================

        total_companies = Company.objects.filter(

            is_active=True

        ).count()

        # ==========================================
        # INVOICE STATISTICS
        # ==========================================

        invoices = Invoice.objects.all()

        stats = invoices.aggregate(

            total_invoices=Count("id"),

            total_billing=Sum("total_amount"),

            this_month=Count(

                "id",

                filter=Q(

                    invoice_date__gte=month_start,

                    invoice_date__lt=next_month_start

                )

            )

        )

        total_billing = (
            stats["total_billing"] or Decimal("0.00")
        )

        # ==========================================
        # RECENT INVOICES
        # ==========================================

        recent_invoices = invoices.order_by(

            "-created_at",

            "-id"

        )[:5]

        recent_invoice_data = InvoiceListSerializer(

            recent_invoices,

            many=True

        ).data

        # ==========================================
        # FINAL RESPONSE
        # ==========================================

        return Response({

            "success": True,

            "message": "Dashboard data fetched successfully",

            "total_companies": total_companies,

            "total_invoices": stats["total_invoices"],

            "total_billing": format(total_billing, ".2f"),

            "this_month": stats["this_month"],

            "recent_invoices": recent_invoice_data

        }, status=status.HTTP_200_OK)