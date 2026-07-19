import math
from decimal import Decimal

from django.db import models, transaction
from django.core.validators import MinValueValidator, MaxValueValidator
from django.conf import settings  # Para AUTH_USER_MODEL
from django.db.models.signals import post_migrate, post_save
from django.dispatch import receiver
from django.contrib.auth import get_user_model

from aeronaves.models import Aeronaves
from costos_operativos.models import CostoOperativo


class TipoDeProducto(models.Model):
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="tipo_productos",
        null=True,
        blank=True,
    )
    nombre = models.CharField(max_length=100)
    peso_hectolitrico = models.DecimalField(
        max_digits=4,
        decimal_places=3,
        validators=[MinValueValidator(0), MaxValueValidator(1)],
    )

    class Meta:
        verbose_name = "Tipo de producto"
        verbose_name_plural = "Tipos de producto"
        ordering = ["nombre"]
        unique_together = ("created_by", "nombre")

    def __str__(self):
        return f"{self.nombre}"


class TipoDeServicio(models.Model):
    nombre = models.CharField(max_length=100, unique=True)

    class Meta:
        verbose_name = "Tipo de servicio"
        verbose_name_plural = "Tipos de servicio"
        ordering = ["nombre"]

    def __str__(self):
        return f"{self.nombre}"


class Tiempos(models.Model):
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="tiempos",
        null=True,
        blank=True,
    )
    nombre_de_medición = models.CharField(max_length=100)
    carga = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )
    rodaje = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )
    viraje = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )

    class Meta:
        ordering = ["nombre_de_medición"]
        unique_together = ("created_by", "nombre_de_medición")

    def __str__(self):
        return (
            f"{self.nombre_de_medición} - Tiempo de carga {self.carga} - "
            f"Tiempo de rodaje {self.rodaje} - Tiempo de viraje {self.viraje}"
        )


