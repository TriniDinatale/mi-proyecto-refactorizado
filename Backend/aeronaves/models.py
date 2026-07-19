from decimal import Decimal
import secrets

from django.db import models, transaction
from django.db.models.signals import post_migrate, post_save
from django.dispatch import receiver

from usuarios.models import Usuario  


class Aeronaves(models.Model):
    # Dueño: filtro para que cada uno vea solo lo suyo
    created_by = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        related_name='aeronaves',
        null=True,
        blank=True,
    )

    nombre = models.CharField(max_length=100)

    # Consumos (valores por hora / ciclo que usará CostoOperativo)
    consumo_de_combustible = models.DecimalField(
        max_digits=8, decimal_places=2, help_text="Litros por hora"
    )
    consumo_de_aceite_y_recambio = models.DecimalField(
        max_digits=8, decimal_places=2, help_text="Litros por hora o ciclo"
    )

    # Referencias a los catálogos de costos_operativos
    # Se usan referencias por string para evitar import circular.
    tipo_de_combustible = models.ForeignKey(
        'costos_operativos.Combustible',
        null=True, blank=True,
        on_delete=models.SET_NULL,
        related_name='aeronaves'
    )
    tipo_de_aceite = models.ForeignKey(
        'costos_operativos.Aceite',
        null=True, blank=True,
        on_delete=models.SET_NULL,
        related_name='aeronaves'
    )

    # Mantenimientos / parámetros de cálculo
    revision_100horas_y_repuestos = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        help_text="Costo de revisión 100 horas y repuestos",
    )
    tiempo_revision_del_motor = models.DecimalField(
        max_digits=6, decimal_places=2, help_text="Horas"
    )
    costo_revision_del_motor = models.DecimalField(max_digits=10, decimal_places=2)
    tiempo_revision_helice = models.DecimalField(
        max_digits=6, decimal_places=2, help_text="Horas"
    )
    costo_revision_helice = models.DecimalField(max_digits=10, decimal_places=2)

    horas_voladas_anuales = models.DecimalField(max_digits=8, decimal_places=2)
    valor_aeronave = models.DecimalField(max_digits=12, decimal_places=2)

    # Parámetros operativos de vuelo
    volumen_tolva = models.DecimalField(
        max_digits=8, decimal_places=2, help_text="Litros o kg"
    )
    franja_de_cobertura = models.DecimalField(
        max_digits=6, decimal_places=2, help_text="Metros"
    )
    velocidad_de_trabajo = models.DecimalField(
        max_digits=6, decimal_places=2, help_text="Km/h"
    )

    # Token propio por aeronave
    token = models.CharField(max_length=40, unique=True, editable=False)

    creado = models.DateTimeField(auto_now_add=True)
    actualizado = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["id"]
        indexes = [
            models.Index(fields=["created_by", "nombre"]),  # consultas más rápidas por dueño
        ]

    # === Normalizar combustible/aceite al usuario ===
    def _normalizar_costos_a_usuario(self):
        """
        Si la aeronave tiene created_by y combustible/aceite apuntando a registros
        globales u de otro usuario, intenta reasignar a los registros equivalentes
        (mismo nombre) pertenecientes a created_by.
        """
        if not self.created_by_id:
            # Aeronaves base (created_by=None) siguen usando catálogos globales
            return

        from costos_operativos.models import Combustible, Aceite

        # Combustible
        if self.tipo_de_combustible_id and self.tipo_de_combustible:
            c = self.tipo_de_combustible
            if c.created_by_id != self.created_by_id:
                match = Combustible.objects.filter(
                    created_by=self.created_by,
                    nombre=c.nombre,
                ).first()
                if match:
                    self.tipo_de_combustible = match

        # Aceite
        if self.tipo_de_aceite_id and self.tipo_de_aceite:
            a = self.tipo_de_aceite
            if a.created_by_id != self.created_by_id:
                match = Aceite.objects.filter(
                    created_by=self.created_by,
                    nombre=a.nombre,
                ).first()
                if match:
                    self.tipo_de_aceite = match

    def save(self, *args, **kwargs):
        # Antes de guardar, normalizamos los FKs de combustible/aceite al usuario
        self._normalizar_costos_a_usuario()

        if not self.token:
            self.token = secrets.token_hex(20)  # 40 chars
        super().save(*args, **kwargs)

    def __str__(self):
        # Muestra el nombre y, si existe, el combustible asociado
        if self.tipo_de_combustible:
            return f"{self.nombre}"
        return self.nombre

    # --------- Helpers para acceder a rendimientos por nombre ---------
    def get_rendimiento(self, nombre: str):
        """
        Devuelve el objeto RendimientoPorHora con ese nombre (o None si no existe).
        Ejemplos de 'nombre': 'HectareasPorHora', 'KilosPorHora'
        """
        return self.rendimientos.filter(nombre=nombre).first()

    @property
    def hectareas_por_hora(self):
        r = self.get_rendimiento("HectareasPorHora")
        return r.valor if r else None

    @property
    def kilos_por_hora(self):
        r = self.get_rendimiento("KilosPorHora")
        return r.valor if r else None


