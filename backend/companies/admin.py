from django import forms
from django.contrib import admin
from django.utils.html import format_html

from .models import Company


# ==========================================
# COMPANY ADMIN FORM
# ==========================================

class CompanyAdminForm(forms.ModelForm):

    class Meta:

        model = Company

        fields = "__all__"

    def clean_google_sheet_id(self):

        sheet_id = (
            self.cleaned_data.get("google_sheet_id") or ""
        ).strip()

        if sheet_id:

            from invoices.models import Invoice

            used = Invoice.objects.filter(
                sheet_spreadsheet_id=sheet_id
            )

            if self.instance.pk:

                used = used.exclude(
                    company_id=self.instance.pk
                )

            if used.exists():

                raise forms.ValidationError(
                    "This spreadsheet is reserved by another company."
                )

        return sheet_id


# ==========================================
# COMPANY ADMIN
# ==========================================

@admin.register(Company)
class CompanyAdmin(admin.ModelAdmin):

    form = CompanyAdminForm

    list_display = (
        "id",
        "logo_preview",
        "name",
        "company_code",
        "gstin",
        "state",
        "sheet_configured",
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
        "open_sheet",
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
            "Google Sheets Integration",
            {
                "fields": (
                    "google_sheet_id",
                    "open_sheet",
                ),

                "description": (
                    "Enter the Google Spreadsheet ID. "
                    "Make sure the spreadsheet is shared "
                    "with the service account as Editor. "
                    "Previously reserved invoice destinations "
                    "remain unchanged."
                ),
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

    # ==========================================
    # COMPANY LOGO PREVIEW
    # ==========================================

    @admin.display(description="Logo")
    def logo_preview(self, obj):

        if obj and obj.logo:

            return format_html(
                '<img src="{}" style="width:100px; '
                'height:45px; object-fit:contain; '
                'background:white; border-radius:5px;" />',
                obj.logo.url
            )

        return "No Logo"

    # ==========================================
    # GOOGLE SHEET CONFIGURATION STATUS
    # ==========================================

    @admin.display(
        description="Sheet Configured",
        boolean=True
    )
    def sheet_configured(self, obj):

        return bool(obj.google_sheet_id)

    # ==========================================
    # OPEN GOOGLE SPREADSHEET
    # ==========================================

    @admin.display(description="Google Spreadsheet")
    def open_sheet(self, obj):

        if obj and obj.google_sheet_id:

            return format_html(
                '<a href="https://docs.google.com/'
                'spreadsheets/d/{}/edit" '
                'target="_blank" '
                'rel="noopener noreferrer">'
                'Open Google Sheet</a>',
                obj.google_sheet_id
            )

        return "Not Configured"