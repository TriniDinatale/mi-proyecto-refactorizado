from decimal import Decimal, ROUND_HALF_UP

from django.conf import settings  # Para AUTH_USER_MODEL
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models.signals import post_migrate, post_save
from django.dispatch import receiver
from django.contrib.auth import get_user_model

from aeronaves.models import Aeronaves

# ==============================
# Utilidades de redondeo/decimal
# ==============================

TWO = Decimal("0.01")


def q(value: Decimal | None) -> Decimal:
    """
    Redondea a 2 decimales con HALF_UP y None da 0.00.
    Para normalizar cálculos monetarios por hora.
    """
    return (value or Decimal("0")).quantize(TWO, rounding=ROUND_HALF_UP)


# ==============================
# Catálogos PROPIOS (gestión completa desde esta app)
# ==============================

class Combustible(models.Model):
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="combustibles",
        null=True,
        blank=True,
    )
    # OJO: ahora NO es unique=True; la unicidad es (created_by, nombre)
    nombre = models.CharField(max_length=120)
    tipo = models.CharField(max_length=50)
    precio = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(0)],
    )
    vigente_desde = models.DateField(null=True, blank=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Combustible"
        verbose_name_plural = "Combustibles"
        ordering = ["nombre"]
        unique_together = ("created_by", "nombre")

    def __str__(self) -> str:
        return f"{self.nombre} ({self.tipo}) - {self.precio}"


class Aceite(models.Model):
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="aceites",
        null=True,
        blank=True,
    )
    # Igual que Combustible: unicidad por (created_by, nombre)
    nombre = models.CharField(max_length=120)
    tipo = models.CharField(max_length=50)
    precio = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(0)],
    )
    vigente_desde = models.DateField(null=True, blank=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Aceite"
        verbose_name_plural = "Aceites"
        ordering = ["nombre"]
        unique_together = ("created_by", "nombre")

    def __str__(self) -> str:
        return f"{self.nombre} ({self.tipo}) - {self.precio}"


# ------------------------------
# Núcleo de costos
# ------------------------------

class CostoOperativo(models.Model):
    """
    Representa el Costo Operativo POR HORA para una Aeronave.

    IMPORTANTE:
    El total representa el COH propio de la aeronave.
    NO incluye mano de obra ni pilotaje para evitar duplicaciones
    al momento de calcular la Tarifa Sugerida / Importe Mínimo Sugerido.

    Apoyo en tierra y pilotaje deben aplicarse en el cálculo de la cotización:
        Importe mínimo =
        (COH × tiempo_total)
        + (apoyo_tierra_hora × tiempo_total)
        + (pilotaje_hectarea × hectareas)

    Usamos `is_activo` para indicar cuál es el costo vigente por aeronave.
    Debe haber solo uno activo por aeronave.
    """

    aeronave = models.ForeignKey(
        Aeronaves,
        on_delete=models.CASCADE,
        related_name="costos_operativos",
    )

    combustible_item = models.ForeignKey(
        Combustible,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="costos_operativos",
    )
    aceite_item = models.ForeignKey(
        Aceite,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="costos_operativos",
    )

    # Calculados automáticamente (montos finales por hora)
    combustible = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        editable=False,
    )
    aceite = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        editable=False,
    )

    # mano_de_obra queda por compatibilidad con datos existentes,
    # pero NO se suma al COH total para evitar duplicaciones.
    # La mano de obra/apoyo debe aplicarse al calcular la tarifa/cotización.
    mano_de_obra = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        validators=[MinValueValidator(0)],
        default=0,
    )

    repuestos = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        validators=[MinValueValidator(0)],
        default=0,
    )

    # Calculados automáticamente desde Aeronaves (si hay datos válidos)
    reservas_revision_motor = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        editable=False,
    )
    reservas_revision_helice = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        editable=False,
    )
    amortizacion = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        editable=False,
    )

    # Requieren parámetros externos (quedan a ingresar)
    intereses_sobre_capital = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        validators=[MinValueValidator(0)],
        default=0,
    )
    seguro_anual = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        validators=[MinValueValidator(0)],
        default=0,
    )

    # Se mantiene por compatibilidad con datos existentes,
    # pero NO se suma al COH total.
    # Si se usa, debe aplicarse luego en la cotización como costo por hectárea.
    costo_pilotaje = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        validators=[MinValueValidator(0)],
        default=0,
    )

    # Resultado final: COSTO OPERATIVO POR HORA puro de la aeronave
    total = models.DecimalField(max_digits=16, decimal_places=2, editable=False)

    # Vigencia
    is_activo = models.BooleanField(
        default=True,
        help_text="Marca este costo como el vigente para la aeronave.",
    )

    # Trazabilidad
    creado_en = models.DateTimeField(auto_now_add=True, db_index=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Costo operativo"
        verbose_name_plural = "Costos operativos"
        ordering = ["-creado_en"]
        indexes = [
            models.Index(fields=["aeronave", "is_activo"]),
        ]

    def __str__(self):
        return f"Costo Operativo #{self.pk} - {self.aeronave} - ${self.total}"

    @property
    def costo_por_hora(self) -> Decimal:
        return self.total

    # --- Cálculos auxiliares ---

    def _calcular_costo_combustible(self) -> Decimal:
        """
        Consumo de combustible (L/h) × precio del combustible seleccionado.
        Si no hay combustible_item, devuelve 0.
        """
        if not self.aeronave or not self.combustible_item:
            return Decimal("0")
        consumo = Decimal(self.aeronave.consumo_de_combustible or 0)
        precio = Decimal(self.combustible_item.precio or 0)
        return q(consumo * precio)

    def _calcular_costo_aceite(self) -> Decimal:
        """
        Consumo de aceite (L/h) × precio del aceite seleccionado.
        Si no hay aceite_item, devuelve 0.
        """
        if not self.aeronave or not self.aceite_item:
            return Decimal("0")
        consumo = Decimal(self.aeronave.consumo_de_aceite_y_recambio or 0)
        precio = Decimal(self.aceite_item.precio or 0)
        return q(consumo * precio)

    def _calcular_reserva_motor(self) -> Decimal:
        """costo_revision_del_motor ÷ tiempo_revision_del_motor, si ambos > 0."""
        a = self.aeronave
        try:
            c = Decimal(a.costo_revision_del_motor or 0)
            t = Decimal(a.tiempo_revision_del_motor or 0)
            if t > 0:
                return q(c / t)
        except Exception:
            pass
        return Decimal("0")

    def _calcular_reserva_helice(self) -> Decimal:
        """costo_revision_helice ÷ tiempo_revision_helice, si ambos > 0."""
        a = self.aeronave
        try:
            c = Decimal(a.costo_revision_helice or 0)
            t = Decimal(a.tiempo_revision_helice or 0)
            if t > 0:
                return q(c / t)
        except Exception:
            pass
        return Decimal("0")

    def _calcular_amortizacion(self) -> Decimal:
        """
        (valor_aeronave × 0.5) ÷ 10 ÷ horas_voladas_anuales.
        Supone que la aeronave se amortiza un 50% en 10 años, prorrateado por hora.
        """
        a = self.aeronave
        try:
            valor = Decimal(a.valor_aeronave or 0)
            horas = Decimal(a.horas_voladas_anuales or 0)
            if horas > 0:
                return q((valor * Decimal("0.5")) / Decimal("10") / horas)
        except Exception:
            pass
        return Decimal("0")

    def calcular_total(self) -> Decimal:
        """
        Suma únicamente los rubros propios de la aeronave para obtener el COH.

        No se incluyen:
        - mano_de_obra
        - costo_pilotaje

        Motivo:
        esos conceptos se aplican luego al calcular la Tarifa Sugerida /
        Importe Mínimo Sugerido. Si se sumaran acá, podrían duplicarse.
        """
        campos = [
            self.combustible,
            self.aceite,
            self.repuestos,
            self.reservas_revision_motor,
            self.reservas_revision_helice,
            self.amortizacion,
            self.intereses_sobre_capital,
            self.seguro_anual,
        ]
        return q(sum((Decimal(c or 0) for c in campos)))

    def save(self, *args, **kwargs):
        """
        Recalcula automáticamente los campos derivados antes de guardar.
        Si este costo queda activo, desactiva otros costos activos de la misma aeronave.
        """
        self.combustible = self._calcular_costo_combustible()
        self.aceite = self._calcular_costo_aceite()
        self.reservas_revision_motor = self._calcular_reserva_motor()
        self.reservas_revision_helice = self._calcular_reserva_helice()
        self.amortizacion = self._calcular_amortizacion()
        self.total = self.calcular_total()

        super().save(*args, **kwargs)

        # Asegurar unicidad lógica de 'activo' por aeronave
        if self.is_activo and self.aeronave_id:
            CostoOperativo.objects.filter(
                aeronave_id=self.aeronave_id,
                is_activo=True,
            ).exclude(pk=self.pk).update(is_activo=False)

    # --------------------------
    # Utilidades de consulta
    # --------------------------
    @classmethod
    def actual_para(cls, aeronave: Aeronaves | int | None) -> "CostoOperativo | None":
        """
        Devuelve el Costo Operativo vigente para la aeronave.
        - Primero busca is_activo=True.
        - Si no hay activo, devuelve el más reciente.
        - Si no hay ninguno, devuelve None.
        """
        if not aeronave:
            return None
        aeronave_id = aeronave.pk if isinstance(aeronave, Aeronaves) else aeronave
        activo = (
            cls.objects.filter(aeronave_id=aeronave_id, is_activo=True)
            .order_by("-actualizado_en", "-creado_en")
            .first()
        )
        if activo:
            return activo
        return (
            cls.objects.filter(aeronave_id=aeronave_id)
            .order_by("-creado_en")
            .first()
        )


# ------------------------------
# Mano de obra y otros parámetros
# ------------------------------

class ManoDeObra(models.Model):
    """
    Catálogo simple de mano de obra.
    - `nombre` ÚNICO y NO nulo, por ejemplo: 'Pilotaje', 'Apoyo'.
    - `importe` representa el monto unitario asociado al concepto.

    Según la lógica actual:
    - Apoyo: debería interpretarse como costo por hora.
    - Pilotaje: debería interpretarse como costo por hectárea.

    Estos valores no forman parte del COH puro de la aeronave.
    Se aplican luego en el cálculo de la cotización.
    """

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="mano_de_obra",
        null=True,
        blank=True,
    )
    nombre = models.CharField(max_length=100)
    importe = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        validators=[MinValueValidator(0)],
        default=Decimal("1.00"),
    )

    class Meta:
        verbose_name = "Mano de obra"
        verbose_name_plural = "Mano de obra"
        ordering = ["nombre"]
        unique_together = ("created_by", "nombre")

    def __str__(self):
        return f"{self.nombre}: {self.importe}"