class RendimientoPorHora(models.Model):
    """
    Tabla de hectáreas/kilos por hora (u otros rendimientos similares).
    - ID (PK) lo maneja Django.
    - ID_Aeronave (FK): relación a Aeronaves.
    - Nombre: etiqueta del rendimiento (p.ej.: 'HectareasPorHora', 'KilosPorHora').
    - Valor: número del rendimiento (Decimal).
    """
    aeronave = models.ForeignKey(
        Aeronaves,
        on_delete=models.CASCADE,
        related_name="rendimientos"  # Aeronaves.rendimientos -> queryset de rendimientos
    )
    nombre = models.CharField(max_length=50)
    valor = models.DecimalField(max_digits=10, decimal_places=2)

    class Meta:
        verbose_name = "Rendimiento por hora"
        verbose_name_plural = "Rendimientos por hora"
        ordering = ["aeronave__nombre", "nombre"]
        unique_together = (("aeronave", "nombre"),)  # evita nombres duplicados por aeronave

    def __str__(self):
        return f"{self.aeronave.nombre} - {self.nombre}: {self.valor}"


# ------------------------------
# Seed de Aeronaves base (post_migrate)
# ------------------------------

@receiver(post_migrate)
def seed_aeronaves_base(sender, **kwargs):
    """
    Crea/actualiza una aeronave base AT-502B con created_by=None, enlazada a:
    - Combustible global 'Avgas 100LL'
    - Aceite global 'Aceite 15W-50'
    Luego se clonará por usuario nuevo.
    """
    app_config = kwargs.get("app_config", None)
    label = getattr(app_config, "label", None) if app_config else getattr(sender, "label", None)

    if label != "aeronaves":
        return

    from costos_operativos.models import Combustible, Aceite

    with transaction.atomic():
        # Preferimos los que tengan created_by NULL, si no, cualquiera con ese nombre
        combustible_global = (
            Combustible.objects.filter(nombre="Avgas 100LL", created_by__isnull=True).first()
            or Combustible.objects.filter(nombre="Avgas 100LL").first()
        )
        aceite_global = (
            Aceite.objects.filter(nombre="Aceite 15W-50", created_by__isnull=True).first()
            or Aceite.objects.filter(nombre="Aceite 15W-50").first()
        )

        Aeronaves.objects.update_or_create(
            created_by=None,
            nombre="AT-502B",
            defaults={
                "consumo_de_combustible": Decimal("320"),
                "consumo_de_aceite_y_recambio": Decimal("0.03"),
                "tipo_de_combustible": combustible_global,
                "tipo_de_aceite": aceite_global,
                "revision_100horas_y_repuestos": Decimal("1387.76"),
                "tiempo_revision_del_motor": Decimal("4000"),
                "costo_revision_del_motor": Decimal("250000.00"),
                "tiempo_revision_helice": Decimal("1500"),
                "costo_revision_helice": Decimal("4693.88"),
                "horas_voladas_anuales": Decimal("500"),
                "valor_aeronave": Decimal("1311660.00"),
                "volumen_tolva": Decimal("700"),
                "franja_de_cobertura": Decimal("18"),
                "velocidad_de_trabajo": Decimal("180"),
            },
        )


# ------------------------------
# Seed de Aeronaves para usuario nuevo
# ------------------------------

@receiver(post_save, sender=Usuario)
def seed_aeronaves_para_nuevo_usuario(sender, instance, created, **kwargs):
    """
    Cuando se crea un nuevo usuario, clona las aeronaves base (created_by=None)
    para ese usuario, asegurando que queden enlazadas a combustibles/aceites
    que pertenezcan al usuario (created_by=instance).
    """
    if not created:
        return

    from costos_operativos.models import Combustible, Aceite

    with transaction.atomic():
        # Combustible/Aceite globales por defecto (si la aeronave base no tiene FKs cargados)
        combustible_global_default = Combustible.objects.filter(
            created_by__isnull=True
        ).first()
        aceite_global_default = Aceite.objects.filter(
            created_by__isnull=True
        ).first()

        for base in Aeronaves.objects.filter(created_by__isnull=True):
            # -------- Combustible del usuario --------
            combustible_user = None
            global_c = base.tipo_de_combustible or combustible_global_default

            if global_c:
                combustible_user, _ = Combustible.objects.get_or_create(
                    created_by=instance,
                    nombre=global_c.nombre,
                    defaults={
                        "tipo": global_c.tipo,
                        "precio": global_c.precio,
                        "vigente_desde": global_c.vigente_desde,
                    },
                )

            # -------- Aceite del usuario --------
            aceite_user = None
            global_a = base.tipo_de_aceite or aceite_global_default

            if global_a:
                aceite_user, _ = Aceite.objects.get_or_create(
                    created_by=instance,
                    nombre=global_a.nombre,
                    defaults={
                        "tipo": global_a.tipo,
                        "precio": global_a.precio,
                        "vigente_desde": global_a.vigente_desde,
                    },
                )

            Aeronaves.objects.get_or_create(
                created_by=instance,
                nombre=base.nombre,
                defaults={
                    "consumo_de_combustible": base.consumo_de_combustible,
                    "consumo_de_aceite_y_recambio": base.consumo_de_aceite_y_recambio,
                    "tipo_de_combustible": combustible_user,
                    "tipo_de_aceite": aceite_user,
                    "revision_100horas_y_repuestos": base.revision_100horas_y_repuestos,
                    "tiempo_revision_del_motor": base.tiempo_revision_del_motor,
                    "costo_revision_del_motor": base.costo_revision_del_motor,
                    "tiempo_revision_helice": base.tiempo_revision_helice,
                    "costo_revision_helice": base.costo_revision_helice,
                    "horas_voladas_anuales": base.horas_voladas_anuales,
                    "valor_aeronave": base.valor_aeronave,
                    "volumen_tolva": base.volumen_tolva,
                    "franja_de_cobertura": base.franja_de_cobertura,
                    "velocidad_de_trabajo": base.velocidad_de_trabajo,
                },
            )
