import uuid

from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models.functions import Lower


# ==========================================
# MONEY FIELD
# ==========================================

def money_field():

    return models.DecimalField(

        max_digits=16,

        decimal_places=2,

        default=Decimal("0.00"),

        validators=[
            MinValueValidator(Decimal("0.00"))
        ]

    )


# ==========================================
# INVOICE MODEL
# ==========================================

class Invoice(models.Model):

    # ==========================================
    # TAX TYPE
    # ==========================================

    class TaxType(models.TextChoices):

        INTRA = "intra", "CGST + SGST"

        INTER = "inter", "IGST"

    # ==========================================
    # GOOGLE SHEETS SYNC STATUS
    # ==========================================

    class SheetSyncStatus(models.TextChoices):

        NOT_REQUESTED = "not_requested", "Not Requested"

        PENDING = "pending", "Pending"

        SYNCED = "synced", "Synced"

        FAILED = "failed", "Failed"

    # ==========================================
    # PRIMARY INFORMATION
    # ==========================================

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

    invoice_number = models.CharField(
        max_length=100
    )

    invoice_date = models.DateField(
        db_index=True
    )

    # ==========================================
    # COMPANY INFORMATION
    # ==========================================

    company_details = models.JSONField(
        default=dict
    )

    # ==========================================
    # CUSTOMER INFORMATION
    # ==========================================

    buyer_details = models.JSONField(
        default=dict
    )

    consignee_details = models.JSONField(

        default=dict,

        blank=True

    )

    # ==========================================
    # ADDITIONAL INVOICE INFORMATION
    # ==========================================

    invoice_details = models.JSONField(

        default=dict,

        blank=True

    )

    # ==========================================
    # PRODUCTS / SERVICES
    # ==========================================

    items = models.JSONField(
        default=list
    )

    # ==========================================
    # DYNAMIC COMPANY FIELDS
    # ==========================================

    custom_fields = models.JSONField(

        default=dict,

        blank=True

    )

    # ==========================================
    # TAX INFORMATION
    # ==========================================

    tax_type = models.CharField(

        max_length=10,

        choices=TaxType.choices

    )

    # ==========================================
    # AMOUNT CALCULATION
    # ==========================================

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

    # ==========================================
    # TAX SUMMARY
    # ==========================================

    tax_summary = models.JSONField(

        default=list,

        blank=True

    )

    amount_in_words = models.TextField(
        blank=True
    )

    tax_amount_in_words = models.TextField(
        blank=True
    )

    declaration = models.TextField(
        blank=True
    )

    # ==========================================
    # USER INFORMATION
    # ==========================================

    created_by = models.ForeignKey(

        settings.AUTH_USER_MODEL,

        on_delete=models.PROTECT,

        related_name="created_invoices"

    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    # ==========================================
    # GOOGLE SHEETS SYNCHRONIZATION
    # ==========================================

    sheet_sync_status = models.CharField(

        max_length=20,

        choices=SheetSyncStatus.choices,

        default=SheetSyncStatus.NOT_REQUESTED,

        db_index=True,

        editable=False

    )

    sheet_synced_at = models.DateTimeField(

        null=True,

        blank=True,

        editable=False

    )

    sheet_sync_attempted_at = models.DateTimeField(

        null=True,

        blank=True,

        editable=False

    )

    sheet_sync_error = models.CharField(

        max_length=500,

        blank=True,

        default="",

        editable=False

    )

    # ==========================================
    # RESERVED SPREADSHEET DESTINATION
    # ==========================================

    sheet_spreadsheet_id = models.CharField(

        max_length=255,

        blank=True,

        default="",

        editable=False

    )

    sheet_tab = models.CharField(

        max_length=40,

        blank=True,

        default="",

        editable=False

    )

    sheet_row = models.PositiveIntegerField(

        null=True,

        blank=True,

        editable=False

    )

    # ==========================================
    # MODEL CONFIGURATION
    # ==========================================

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

                condition=models.Q(
                    total_amount__gte=0
                ),

                name="invoice_total_non_negative"

            ),

            models.UniqueConstraint(

                fields=[

                    "sheet_spreadsheet_id",

                    "sheet_tab",

                    "sheet_row"

                ],

                condition=models.Q(
                    sheet_row__isnull=False
                ),

                name="unique_invoice_sheet_destination"

            ),

            models.CheckConstraint(

                condition=(

                    models.Q(sheet_row__isnull=True)

                    |

                    models.Q(sheet_row__gte=2)

                ),

                name="invoice_sheet_row_gte_2"

            )

        ]

        indexes = [

            models.Index(

                fields=[
                    "company",
                    "invoice_date"
                ],

                name="invoice_company_date_idx"

            )

        ]

    def __str__(self):

        return f"{self.company.name} - {self.invoice_number}"