class OtrosParametros(models.Model):
    """
    Parámetros porcentuales varios.
    - `nombre` ÚNICO y NO nulo, por ejemplo: 'InteresSobreElCapital', 'SeguroAnual'.
    - `porcentaje` guardado como número: 5.00 = 5%.
    """

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="otros_parametros",
        null=True,
        blank=True,
    )
    nombre = models.CharField(max_length=100)
    porcentaje = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        validators=[MinValueValidator(0)],
        default=Decimal("5.00"),
    )

    class Meta:
        verbose_name = "Otros parámetros"
        verbose_name_plural = "Otros parámetros"
        ordering = ["nombre"]
        unique_together = ("created_by", "nombre")

    def __str__(self):
        return f"{self.nombre}: {self.porcentaje}%"


# ------------------------------
# Seed de datos iniciales (post_migrate)
# ------------------------------

@receiver(post_migrate)
def seed_costos_operativos_data(sender, **kwargs):
    """
    Crea registros base con created_by=None, para no chocar con usuarios.
    Cada usuario luego tendrá sus propios registros al usar la API.
    Se ejecuta sólo cuando se migran las apps de costos_operativos.
    """

    # Label de la app desde app_config (kwargs)
    # y desde sender, para hacerlo más robusto.
    app_config = kwargs.get("app_config", None)
    label = getattr(app_config, "label", None) if app_config else getattr(sender, "label", None)

    if label != "costos_operativos":
        return

    from django.db import transaction

    with transaction.atomic():
        # Mano de obra base global.
        # Valores iniciales mínimos de ejemplo.
        # Luego cada usuario puede editarlos.
        ManoDeObra.objects.get_or_create(
            nombre="Pilotaje",
            created_by=None,
            defaults={"importe": Decimal("1.00")},
        )
        ManoDeObra.objects.get_or_create(
            nombre="Apoyo",
            created_by=None,
            defaults={"importe": Decimal("1.00")},
        )

        # Otros parámetros base globales
        OtrosParametros.objects.get_or_create(
            nombre="InteresSobreElCapital",
            created_by=None,
            defaults={"porcentaje": Decimal("5.00")},
        )
        OtrosParametros.objects.get_or_create(
            nombre="SeguroAnual",
            created_by=None,
            defaults={"porcentaje": Decimal("5.00")},
        )

        # Catálogos de ejemplo base globales
        Combustible.objects.get_or_create(
            nombre="Avgas 100LL",
            created_by=None,
            defaults={"tipo": "AVGAS", "precio": Decimal("1.00")},
        )
        Aceite.objects.get_or_create(
            nombre="Aceite 15W-50",
            created_by=None,
            defaults={"tipo": "SINTETICO", "precio": Decimal("1.00")},
        )


