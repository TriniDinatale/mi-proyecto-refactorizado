from .settings_base import *

DEBUG = True
ALLOWED_HOSTS = []

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': BASE_DIR / 'db.sqlite3',
    }
}

API_BASE_URL = 'http://127.0.0.1:8000'
API_ROOT_URL = f'{API_BASE_URL}/api'
