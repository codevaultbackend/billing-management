from django.core.validators import RegexValidator
from django.db import models


# ==========================================
# COMPANY MODEL
# ==========================================

class Company(models.Model):

    name = models.CharField(
        max_length=255
    )

    company_code = models.CharField(
        max_length=50,
        unique=True
    )

    logo = models.ImageField(
        upload_to="company_logos/",
        blank=True,
        null=True
    )

    address = models.TextField()

    gstin = models.CharField(
        max_length=15,
        blank=True
    )

    state = models.CharField(
        max_length=100
    )

    state_code = models.CharField(
        max_length=2
    )

    invoice_config = models.JSONField(
        default=dict,
        blank=True
    )

    # ==========================================
    # GOOGLE SHEETS CONFIGURATION
    # ==========================================

    google_sheet_id = models.CharField(
        max_length=255,
        blank=True,
        default="",
        validators=[
            RegexValidator(
                regex=r"^[A-Za-z0-9_-]+$",
                message="Enter spreadsheet ID, not the full URL."
            )
        ],
        help_text="Google Spreadsheet ID between /d/ and /edit."
    )

    # ==========================================
    # COMPANY STATUS
    # ==========================================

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

        ordering = ["name"]

        verbose_name = "Company"

        verbose_name_plural = "Companies"

        constraints = [

            models.UniqueConstraint(
                fields=["google_sheet_id"],
                condition=~models.Q(
                    google_sheet_id=""
                ),
                name="unique_configured_google_sheet"
            )

        ]

    def __str__(self):

        return self.name