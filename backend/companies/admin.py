from django.contrib import admin
from django.utils.html import format_html

from .models import Company


# ==========================================
# COMPANY ADMIN
# ==========================================

@admin.register(Company)
class CompanyAdmin(admin.ModelAdmin):

    list_display = (
        "id",
        "logo_preview",
        "name",
        "company_code",
        "gstin",
        "state",
        "is_active",
        "created_at",
    )

    list_display_links = (
        "id",
        "name",
    )

    list_filter = (
        "is_active",
        "state",
        "created_at",
    )

    search_fields = (
        "name",
        "company_code",
        "gstin",
    )

    list_editable = (
        "is_active",
    )

    readonly_fields = (
        "logo_preview",
        "created_at",
        "updated_at",
    )

    ordering = ("name",)

    list_per_page = 20

    fieldsets = (

        (
            "Company Information",
            {
                "fields": (
                    "name",
                    "company_code",
                    "logo",
                    "logo_preview",
                    "address",
                )
            },
        ),

        (
            "GST Information",
            {
                "fields": (
                    "gstin",
                    "state",
                    "state_code",
                )
            },
        ),

        (
            "Invoice Configuration",
            {
                "fields": (
                    "invoice_config",
                )
            },
        ),

        (
            "Company Status",
            {
                "fields": (
                    "is_active",
                )
            },
        ),

        (
            "Timestamps",
            {
                "fields": (
                    "created_at",
                    "updated_at",
                )
            },
        ),
    )

    @admin.display(description="Logo")
    def logo_preview(self, obj):

        if obj.logo:

            return format_html(
                '<img src="{}" style="width:100px; '
                'height:45px; object-fit:contain; '
                'background:white; border-radius:5px;" />',
                obj.logo.url
            )

        return "No Logo"