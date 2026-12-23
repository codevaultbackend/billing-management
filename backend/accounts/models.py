from django.db import models

from django.contrib.auth.models import (
    AbstractBaseUser,
    BaseUserManager,
    PermissionsMixin,
)


# ==========================================
# CUSTOM USER MANAGER
# ==========================================

class UserManager(BaseUserManager):

    def create_user(
        self,
        email,
        password=None,
        **extra_fields
    ):

        if not email:
            raise ValueError("Email is required.")

        if not password:
            raise ValueError("Password is required.")

        email = self.normalize_email(email).lower()

        user = self.model(
            email=email,
            **extra_fields
        )

        user.set_password(password)

        user.save(using=self._db)

        return user

    def create_superuser(
        self,
        email,
        password=None,
        **extra_fields
    ):

        extra_fields.setdefault("is_staff", True)

        extra_fields.setdefault("is_superuser", True)

        extra_fields.setdefault("is_active", True)

        if extra_fields.get("is_staff") is not True:
            raise ValueError(
                "Superuser must have is_staff=True."
            )

        if extra_fields.get("is_superuser") is not True:
            raise ValueError(
                "Superuser must have is_superuser=True."
            )

        return self.create_user(
            email,
            password,
            **extra_fields
        )


# ==========================================
# CUSTOM USER MODEL
# ==========================================

class User(AbstractBaseUser, PermissionsMixin):

    email = models.EmailField(
        unique=True,
        db_index=True
    )

    name = models.CharField(
        max_length=150
    )

    is_active = models.BooleanField(
        default=True
    )

    is_staff = models.BooleanField(
        default=False
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    objects = UserManager()

    USERNAME_FIELD = "email"

    REQUIRED_FIELDS = ["name"]

    class Meta:

        db_table = "users"

        ordering = ["-created_at"]

        verbose_name = "User"

        verbose_name_plural = "Users"

    def save(self, *args, **kwargs):

        self.email = self.email.strip().lower()

        super().save(*args, **kwargs)

    def __str__(self):

        return self.email