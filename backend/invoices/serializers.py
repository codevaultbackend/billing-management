from decimal import Decimal

from django.db import IntegrityError, transaction

from rest_framework import serializers
from rest_framework.exceptions import APIException

from companies.models import Company

from .models import Invoice

from .services import (
    calculate_invoice,
    company_snapshot
)


# ==========================================
# DUPLICATE INVOICE EXCEPTION
# ==========================================

class DuplicateInvoice(APIException):

    status_code = 409

    default_detail = (
        "Invoice number already exists for this company."
    )

    default_code = "duplicate_invoice"


# ==========================================
# BUYER / CONSIGNEE SERIALIZER
# ==========================================

class PartySerializer(serializers.Serializer):

    name = serializers.CharField(
        max_length=255
    )

    address = serializers.CharField(
        max_length=1000
    )

    gstin = serializers.CharField(

        max_length=15,

        required=False,

        allow_blank=True,

        default=""

    )

    state = serializers.CharField(

        max_length=100,

        required=False,

        allow_blank=True,

        default=""

    )

    stateCode = serializers.RegexField(

        r"^[0-9]{2}$",

        required=False,

        allow_blank=True,

        default=""

    )


# ==========================================
# INVOICE ITEM SERIALIZER
# ==========================================

class ItemSerializer(serializers.Serializer):

    description = serializers.CharField(
        max_length=500
    )

    hsn = serializers.CharField(

        max_length=20,

        allow_blank=True,

        required=False,

        default=""

    )

    quantity = serializers.DecimalField(

        max_digits=12,

        decimal_places=3,

        min_value=Decimal("0.001")

    )

    rate = serializers.DecimalField(

        max_digits=13,

        decimal_places=2,

        min_value=Decimal("0")

    )

    unit = serializers.CharField(

        max_length=30,

        default="Nos"

    )

    discount = serializers.DecimalField(

        max_digits=5,

        decimal_places=2,

        min_value=Decimal("0"),

        max_value=Decimal("100"),

        default=Decimal("0")

    )

    gstRate = serializers.DecimalField(

        max_digits=5,

        decimal_places=2,

        min_value=Decimal("0"),

        max_value=Decimal("100")

    )


# ==========================================
# CREATE INVOICE SERIALIZER
# ==========================================

