from django.db import migrations
from django.contrib.auth.hashers import make_password

ADMIN_EMAIL = "admin@cotizair.com"
ADMIN_PASS  = "Admin1234!"     

def crear_admin(apps, schema_editor):
    Usuario = apps.get_model("usuarios", "Usuario")

    # Evita duplicados si se vuelve a ejecutar la migración.
    if not Usuario.objects.filter(email=ADMIN_EMAIL).exists():
        Usuario.objects.create(
            nombre="Admin",
            apellido="CotizAir",
            email=ADMIN_EMAIL,
            password_hash=make_password(ADMIN_PASS),
            is_admin=True,
            is_active=True,
        )

def borrar_admin(apps, schema_editor):
    Usuario = apps.get_model("usuarios", "Usuario")
    Usuario.objects.filter(email=ADMIN_EMAIL).delete()

class Migration(migrations.Migration):

    dependencies = [
        ("usuarios", "0004_usuario_is_active_usuario_is_admin"),
    ]

    operations = [
        migrations.RunPython(crear_admin, borrar_admin),
    ]


