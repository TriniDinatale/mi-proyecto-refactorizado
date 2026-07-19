from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import CostoOperativo, PrecioCombustible, PrecioAceite
from aeronaves.models import Aeronaves

def _recalcular_costos_operativos(qs):
    for co in qs:
        co.save(update_fields=["combustible","aceite","reservas_revision_motor",
                               "reservas_revision_helice","amortizacion","total","actualizado_en"])

@receiver(post_save, sender=Aeronaves)
def on_aeronave_change(sender, instance, **kwargs):
    _recalcular_costos_operativos(CostoOperativo.objects.filter(aeronave=instance))

@receiver(post_save, sender=PrecioCombustible)
def on_precio_combustible_change(sender, instance, **kwargs):
    _recalcular_costos_operativos(
        CostoOperativo.objects.filter(aeronave__tipo_de_combustible=instance.tipo)
    )

@receiver(post_save, sender=PrecioAceite)
def on_precio_aceite_change(sender, instance, **kwargs):
    _recalcular_costos_operativos(
        CostoOperativo.objects.filter(aeronave__tipo_de_aceite=instance.tipo)
    )