class InvoiceCreateSerializer(serializers.Serializer):

    company = serializers.PrimaryKeyRelatedField(

        queryset=Company.objects.filter(
            is_active=True
        )

    )

    invoice_number = serializers.CharField(
        max_length=100
    )

    invoice_date = serializers.DateField()

    buyer_details = PartySerializer()

    consignee_details = PartySerializer(
        required=False
    )

    invoice_details = serializers.DictField(

        child=serializers.CharField(

            max_length=1000,

            allow_blank=True

        ),

        required=False,

        default=dict

    )

    items = ItemSerializer(

        many=True,

        allow_empty=False,

        max_length=200

    )

    custom_fields = serializers.DictField(

        child=serializers.CharField(

            max_length=1000,

            allow_blank=True

        ),

        required=False,

        default=dict

    )

    tax_type = serializers.ChoiceField(

        choices=Invoice.TaxType.choices

    )

    declaration = serializers.CharField(

        max_length=3000,

        required=False,

        allow_blank=True,

        default=""

    )

    # ==========================================
    # VALIDATE INVOICE NUMBER
    # ==========================================

    def validate_invoice_number(self, value):

        return value.strip().upper()

    # ==========================================
    # VALIDATE BUYER / CONSIGNEE
    # ==========================================

    def validate(self, attrs):

        if "consignee_details" not in attrs:

            attrs["consignee_details"] = dict(

                attrs["buyer_details"]

            )

        return attrs

    # ==========================================
    # VALIDATE COMPANY CUSTOM FIELDS
    # ==========================================

    def validate_company_fields(self, company, supplied):

        config = (

            company.invoice_config

            if isinstance(company.invoice_config, dict)

            else {}

        )

        definitions = config.get(
            "custom_fields",
            []
        )

        if not isinstance(definitions, list):

            raise serializers.ValidationError({

                "company": "Invalid invoice configuration."

            })

        fields = {

            field["name"]: field

            for field in definitions

            if isinstance(field, dict)

            and isinstance(field.get("name"), str)

        }

        unknown = set(supplied) - set(fields)

        if unknown:

            raise serializers.ValidationError({

                "custom_fields":
                    f"Unknown fields: {', '.join(sorted(unknown))}"

            })

        for name, definition in fields.items():

            value = supplied.get(name, "")

            if definition.get("required") and not value.strip():

                raise serializers.ValidationError({

                    "custom_fields": {

                        name: "This field is required."

                    }

                })

            if value and definition.get("type") == "number":

                serializers.DecimalField(

                    max_digits=16,

                    decimal_places=4

                ).run_validation(value)

            if value and definition.get("type") == "date":

                serializers.DateField().run_validation(value)

        return supplied

    # ==========================================
    # CREATE INVOICE
    # ==========================================

    def create(self, validated_data):

        company_id = validated_data.pop("company").pk

        items = validated_data.pop("items")

        number = validated_data["invoice_number"]

        try:

            with transaction.atomic():

                # LOCK COMPANY

                company = Company.objects.select_for_update().filter(

                    pk=company_id,

                    is_active=True

                ).first()

                if not company:

                    raise serializers.ValidationError({

                        "company": "Company is no longer active."

                    })

                # DUPLICATE INVOICE CHECK

                if Invoice.objects.filter(

                    company=company,

                    invoice_number__iexact=number

                ).exists():

                    raise DuplicateInvoice()

                # VALIDATE DYNAMIC FIELDS

                self.validate_company_fields(

                    company,

                    validated_data["custom_fields"]

                )

                # CALCULATE INVOICE

                try:

                    totals = calculate_invoice(

                        items,

                        validated_data["tax_type"]

                    )

                except ValueError as exc:

                    raise serializers.ValidationError({

                        "items": str(exc)

                    })

                # SAVE INVOICE IN DATABASE
                # GOOGLE SHEETS STATUS = PENDING

                invoice = Invoice.objects.create(

                    company=company,

                    company_details=company_snapshot(company),

                    created_by=self.context["request"].user,

                    sheet_sync_status=(
                        Invoice.SheetSyncStatus.PENDING
                    ),

                    **validated_data,

                    **totals

                )

                return invoice

        except IntegrityError:

            if Invoice.objects.filter(

                company_id=company_id,

                invoice_number__iexact=number

            ).exists():

                raise DuplicateInvoice()

            raise


# ==========================================
# FULL INVOICE SERIALIZER
# ==========================================

class InvoiceSerializer(serializers.ModelSerializer):

    class Meta:

        model = Invoice

        fields = (

            "id",

            "company",

            "invoice_number",

            "invoice_date",

            "company_details",

            "buyer_details",

            "consignee_details",

            "invoice_details",

            "items",

            "custom_fields",

            "tax_type",

            "subtotal",

            "discount",

            "taxable_amount",

            "cgst",

            "sgst",

            "igst",

            "total_tax",

            "round_off",

            "total_amount",

            "tax_summary",

            "amount_in_words",

            "tax_amount_in_words",

            "declaration",

            "created_by",

            "created_at",

            "updated_at",

            "sheet_sync_status",

            "sheet_synced_at"

        )

        read_only_fields = fields


# ==========================================
# INVOICE LIST SERIALIZER
# ==========================================

class InvoiceListSerializer(serializers.ModelSerializer):

    class Meta:

        model = Invoice

        fields = [

            "id",

            "company",

            "company_details",

            "invoice_number",

            "invoice_date",

            "buyer_details",

            "total_amount",

            "created_at",

            "sheet_sync_status",

            "sheet_synced_at"

        ]

        read_only_fields = fields