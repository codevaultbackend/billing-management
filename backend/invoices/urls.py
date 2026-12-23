from django.urls import path

from .views import (
    InvoiceListCreateView,
    InvoiceDetailView,
    NextInvoiceNumberView
)

app_name = "invoices"

urlpatterns = [

    # Create Invoice & Fetch All / Company Wise Invoices
    path(
        "",
        InvoiceListCreateView.as_view(),
        name="invoice_list_create"
    ),

    # Generate Next Invoice Number
    path(
        "next-number/",
        NextInvoiceNumberView.as_view(),
        name="invoice_next_number"
    ),

    # Fetch Single Invoice Details
    path(
        "<uuid:invoice_id>/",
        InvoiceDetailView.as_view(),
        name="invoice_detail"
    ),

]