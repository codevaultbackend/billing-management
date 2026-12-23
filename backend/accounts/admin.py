from django.contrib import admin

from django.contrib.auth.admin import UserAdmin

from django.contrib.auth.forms import (
    UserCreationForm,
    UserChangeForm,
)

from .models import User


# ==========================================
# USER CREATION FORM
# ==========================================

class CustomUserCreationForm(UserCreationForm):

    class Meta:

        model = User

        fields = (
            "email",
            "name",
        )


# ==========================================
# USER UPDATE FORM
# ==========================================

class CustomUserChangeForm(UserChangeForm):

    class Meta:

        model = User

        fields = "__all__"


# ==========================================
# USER ADMIN PANEL
# ==========================================

@admin.register(User)
class CustomUserAdmin(UserAdmin):

    add_form = CustomUserCreationForm

    form = CustomUserChangeForm

    model = User

    list_display = (

        "email",

        "name",

        "is_active",

        "is_staff",

        "created_at",
    )

    list_filter = (

        "is_active",

        "is_staff",

        "is_superuser",
    )

    search_fields = (

        "email",

        "name",
    )

    ordering = ("-created_at",)

    readonly_fields = (

        "created_at",

        "updated_at",

        "last_login",
    )

    fieldsets = (

        (
            None,
            {
                "fields": (
                    "email",
                    "password",
                )
            },
        ),

        (
            "Personal Information",
            {
                "fields": (
                    "name",
                )
            },
        ),

        (
            "Permissions",
            {
                "fields": (

                    "is_active",

                    "is_staff",

                    "is_superuser",

                    "groups",

                    "user_permissions",
                )
            },
        ),

        (
            "Important Dates",
            {
                "fields": (

                    "last_login",

                    "created_at",

                    "updated_at",
                )
            },
        ),
    )

    add_fieldsets = (

        (
            None,
            {
                "classes": ("wide",),

                "fields": (

                    "email",

                    "name",

                    "password1",

                    "password2",

                    "is_active",

                    "is_staff",
                ),
            },
        ),
    )


# ==========================================
# ADMIN PANEL BRANDING
# ==========================================

admin.site.site_header = "Billing Management Admin"

admin.site.site_title = "Billing Management"

admin.site.index_title = "Administration Dashboard"