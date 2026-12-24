import os

from pathlib import Path
from datetime import timedelta

import dj_database_url

from dotenv import load_dotenv


# ==========================================
# BASE DIRECTORY
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")


# ==========================================
# ENVIRONMENT HELPERS
# ==========================================

def env_list(key, default=""):

    return [

        value.strip()

        for value in os.getenv(key, default).split(",")

        if value.strip()

    ]


# ==========================================
# SECURITY CONFIGURATION
# ==========================================

SECRET_KEY = os.environ["SECRET_KEY"]

DEBUG = os.getenv(

    "DEBUG",

    "False"

).lower() == "true"


ALLOWED_HOSTS = env_list(

    "ALLOWED_HOSTS",

    "localhost,127.0.0.1"

)


# ==========================================
# RENDER CONFIGURATION
# ==========================================

RENDER_EXTERNAL_HOSTNAME = os.getenv(

    "RENDER_EXTERNAL_HOSTNAME"

)

if RENDER_EXTERNAL_HOSTNAME:

    if RENDER_EXTERNAL_HOSTNAME not in ALLOWED_HOSTS:

        ALLOWED_HOSTS.append(
            RENDER_EXTERNAL_HOSTNAME
        )


# ==========================================
# APPLICATION DEFINITION
# ==========================================

INSTALLED_APPS = [

    # Django Apps

    "django.contrib.admin",

    "django.contrib.auth",

    "django.contrib.contenttypes",

    "django.contrib.sessions",

    "django.contrib.messages",

    "django.contrib.staticfiles",

    # Third Party Apps

    "rest_framework",

    "rest_framework_simplejwt.token_blacklist",

    "corsheaders",

    # Cloudinary

    "cloudinary_storage",

    "cloudinary",

    # Local Apps

    "accounts",

    "companies",

    "invoices",

]


# ==========================================
# MIDDLEWARE
# ==========================================

MIDDLEWARE = [

    "django.middleware.security.SecurityMiddleware",

    "corsheaders.middleware.CorsMiddleware",

    "whitenoise.middleware.WhiteNoiseMiddleware",

    "django.contrib.sessions.middleware.SessionMiddleware",

    "django.middleware.common.CommonMiddleware",

    "django.middleware.csrf.CsrfViewMiddleware",

    "django.contrib.auth.middleware.AuthenticationMiddleware",

    "django.contrib.messages.middleware.MessageMiddleware",

    "django.middleware.clickjacking.XFrameOptionsMiddleware",

]


# ==========================================
# ROOT URL CONFIGURATION
# ==========================================

ROOT_URLCONF = "config.urls"


# ==========================================
# TEMPLATE CONFIGURATION
# ==========================================

TEMPLATES = [

    {

        "BACKEND": (

            "django.template.backends.django.DjangoTemplates"

        ),

        "DIRS": [],

        "APP_DIRS": True,

        "OPTIONS": {

            "context_processors": [

                "django.template.context_processors.request",

                "django.contrib.auth.context_processors.auth",

                "django.contrib.messages.context_processors.messages",

            ],

        },

    },

]


# ==========================================
# WSGI CONFIGURATION
# ==========================================

WSGI_APPLICATION = "config.wsgi.application"


# ==========================================
# SUPABASE POSTGRESQL DATABASE
# ==========================================

DATABASES = {

    "default": dj_database_url.parse(

        os.environ["DATABASE_URL"],

        conn_max_age=60,

        conn_health_checks=True,

        ssl_require=True,

    )

}


# ==========================================
# CUSTOM USER MODEL
# ==========================================

AUTH_USER_MODEL = "accounts.User"


# ==========================================
# PASSWORD VALIDATORS
# ==========================================

AUTH_PASSWORD_VALIDATORS = [

    {

        "NAME": (

            "django.contrib.auth.password_validation."

            "UserAttributeSimilarityValidator"

        ),

    },

    {

        "NAME": (

            "django.contrib.auth.password_validation."

            "MinimumLengthValidator"

        ),

        "OPTIONS": {

            "min_length": 8,

        },

    },

    {

        "NAME": (

            "django.contrib.auth.password_validation."

            "CommonPasswordValidator"

        ),

    },

    {

        "NAME": (

            "django.contrib.auth.password_validation."

            "NumericPasswordValidator"

        ),

    },

]


# ==========================================
# DJANGO REST FRAMEWORK
# ==========================================

REST_FRAMEWORK = {

    "DEFAULT_AUTHENTICATION_CLASSES": (

        "rest_framework_simplejwt.authentication.JWTAuthentication",

    ),

    "DEFAULT_PERMISSION_CLASSES": (

        "rest_framework.permissions.IsAuthenticated",

    ),

    # Pagination

    "DEFAULT_PAGINATION_CLASS": (

        "rest_framework.pagination.PageNumberPagination"

    ),

    "PAGE_SIZE": 20,

    # Rate Limiting

    "DEFAULT_THROTTLE_CLASSES": (

        "rest_framework.throttling.AnonRateThrottle",

        "rest_framework.throttling.UserRateThrottle",

    ),

    "DEFAULT_THROTTLE_RATES": {

        "anon": "30/minute",

        "user": "120/minute",

        "login": "5/minute",

    },

}


# ==========================================
# JWT CONFIGURATION
# ==========================================

