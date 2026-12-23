import uuid
from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models.functions import Lower


def money_field():
    return models.DecimalField(
        max_digits=16,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[
            MinValueValidator(Decimal("0.00"))
        ]
    )


class Invoice(models.Model):

    class TaxType(models.TextChoices):
        INTRA = "intra", "CGST + SGST"
        INTER = "inter", "IGST"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    company = models.ForeignKey(
        "companies.Company",
        on_delete=models.PROTECT,
        related_name="invoices"
    )

    invoice_number = models.CharField(max_length=100)

    invoice_date = models.DateField(db_index=True)

    # Company Information
    company_details = models.JSONField(default=dict)

    # Customer Information
    buyer_details = models.JSONField(default=dict)

    consignee_details = models.JSONField(
        default=dict,
        blank=True
    )

    # Additional Invoice Information
    invoice_details = models.JSONField(
        default=dict,
        blank=True
    )

    # Products / Services
    items = models.JSONField(default=list)

    # Dynamic Company-Specific Fields
    custom_fields = models.JSONField(
        default=dict,
        blank=True
    )

    # Tax Information
    tax_type = models.CharField(
        max_length=10,
        choices=TaxType.choices
    )

    # Amount Calculation
    subtotal = money_field()

    discount = money_field()

    taxable_amount = money_field()

    cgst = money_field()

    sgst = money_field()

    igst = money_field()

    total_tax = money_field()

    round_off = models.DecimalField(
        max_digits=16,
        decimal_places=2,
        default=Decimal("0.00")
    )

    total_amount = money_field()

    # Tax Summary
    tax_summary = models.JSONField(
        default=list,
        blank=True
    )

    amount_in_words = models.TextField(blank=True)

    tax_amount_in_words = models.TextField(blank=True)

    declaration = models.TextField(blank=True)

    # User Information
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="created_invoices"
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:

        db_table = "invoices"

        ordering = [
            "-invoice_date",
            "-created_at",
            "-id"
        ]

        constraints = [

            models.UniqueConstraint(
                Lower("invoice_number"),
                models.F("company"),
                name="unique_company_invoice_number"
            ),

            models.CheckConstraint(
                condition=models.Q(total_amount__gte=0),
                name="invoice_total_non_negative"
            )
        ]

        indexes = [
            models.Index(
                fields=["company", "invoice_date"],
                name="invoice_company_date_idx"
            )
        ]

    def __str__(self):
        return f"{self.company.name} - {self.invoice_number}"