class Presupuesto(models.Model):
    ESTADOS = [
        ("PENDIENTE", "Pendiente"),
        ("COTIZADO", "Cotizado"),
        ("TERMINADO", "Terminado"),
    ]

    # dueño de la cotización (aisla por usuario)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="presupuestos",
    )

    fecha = models.DateField(auto_now_add=True)
    nombre_cliente = models.CharField(max_length=100, blank=True)
    tipo_producto = models.ForeignKey(TipoDeProducto, null=True, on_delete=models.SET_NULL)
    tipo_servicio = models.ForeignKey(TipoDeServicio, null=True, on_delete=models.SET_NULL)
    has = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)], default=0
    )
    metros = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)], default=0
    )
    distancia_lote = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)], default=0
    )
    aeronave = models.ForeignKey(Aeronaves, null=True, on_delete=models.SET_NULL)
    velocidad = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)], default=0
    )
    franja = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)], default=0
    )

    # Dosis por hectárea (kg/ha o L/ha, debería matchear la unidad de carga_tolva)
    kg_ha = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],  # evita dosis 0
        default=Decimal("1.00"),
    )
    carga_tolva = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)], default=0
    )
    volumen_tolva = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)], default=0
    )
    tiempos = models.ForeignKey(Tiempos, null=True, on_delete=models.SET_NULL)
    ferry_base_a_pista = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)], default=0
    )

    total_hs_trabajo = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )
    has_hs_vuelo = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )
    costo_operativo_por_hora = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )

    # Apoyo en tierra: costo por hora
    apoyo_tierra = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)], default=0
    )

    # Pilotaje: costo por hectárea
    pilotaje = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)], default=0
    )

    # Tarifa sugerida por hectárea
    tarifa_sugerida = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )

    cargas = models.PositiveIntegerField(default=1)
    estado = models.CharField(max_length=20, choices=ESTADOS, default="PENDIENTE")

    tarifa_ofrecida = models.DecimalField(
        max_digits=14, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(0)]
    )
    facturacion = models.DecimalField(
        max_digits=14, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(0)]
    )
    fecha_trabajo_realizado = models.DateField(null=True, blank=True)
    comentario_opcional = models.CharField(max_length=200, null=True, blank=True)

    @property
    def carga_t(self):
        """
        Capacidad efectiva de tolva en la misma unidad que la dosis (kg o L).
        carga_tolva = volumen_tolva × peso_hectolitrico
        """
        if not self.aeronave or not self.tipo_producto:
            return Decimal("0")

        self.volumen_tolva = Decimal(self.aeronave.volumen_tolva or 0)
        peso_hecto = Decimal(self.tipo_producto.peso_hectolitrico or 0)

        return self.volumen_tolva * peso_hecto

    @property
    def has_carga(self):
        """
        Hectáreas que se pueden trabajar por carga, en base a la dosis.
        Si la dosis no es válida, devuelve 0 para no romper el cálculo.
        """
        if not self.kg_ha or self.kg_ha <= 0:
            return Decimal("0")

        if not self.carga_tolva or self.carga_tolva <= 0:
            return Decimal("0")

        return self.carga_tolva / self.kg_ha

    @property
    def tiempo_total_vuelo_trabajo_con_ferry(self):
        """
        Tiempo total de vuelo/trabajo en minutos, incluyendo:
        - ferry desde pista/lote por carga
        - vuelo recto de aplicación
        - virajes
        - rodaje
        - carga
        - ferry base-pista ida y vuelta

        Si faltan datos críticos o hay valores inválidos, devuelve 0.
        """
        if (
            not self.tiempos
            or not self.velocidad
            or self.velocidad <= 0
            or self.has <= 0
            or self.franja <= 0
            or self.metros <= 0
            or self.has_carga <= 0
        ):
            return Decimal("0")

        t_carga = Decimal(self.tiempos.carga or 0)
        t_rodaje = Decimal(self.tiempos.rodaje or 0)
        t_viraje = Decimal(self.tiempos.viraje or 0)

        distancia_lote = Decimal(self.distancia_lote or 0)
        velocidad = Decimal(self.velocidad or 0)
        has = Decimal(self.has or 0)
        franja = Decimal(self.franja or 0)
        metros = Decimal(self.metros or 0)
        ferry_base_a_pista = Decimal(self.ferry_base_a_pista or 0)

        # Tiempo de ferry lote por carga, ida y vuelta, con margen operativo del 10%.
        tiempo_ferry_x_carga = (((distancia_lote * Decimal("60")) / velocidad) * Decimal("2")) * Decimal("1.1")

        # Hectáreas cubiertas por una pasada.
        has_x_pasada = (metros * franja) / Decimal("10000")

        if has_x_pasada <= 0:
            return Decimal("0")

        # Virajes por carga.
        virajes_x_carga = self.has_carga / has_x_pasada
        tiempo_vir_x_carga = virajes_x_carga * t_viraje

        # Tiempo de vuelo recto por carga, en minutos.
        tiempo_vuelo_recto_siembra_carga = (
            ((self.has_carga * Decimal("10000")) / franja) / (velocidad * Decimal("1000"))
        ) * Decimal("60")

        tiempo_siembra_x_carga_sin_ferry = (
            tiempo_vuelo_recto_siembra_carga
            + tiempo_vir_x_carga
            + t_rodaje
        )

        tiempo_vuelo_x_carga_con_ferry = (
            tiempo_siembra_x_carga_sin_ferry
            + tiempo_ferry_x_carga
        )

        cant_cargas_teoricas = has / self.has_carga

        tiempo_vuelo_total_trabajo_con_ferry = (
            cant_cargas_teoricas * tiempo_vuelo_x_carga_con_ferry
        )

        tiempo_ferry_base_ida_vuelta = (
            (ferry_base_a_pista * Decimal("2") / velocidad) * Decimal("60")
        )

        tiempo_total = (
            tiempo_ferry_base_ida_vuelta
            + tiempo_vuelo_total_trabajo_con_ferry
            + (t_carga * cant_cargas_teoricas)
        )

        return tiempo_total

    def save(self, *args, **kwargs):
        """
        Recalcula automáticamente los campos derivados.

        Fórmula aplicada:

        Importe mínimo sugerido =
            (COH × total_hs_trabajo)
            + (apoyo_tierra_hora × total_hs_trabajo)
            + (pilotaje_hectarea × hectareas)

        Como `tarifa_sugerida` se guarda como valor por hectárea:

        tarifa_sugerida =
            (COH / has_hs_vuelo)
            + ((apoyo_tierra_hora × total_hs_trabajo) / hectareas)
            + pilotaje_hectarea
        """
        self.carga_tolva = self.carga_t

        self.total_hs_trabajo = (
            self.tiempo_total_vuelo_trabajo_con_ferry / Decimal("60")
        )

        if self.total_hs_trabajo > 0 and self.has > 0:
            self.has_hs_vuelo = self.has / self.total_hs_trabajo
        else:
            self.has_hs_vuelo = Decimal("0")

        if self.has > 0 and self.has_hs_vuelo > 0:
            costo_operativo_por_hectarea = (
                Decimal(self.costo_operativo_por_hora or 0) / self.has_hs_vuelo
            )

            apoyo_por_hectarea = (
                (Decimal(self.apoyo_tierra or 0) * self.total_hs_trabajo)
                / Decimal(self.has)
            )

            pilotaje_por_hectarea = Decimal(self.pilotaje or 0)

            self.tarifa_sugerida = (
                costo_operativo_por_hectarea
                + apoyo_por_hectarea
                + pilotaje_por_hectarea
            )
        else:
            self.tarifa_sugerida = Decimal("0")

        if self.has_carga > 0 and self.has > 0:
            self.cargas = max(math.ceil(self.has / self.has_carga), 1)
        else:
            self.cargas = 1

        if not self.comentario_opcional:
            self.comentario_opcional = "S/C"

        if self.estado != "TERMINADO":
            if self.tarifa_ofrecida and self.tarifa_ofrecida > 0:
                self.facturacion = Decimal(self.tarifa_ofrecida) * Decimal(self.has)
                self.estado = "COTIZADO"
            else:
                self.facturacion = None
                self.estado = "PENDIENTE"

        if self.fecha_trabajo_realizado and self.fecha:
            if self.fecha_trabajo_realizado < self.fecha:
                self.fecha_trabajo_realizado = None

        super().save(*args, **kwargs)

        if not self.nombre_cliente:
            self.nombre_cliente = f"Cliente {self.id}"
            super().save(update_fields=["nombre_cliente"])

    def confirmar_facturacion(self):
        if not self.fecha_trabajo_realizado:
            raise ValueError(
                "Necesita establecer la fecha que se realizó el trabajo antes de confirmar la facturación"
            )

        with transaction.atomic():
            self.estado = "TERMINADO"
            self.save(update_fields=["estado"])

            # Creamos el historial
            HistorialFacturacion.objects.create(
                presupuesto=self,
                created_by=self.created_by,
                fecha_trabajo_realizado=self.fecha_trabajo_realizado,
                nombre_cliente=self.nombre_cliente,
                has=self.has,
                distancia_lote=self.distancia_lote,
                t_producto=str(self.tipo_producto),
                t_servicio=str(self.tipo_servicio),
                aeronave=str(self.aeronave),
                costo_h_trabajo=self.costo_operativo_por_hora,
                total_hs_trabajo=self.total_hs_trabajo,
                tarifa_sug=self.tarifa_sugerida,
                tarifa_of=self.tarifa_ofrecida,
                facturacion_final=self.facturacion,
                cant_cargas=self.cargas,
                comentario_opcional=self.comentario_opcional,
            )

        return self.facturacion

    def __str__(self):
        return (
            f"{self.fecha} - {self.nombre_cliente} - {self.tipo_producto} - {self.tipo_servicio} - "
            f"{self.has} - {self.metros} - {self.distancia_lote} - {self.aeronave} - {self.velocidad} - "
            f"{self.franja} - {self.kg_ha} - {self.carga_tolva} - {self.volumen_tolva} - {self.tiempos} - "
            f"{self.ferry_base_a_pista} - {self.total_hs_trabajo} - {self.has_hs_vuelo} - "
            f"{self.costo_operativo_por_hora} - {self.tarifa_sugerida} - {self.tarifa_ofrecida} - "
            f"{self.facturacion} - {self.cargas} - {self.estado} - {self.fecha_trabajo_realizado} - "
            f"{self.comentario_opcional}"
        )


