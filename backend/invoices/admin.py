from django.contrib import admin

from .models import Invoice


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):

    list_display = (

        "invoice_number",
        "company",
        "invoice_date",
        "buyer_name",
        "taxable_amount",
        "total_tax",
        "total_amount",
        "created_by",
        "created_at"
    )

    list_display_links = (
        "invoice_number",
    )

    list_filter = (

        "company",
        "tax_type",
        "invoice_date"
    )

    search_fields = (

        "invoice_number",
        "company__name",
        "buyer_details__name",
        "buyer_details__gstin"
    )

    date_hierarchy = "invoice_date"

    list_select_related = (
        "company",
        "created_by"
    )

    list_per_page = 25

    @admin.display(description="Buyer Name")
    def buyer_name(self, obj):

        return obj.buyer_details.get(
            "name", "-"
        )

    def get_readonly_fields(self, request, obj=None):

        return [
            field.name
            for field in self.model._meta.fields
        ]

    def has_add_permission(self, request):

        return False

    def has_change_permission(self, request, obj=None):

        return False

    def has_delete_permission(self, request, obj=None):

        return False