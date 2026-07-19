from .settings_base import *
import os


def env_list(name: str, default=None):
    raw = os.getenv(name)
    if raw is None:
        return default or []
    return [item.strip() for item in raw.split(',') if item.strip()]


DEBUG = False

ALLOWED_HOSTS = env_list(
    'ALLOWED_HOSTS',
    ['api.mj.com.ar', 'cotizair.mj.com.ar', 'localhost', '127.0.0.1'],
)
CSRF_TRUSTED_ORIGINS = env_list(
    'CSRF_TRUSTED_ORIGINS',
    ['https://api.mj.com.ar', 'https://cotizair.mj.com.ar'],
)
CORS_ALLOWED_ORIGINS = env_list(
    'CORS_ALLOWED_ORIGINS',
    ['https://cotizair.mj.com.ar'],
)

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.mysql',
        'NAME': os.getenv('MYSQLDATABASE', os.getenv('DB_NAME', 'cotizair')),
        'USER': os.getenv('MYSQLUSER', os.getenv('DB_USER', 'root')),
        'PASSWORD': os.getenv('MYSQLPASSWORD', os.getenv('DB_PASSWORD', '')),
        'HOST': os.getenv('MYSQLHOST', os.getenv('DB_HOST', '127.0.0.1')),
        'PORT': os.getenv('MYSQLPORT', os.getenv('DB_PORT', '3306')),
        'OPTIONS': {
            'charset': 'utf8mb4',
        },
    }
}

STATIC_ROOT = BASE_DIR / 'staticfiles'
STORAGES = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage'},
}
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
