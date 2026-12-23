import uuid

from decimal import Decimal

from django.db import models
from django.conf import settings
from django.core.validators import MinValueValidator


class Invoice(models.Model):

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    # ==========================================
    # COMPANY RELATION
    # ==========================================

    company = models.ForeignKey(
        "companies.Company",
        on_delete=models.PROTECT,
        related_name="invoices"
    )

    # ==========================================
    # BASIC INVOICE DETAILS
    # ==========================================

    invoice_number = models.CharField(
        max_length=100
    )

    invoice_date = models.DateField()

    financial_year = models.CharField(
        max_length=10
    )

    due_date = models.DateField(
        blank=True,
        null=True
    )

    currency = models.CharField(
        max_length=3,
        default="INR"
    )

    # ==========================================
    # COMPANY SNAPSHOT
    # ==========================================

    company_details = models.JSONField(
        default=dict
    )

    invoice_config_snapshot = models.JSONField(
        default=dict,
        blank=True
    )

    # ==========================================
    # BUYER DETAILS (BILL TO)
    # ==========================================

    buyer_details = models.JSONField(
        default=dict
    )

    # ==========================================
    # CONSIGNEE DETAILS (SHIP TO)
    # ==========================================

    consignee_details = models.JSONField(
        default=dict,
        blank=True
    )

    # ==========================================
    # DELIVERY AND REFERENCE DETAILS
    # ==========================================

    invoice_details = models.JSONField(
        default=dict,
        blank=True
    )

    # ==========================================
    # PRODUCT / SERVICE ITEMS
    # ==========================================

    items = models.JSONField(
        default=list
    )

    # ==========================================
    # COMPANY-SPECIFIC CUSTOM FIELDS
    # ==========================================

    custom_fields = models.JSONField(
        default=dict,
        blank=True
    )

    # ==========================================
    # TAX DETAILS
    # ==========================================

    place_of_supply = models.CharField(
        max_length=100,
        blank=True
    )

    place_of_supply_code = models.CharField(
        max_length=2,
        blank=True
    )

    # ==========================================
    # BILLING CALCULATIONS
    # ==========================================

    subtotal = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(0)]
    )

    discount = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(0)]
    )

    taxable_amount = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(0)]
    )

    cgst = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(0)]
    )

    sgst = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(0)]
    )

    igst = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(0)]
    )

    cess = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(0)]
    )

    total_tax = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(0)]
    )

    other_charges = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(0)]
    )

    round_off = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("0.00")
    )

    total_amount = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(0)]
    )

    # ==========================================
    # TAX SUMMARY
    # ==========================================

    tax_summary = models.JSONField(
        default=list,
        blank=True
    )

    # ==========================================
    # AMOUNT IN WORDS
    # ==========================================

    amount_in_words = models.TextField(
        blank=True
    )

    tax_amount_in_words = models.TextField(
        blank=True
    )

    # ==========================================
    # ADDITIONAL DETAILS
    # ==========================================

    declaration = models.TextField(
        blank=True
    )

    terms_conditions = models.TextField(
        blank=True
    )

    notes = models.TextField(
        blank=True
    )

    # ==========================================
    # CREATED BY
    # ==========================================

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="created_invoices"
    )

    # ==========================================
    # TIMESTAMPS
    # ==========================================

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    class Meta:

        db_table = "invoices"

        ordering = ["-created_at"]

        constraints = [
            models.UniqueConstraint(
                fields=[
                    "company",
                    "financial_year",
                    "invoice_number"
                ],
                name="unique_company_year_invoice"
            )
        ]

        indexes = [
            models.Index(
                fields=["company", "invoice_date"]
            ),
            models.Index(
                fields=["company", "created_at"]
            ),
            models.Index(
                fields=["invoice_number"]
            )
        ]

    def __str__(self):
        return f"{self.company.name} - {self.invoice_number}"