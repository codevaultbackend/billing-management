import logging

from functools import partial

from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404

from rest_framework import serializers, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from companies.models import Company

from .models import Invoice

from .serializers import (
    InvoiceCreateSerializer,
    InvoiceSerializer,
    InvoiceListSerializer
)

from .services import next_invoice_number


logger = logging.getLogger(__name__)


# ==========================================
# GOOGLE SHEETS SYNCHRONIZATION
# ==========================================

def try_sync_after_commit(invoice):

    try:

        from .google_sheets import sync_invoice

        sync_invoice(invoice.pk)

        invoice.refresh_from_db(

            fields=[

                "sheet_sync_status",

                "sheet_synced_at"

            ]

        )

    except Exception as exc:

        logger.warning(

            "Invoice Sheets sync did not complete: %s (%s)",

            invoice.pk,

            type(exc).__name__

        )


# ==========================================
# INVOICE FILTER VALIDATION
# ==========================================

class InvoiceFilters(serializers.Serializer):

    company = serializers.IntegerField(

        min_value=1,

        required=False

    )

    search = serializers.CharField(

        required=False,

        allow_blank=True,

        max_length=200

    )

    from_date = serializers.DateField(
        required=False
    )

    to_date = serializers.DateField(
        required=False
    )

    def validate(self, attrs):

        if (

            attrs.get("from_date")

            and attrs.get("to_date")

            and attrs["from_date"] > attrs["to_date"]

        ):

            raise serializers.ValidationError(

                "From date cannot be after to date."

            )

        return attrs


# ==========================================
# INVOICE PAGINATION
# ==========================================

class InvoicePagination(PageNumberPagination):

    page_size = 20

    page_size_query_param = "page_size"

    max_page_size = 100

    def get_paginated_response(self, data):

        return Response({

            "success": True,

            "total": self.page.paginator.count,

            "next": self.get_next_link(),

            "previous": self.get_previous_link(),

            "invoices": data

        })


# ==========================================
# CREATE & FETCH INVOICES
# ==========================================

class InvoiceListCreateView(APIView):

    permission_classes = [IsAuthenticated]

    # ==========================================
    # CREATE INVOICE
    # ==========================================

    def post(self, request):

        serializer = InvoiceCreateSerializer(

            data=request.data,

            context={"request": request}

        )

        serializer.is_valid(
            raise_exception=True
        )

        # Save invoice in database first

        invoice = serializer.save()

        # Optional Google Sheets synchronization
        # Only after successful database commit

        if settings.GOOGLE_SHEETS_SYNC_ON_SAVE:

            transaction.on_commit(

                partial(

                    try_sync_after_commit,

                    invoice

                )

            )

        return Response({

            "success": True,

            "message": "Invoice created successfully",

            "invoice": InvoiceSerializer(invoice).data

        }, status=status.HTTP_201_CREATED)

    # ==========================================
    # FETCH INVOICES
    # ==========================================

    def get(self, request):

        filters = InvoiceFilters(

            data=request.query_params

        )

        filters.is_valid(
            raise_exception=True
        )

        data = filters.validated_data

        invoices = Invoice.objects.all()

        # Company Wise Filter

        if "company" in data:

            get_object_or_404(

                Company,

                pk=data["company"]

            )

            invoices = invoices.filter(

                company_id=data["company"]

            )

        # Search Filter

        if data.get("search"):

            search = data["search"]

            invoices = invoices.filter(

                Q(invoice_number__icontains=search)

                | Q(buyer_details__name__icontains=search)

                | Q(buyer_details__gstin__icontains=search)

            )

        # From Date Filter

        if "from_date" in data:

            invoices = invoices.filter(

                invoice_date__gte=data["from_date"]

            )

        # To Date Filter

        if "to_date" in data:

            invoices = invoices.filter(

                invoice_date__lte=data["to_date"]

            )

        # Pagination

        paginator = InvoicePagination()

        page = paginator.paginate_queryset(

            invoices,

            request,

            view=self

        )

        serializer = InvoiceListSerializer(

            page,

            many=True

        )

        return paginator.get_paginated_response(

            serializer.data

        )


# ==========================================
# FETCH SINGLE INVOICE
# ==========================================

class InvoiceDetailView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request, invoice_id):

        invoice = get_object_or_404(

            Invoice,

            pk=invoice_id

        )

        serializer = InvoiceSerializer(invoice)

        return Response({

            "success": True,

            "invoice": serializer.data

        }, status=status.HTTP_200_OK)


# ==========================================
# NEXT INVOICE NUMBER
# ==========================================

class NextInvoiceNumberView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        field = serializers.IntegerField(
            min_value=1
        )

        company_id = field.run_validation(

            request.query_params.get("company")

        )

        company = get_object_or_404(

            Company,

            pk=company_id,

            is_active=True

        )

        return Response({

            "success": True,

            "invoice_number": next_invoice_number(company)

        }, status=status.HTTP_200_OK)