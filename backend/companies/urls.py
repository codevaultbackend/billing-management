from django.urls import path

from .views import (
    CompanyListView,
    CompanyDetailView,
)


# ==========================================
# COMPANY ROUTES
# ==========================================

urlpatterns = [

    path(
        "",
        CompanyListView.as_view(),
        name="company_list"
    ),

    path(
        "<int:company_id>/",
        CompanyDetailView.as_view(),
        name="company_detail"
    ),

]