# ------------------------------
# Seed para cada usuario nuevo
# ------------------------------

User = get_user_model()


@receiver(post_save, sender=User)
def seed_costos_para_nuevo_usuario(sender, instance, created, **kwargs):
    """
    Cuando se crea un nuevo usuario, clona los registros base created_by=None
    de Combustible, Aceite, ManoDeObra y OtrosParametros para ese usuario.
    """
    if not created:
        return

    from django.db import transaction

    with transaction.atomic():
        # Combustibles base globales
        for base in Combustible.objects.filter(created_by__isnull=True):
            Combustible.objects.get_or_create(
                created_by=instance,
                nombre=base.nombre,
                defaults={
                    "tipo": base.tipo,
                    "precio": base.precio,
                    "vigente_desde": base.vigente_desde,
                },
            )

        # Aceites base globales
        for base in Aceite.objects.filter(created_by__isnull=True):
            Aceite.objects.get_or_create(
                created_by=instance,
                nombre=base.nombre,
                defaults={
                    "tipo": base.tipo,
                    "precio": base.precio,
                    "vigente_desde": base.vigente_desde,
                },
            )

        # Mano de obra base
        for base in ManoDeObra.objects.filter(created_by__isnull=True):
            ManoDeObra.objects.get_or_create(
                created_by=instance,
                nombre=base.nombre,
                defaults={"importe": base.importe},
            )

        # Otros parámetros base
        for base in OtrosParametros.objects.filter(created_by__isnull=True):
            OtrosParametros.objects.get_or_create(
                created_by=instance,
                nombre=base.nombre,
                defaults={"porcentaje": base.porcentaje},
            )