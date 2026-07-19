from decimal import Decimal
from rest_framework import serializers
from .models import (
    CostoOperativo,
    Combustible,
    Aceite,
    ManoDeObra,
    OtrosParametros,
)

# ===========
# Catálogos
# ===========

class CombustibleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Combustible
        fields = ["id", "nombre", "tipo", "precio", "vigente_desde", "actualizado_en", "created_by"]
        read_only_fields = ["actualizado_en", "created_by"]


class AceiteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Aceite
        fields = ["id", "nombre", "tipo", "precio", "vigente_desde", "created_by", "actualizado_en"]
        read_only_fields = ["actualizado_en","created_by"]


class ManoDeObraSerializer(serializers.ModelSerializer):
    class Meta:
        model = ManoDeObra
        fields = ["id", "nombre", "importe", "created_by"]
        read_only_fields = ["created_by"]

    def create(self, validated_data):
        validated_data['created_by'] = self.context['request'].user
        return super().create(validated_data)

class OtrosParametrosSerializer(serializers.ModelSerializer):
    class Meta:
        model = OtrosParametros
        fields = ["id", "nombre", "porcentaje", "created_by"]
        read_only_fields = ["created_by"]

    def create(self, validated_data):
        validated_data['created_by'] = self.context['request'].user
        return super().create(validated_data)
        
# =====================
# Costo Operativo
# =====================

class CostoOperativoSerializer(serializers.ModelSerializer):
    # Campos calculados (read-only)
    combustible = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    aceite = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    reservas_revision_motor = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    reservas_revision_helice = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    amortizacion = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    total = serializers.DecimalField(max_digits=16, decimal_places=2, read_only=True)

    # Alias semántico (property del modelo)
    costo_por_hora = serializers.DecimalField(max_digits=16, decimal_places=2, read_only=True)

    # (Opcional) nombre de la aeronave
    aeronave_nombre = serializers.CharField(source="aeronave.nombre", read_only=True)

    class Meta:
        model = CostoOperativo
        fields = "__all__"
        read_only_fields = [
            "combustible",
            "aceite",
            "reservas_revision_motor",
            "reservas_revision_helice",
            "amortizacion",
            "total",
            "costo_por_hora",
            "creado_en",
            "actualizado_en",
        ]


# ================================
# Pilotaje y Apoyo (Mano de Obra)
# ================================

class ManoDeObraItemSerializer(serializers.ModelSerializer):
    """
    Para listar/leer ítems individuales de mano de obra.
    Deja 'nombre' como solo lectura para evitar renombrar conceptos base.
    """
    class Meta:
        model = ManoDeObra
        fields = ["id", "nombre", "importe"]
        read_only_fields = ["id", "nombre"]


class ManoDeObraBulkUpdateSerializer(serializers.Serializer):
    """
    Actualización masiva y opcional de Pilotaje/Apoyo.
    Ejemplo de body (PATCH):
      { "Pilotaje": 123.45, "Apoyo": 67.89 }

    - Los nombres se comparan case-insensitive.
    - Si no existe el registro (por si el seed no corrió), lo crea.
    """
    Pilotaje = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False, min_value=Decimal("0")
    )
    Apoyo = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False, min_value=Decimal("0")
    )

    def save(self):
        from .models import ManoDeObra  
        datos = self.validated_data
        actualizados = []
        for nombre, valor in datos.items():
            try:
                obj = ManoDeObra.objects.get(nombre__iexact=nombre, created_by=self.context['request'].user)
                obj.importe = valor
                obj.save()
            except ManoDeObra.DoesNotExist:
                obj = ManoDeObra.objects.create(nombre=nombre, importe=valor)
            actualizados.append(obj)
        return actualizados


# ================================
# Seguros e Intereses (OtrosParametros)
# ================================

class SegurosInteresesItemSerializer(serializers.ModelSerializer):
    """
    Para listar/leer ítems individuales de 'OtrosParametros' (solo lectura de nombre).
    Ej.: 'InteresSobreElCapital', 'SeguroAnual'
    """
    class Meta:
        model = OtrosParametros
        fields = ["id", "nombre", "porcentaje"]
        read_only_fields = ["id", "nombre"]


class SegurosInteresesBulkUpdateSerializer(serializers.Serializer):
    """
    Actualización masiva y opcional de porcentajes.
    Ejemplo de body (PATCH o PUT):
      { "InteresSobreElCapital": 7.50, "SeguroAnual": 6.00 }

    - Los nombres se comparan case-insensitive.
    - Si no existe el registro (por si el seed no corrió), lo crea.
    - Los valores son porcentajes: 5.00 = 5%
    """
    InteresSobreElCapital = serializers.DecimalField(
        max_digits=5, decimal_places=2, required=False, min_value=Decimal("0")
    )
    SeguroAnual = serializers.DecimalField(
        max_digits=5, decimal_places=2, required=False, min_value=Decimal("0")
    )

    def save(self):
        from .models import OtrosParametros
        datos = self.validated_data
        actualizados = []
        for nombre, valor in datos.items():
            try:
                obj = OtrosParametros.objects.get(nombre__iexact=nombre, created_by=self.context['request'].user)
                obj.porcentaje = valor
                obj.save()
            except OtrosParametros.DoesNotExist:
                obj = OtrosParametros.objects.create(nombre=nombre, porcentaje=valor)
            actualizados.append(obj)
        return actualizados