SIMPLE_JWT = {

    "ACCESS_TOKEN_LIFETIME": timedelta(

        minutes=int(

            os.getenv(

                "JWT_ACCESS_TOKEN_LIFETIME",

                "60"

            )

        )

    ),

    "REFRESH_TOKEN_LIFETIME": timedelta(

        days=int(

            os.getenv(

                "JWT_REFRESH_TOKEN_LIFETIME",

                "7"

            )

        )

    ),

    "ROTATE_REFRESH_TOKENS": True,

    "BLACKLIST_AFTER_ROTATION": True,

    "UPDATE_LAST_LOGIN": False,

    "ALGORITHM": "HS256",

    "SIGNING_KEY": SECRET_KEY,

    "AUTH_HEADER_TYPES": ("Bearer",),

    "USER_ID_FIELD": "id",

    "USER_ID_CLAIM": "user_id",

}


# ==========================================
# FRONTEND URL
# ==========================================

FRONTEND_URL = os.getenv(

    "FRONTEND_URL",

    "http://localhost:5173"

).rstrip("/")


# ==========================================
# CORS CONFIGURATION
# ==========================================

CORS_ALLOWED_ORIGINS = env_list(

    "CORS_ALLOWED_ORIGINS",

    FRONTEND_URL

)

CORS_ALLOW_ALL_ORIGINS = False

CORS_ALLOW_CREDENTIALS = False


# ==========================================
# CSRF CONFIGURATION
# ==========================================

CSRF_TRUSTED_ORIGINS = env_list(

    "CSRF_TRUSTED_ORIGINS",

    FRONTEND_URL

)

if RENDER_EXTERNAL_HOSTNAME:

    render_origin = f"https://{RENDER_EXTERNAL_HOSTNAME}"

    if render_origin not in CSRF_TRUSTED_ORIGINS:

        CSRF_TRUSTED_ORIGINS.append(

            render_origin

        )


# ==========================================
# CLOUDINARY CONFIGURATION
# ==========================================

CLOUDINARY_STORAGE = {

    "CLOUD_NAME": os.environ[

        "CLOUDINARY_CLOUD_NAME"

    ],

    "API_KEY": os.environ[

        "CLOUDINARY_API_KEY"

    ],

    "API_SECRET": os.environ[

        "CLOUDINARY_API_SECRET"

    ],

    "SECURE": True,

}


# ==========================================
# STATIC FILES
# ==========================================

STATIC_URL = "/static/"

STATIC_ROOT = BASE_DIR / "staticfiles"


# ==========================================
# MEDIA FILES
# ==========================================

MEDIA_URL = "/media/"

MEDIA_ROOT = BASE_DIR / "media"


# ==========================================
# STORAGE CONFIGURATION
# ==========================================

STORAGES = {

    "default": {

        "BACKEND": (

            "cloudinary_storage.storage.MediaCloudinaryStorage"

        ),

    },

    "staticfiles": {

        "BACKEND": (

            "whitenoise.storage.CompressedManifestStaticFilesStorage"

        ),

    },

}


# ==========================================
# INTERNATIONALIZATION
# ==========================================

LANGUAGE_CODE = "en-us"

TIME_ZONE = os.getenv(

    "TIME_ZONE",

    "Asia/Kolkata"

)

USE_I18N = True

USE_TZ = True


# ==========================================
# PRIMARY KEY
# ==========================================

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"


# ==========================================
# PRODUCTION SECURITY
# ==========================================

SECURE_CONTENT_TYPE_NOSNIFF = True

X_FRAME_OPTIONS = "DENY"

SESSION_COOKIE_HTTPONLY = True

SESSION_COOKIE_SAMESITE = "Lax"

CSRF_COOKIE_SAMESITE = "Lax"


if not DEBUG:

    SECURE_PROXY_SSL_HEADER = (

        "HTTP_X_FORWARDED_PROTO",

        "https"

    )

    SECURE_SSL_REDIRECT = True

    SESSION_COOKIE_SECURE = True

    CSRF_COOKIE_SECURE = True

    SECURE_HSTS_SECONDS = int(

        os.getenv(

            "SECURE_HSTS_SECONDS",

            "3600"

        )

    )

    SECURE_HSTS_INCLUDE_SUBDOMAINS = False

    SECURE_HSTS_PRELOAD = False


# ==========================================
# LOGGING CONFIGURATION
# ==========================================

LOGGING = {

    "version": 1,

    "disable_existing_loggers": False,

    "formatters": {

        "standard": {

            "format": (

                "{asctime} "

                "{levelname} "

                "{name} "

                "{message}"

            ),

            "style": "{",

        },

    },

    "handlers": {

        "console": {

            "class": "logging.StreamHandler",

            "formatter": "standard",

        },

    },

    "root": {

        "handlers": ["console"],

        "level": "INFO",

    },

    "loggers": {

        "django": {

            "handlers": ["console"],

            "level": "INFO",

            "propagate": False,

        },

    },

}


# ==========================================
# GOOGLE SHEETS CONFIGURATION
# ==========================================

GOOGLE_SERVICE_ACCOUNT_FILE = os.getenv(

    "GOOGLE_SERVICE_ACCOUNT_FILE",

    ""

).strip()


GOOGLE_SHEETS_SYNC_ON_SAVE = os.getenv(

    "GOOGLE_SHEETS_SYNC_ON_SAVE",

    "False"

).lower() == "true"


GOOGLE_SHEETS_TIMEOUT = max(

    1,

    int(

        os.getenv(

            "GOOGLE_SHEETS_TIMEOUT",

            "5"

        )

    )

)