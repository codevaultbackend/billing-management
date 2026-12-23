from django.contrib import admin

from django.urls import path, include

from django.conf import settings

from django.conf.urls.static import static

from django.http import JsonResponse

from invoices.dashboard_views import DashboardView


# ==========================================
# ROOT API
# ==========================================

def home(request):

    return JsonResponse({

        "success": True,

        "message": "Welcome to Billing Management API",

        "version": "1.0.0",

    })


# ==========================================
# HEALTH CHECK API
# ==========================================

def health_check(request):

    return JsonResponse({

        "success": True,

        "message": "Billing Management Backend is running",

        "version": "1.0.0",

    })


# ==========================================
# URL PATTERNS
# ==========================================

urlpatterns = [

    path("", home),

    path("admin/", admin.site.urls),

    path("api/health/", health_check),

    # Authentication APIs

    path(
        "api/auth/",
        include("accounts.urls"),
    ),

    # Company APIs

    path(
        "api/companies/",
        include("companies.urls"),
    ),

    # Invoice APIs

    path(
        "api/invoices/",
        include("invoices.urls"),
    ),

    # Dashboard API

    path(
        "api/dashboard/",
        DashboardView.as_view(),
        name="dashboard",
    ),

]


# ==========================================
# DEVELOPMENT MEDIA FILES
# ==========================================

if settings.DEBUG:

    urlpatterns += static(

        settings.MEDIA_URL,

        document_root=settings.MEDIA_ROOT

    )