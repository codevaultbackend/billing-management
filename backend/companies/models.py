import uuid

from django.db import models


class Company(models.Model):

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    # Basic Company Details

    name = models.CharField(
        max_length=255
    )

    company_code = models.CharField(
        max_length=30,
        unique=True
    )

    logo = models.URLField(
        max_length=1000,
        blank=True
    )

    # Contact Details

    email = models.EmailField(
        blank=True
    )

    phone = models.CharField(
        max_length=20,
        blank=True
    )

    website = models.URLField(
        blank=True
    )

    # Company Address

    address = models.TextField()

    city = models.CharField(
        max_length=100,
        blank=True
    )

    state = models.CharField(
        max_length=100
    )

    state_code = models.CharField(
        max_length=2
    )

    pincode = models.CharField(
        max_length=10,
        blank=True
    )

    country = models.CharField(
        max_length=100,
        default="India"
    )

    # Tax Details

    gstin = models.CharField(
        max_length=15,
        blank=True
    )

    pan = models.CharField(
        max_length=10,
        blank=True
    )

    cin = models.CharField(
        max_length=30,
        blank=True
    )

    # Bank Details

    bank_details = models.JSONField(
        default=dict,
        blank=True
    )

    # Invoice Settings

    invoice_prefix = models.CharField(
        max_length=30,
        blank=True
    )

    invoice_config = models.JSONField(
        default=dict,
        blank=True
    )

    declaration = models.TextField(
        blank=True
    )

    terms_conditions = models.TextField(
        blank=True
    )

    # Company Status

    is_active = models.BooleanField(
        default=True
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    class Meta:
        db_table = "companies"
        verbose_name_plural = "Companies"
        ordering = ["name"]

    def __str__(self):
        return self.name