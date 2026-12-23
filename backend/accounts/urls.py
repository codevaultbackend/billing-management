from django.urls import path

from .views import (
    LoginView,
    RefreshTokenView,
    LogoutView,
    UserProfileView,
)


# ==========================================
# AUTHENTICATION ROUTES
# ==========================================

urlpatterns = [

    path(
        "login/",
        LoginView.as_view(),
        name="login",
    ),

    path(
        "refresh/",
        RefreshTokenView.as_view(),
        name="token_refresh",
    ),

    path(
        "logout/",
        LogoutView.as_view(),
        name="logout",
    ),

    path(
        "me/",
        UserProfileView.as_view(),
        name="user_profile",
    ),

]