from rest_framework import serializers

from .models import Company


# ==========================================
# COMPANY SERIALIZER
# ==========================================

class CompanySerializer(serializers.ModelSerializer):

    class Meta:

        model = Company

        fields = (
            "id",
            "name",
            "company_code",
            "logo",
            "address",
            "gstin",
            "state",
            "state_code",
            "invoice_config",
            "is_active",
            "created_at",
            "updated_at",
        )

        read_only_fields = fields