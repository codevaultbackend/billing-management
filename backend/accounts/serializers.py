from rest_framework import serializers
from rest_framework_simplejwt.serializers import (
    TokenObtainPairSerializer,
)
from .models import User


# ==========================================
# USER SERIALIZER
# ==========================================

class UserSerializer(serializers.ModelSerializer):

    class Meta:
        model = User

        fields = (
            "id",
            "name",
            "email",
            "is_active",
            "is_staff",
            "created_at",
        )

        read_only_fields = fields


# ==========================================
# LOGIN SERIALIZER
# ==========================================

class LoginSerializer(TokenObtainPairSerializer):

    def validate(self, attrs):

        attrs["email"] = attrs["email"].strip().lower()

        data = super().validate(attrs)

        return {
            "success": True,
            "message": "Login successful",
            "access": data["access"],
            "refresh": data["refresh"],
            "user": UserSerializer(self.user).data,
        }


# ==========================================
# LOGOUT SERIALIZER
# ==========================================

class LogoutSerializer(serializers.Serializer):

    refresh = serializers.CharField()