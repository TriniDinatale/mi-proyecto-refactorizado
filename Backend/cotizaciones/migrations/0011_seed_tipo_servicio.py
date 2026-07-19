from django.db import migrations


def seed_tiposervicio(apps, schema_editor):
    TipoDeServicio = apps.get_model("cotizaciones", "TipoDeServicio")
    for nombre in ("Pulverización", "Siembra"):
        TipoDeServicio.objects.get_or_create(nombre=nombre)


class Migration(migrations.Migration):


    dependencies = [
        ("cotizaciones", "0010_alter_presupuesto_comentario_opcional"),
    ]

    operations = [
        migrations.RunPython(seed_tiposervicio, migrations.RunPython.noop),
    ]