class HistorialFacturacion(models.Model):
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="historial",
    )
    fecha = models.DateTimeField(auto_now_add=True)
    fecha_trabajo_realizado = models.CharField(max_length=200)
    presupuesto = models.ForeignKey(Presupuesto, null=True, on_delete=models.SET_NULL)
    nombre_cliente = models.CharField(max_length=100)
    has = models.DecimalField(max_digits=14, decimal_places=2, validators=[MinValueValidator(0)])
    distancia_lote = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )
    t_producto = models.CharField(max_length=100)
    t_servicio = models.CharField(max_length=100)
    aeronave = models.CharField(max_length=100)
    costo_h_trabajo = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )
    total_hs_trabajo = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )
    tarifa_sug = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )
    tarifa_of = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )
    facturacion_final = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)]
    )
    cant_cargas = models.PositiveIntegerField(default=1)
    comentario_opcional = models.CharField(max_length=200, null=True)

    class Meta:
        ordering = ["-fecha"]

    def __str__(self):
        return (
            f"{self.fecha} - {self.presupuesto} - {self.nombre_cliente} - {self.has} - "
            f"{self.distancia_lote} - {self.t_producto} - {self.t_servicio} - {self.aeronave} - "
            f"{self.costo_h_trabajo} - {self.total_hs_trabajo} - {self.tarifa_sug} - {self.tarifa_of} - "
            f"{self.facturacion_final} - {self.cant_cargas} - {self.comentario_opcional}"
        )


