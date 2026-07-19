import os

ENV = os.getenv('COTIZAIR_ENV', 'local').lower()

if ENV in ('prod', 'production', 'railway'):
    from .settings_prod import *  # noqa
else:
    from .settings_local import *  # noqa