class Cliente(models.Model):
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="cliente",
    )
    nombre = models.CharField(max_length=100)
    has = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)], default=0
    )
    metros = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)], default=0
    )
    distancia_lote = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)], default=0
    )
    nota_opcional = models.CharField(max_length=200, null=True)

    class Meta:
        ordering = ["nombre"]

    def __str__(self):
        return (
            f"Cliente: {self.nombre} - Hectáreas: {self.has} - Metros: {self.metros} - "
            f"Distancia al Lote: {self.distancia_lote} - Nota: {self.nota_opcional}"
        )


# ------------------------------
# Seed base (Tiempos + Productos) post_migrate
# ------------------------------

@receiver(post_migrate)
def seed_cotizaciones_base(sender, **kwargs):
    """
    Crea:
    - Una medición base de tiempos con created_by=None.
    - Un producto base 'Trigo' con peso hectolítrico 0.75 y created_by=None.
    Luego se clonarán por usuario nuevo.
    """
    app_config = kwargs.get("app_config", None)
    label = getattr(app_config, "label", None) if app_config else getattr(sender, "label", None)

    if label != "cotizaciones":
        return

    with transaction.atomic():
        # Tiempos base
        Tiempos.objects.get_or_create(
            created_by=None,
            nombre_de_medición="Medición de Ejemplo",
            defaults={
                "carga": Decimal("8"),
                "rodaje": Decimal("4"),
                "viraje": Decimal("0.75"),
            },
        )

        # Producto base
        TipoDeProducto.objects.get_or_create(
            created_by=None,
            nombre="Trigo",
            defaults={
                "peso_hectolitrico": Decimal("0.75"),
            },
        )


# ------------------------------
# Seed para usuario nuevo (Tiempos + Productos)
# ------------------------------

User = get_user_model()


@receiver(post_save, sender=User)
def seed_cotizaciones_para_nuevo_usuario(sender, instance, created, **kwargs):
    """
    Cuando se crea un nuevo usuario, clona:
    - Las mediciones base de Tiempos (created_by=None)
    - Los productos base de TipoDeProducto (created_by=None)
    para ese usuario.
    """
    if not created:
        return

    with transaction.atomic():
        # Clonar tiempos base
        for base in Tiempos.objects.filter(created_by__isnull=True):
            Tiempos.objects.get_or_create(
                created_by=instance,
                nombre_de_medición=base.nombre_de_medición,
                defaults={
                    "carga": base.carga,
                    "rodaje": base.rodaje,
                    "viraje": base.viraje,
                },
            )

        # Clonar productos base
        for base in TipoDeProducto.objects.filter(created_by__isnull=True):
            TipoDeProducto.objects.get_or_create(
                created_by=instance,
                nombre=base.nombre,
                defaults={
                    "peso_hectolitrico": base.peso_hectolitrico,
                },
            )