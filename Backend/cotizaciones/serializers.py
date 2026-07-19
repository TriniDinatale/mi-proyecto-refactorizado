from rest_framework import serializers
from rest_framework.exceptions import ValidationError

from .models import (
    TipoDeProducto,
    TipoDeServicio,
    Tiempos,
    Presupuesto,
    HistorialFacturacion,
    Cliente,
)

# Para resolver el costo operativo vigente por aeronave
from costos_operativos.models import CostoOperativo


# -----------Tipo de Producto-----------
class TipoDeProductoSerializer(serializers.ModelSerializer):
    class Meta:
        model = TipoDeProducto
        fields = [
            "id",
            "nombre",
            "peso_hectolitrico",
        ]
        read_only_fields = ["id"]

    def create(self, validated_data):
        return TipoDeProducto.objects.create(**validated_data)

    def update(self, instance, validated_data):
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        return instance


# -----------Tipo de Servicio-----------
class TipoDeServicioSerializers(serializers.ModelSerializer):
    class Meta:
        model = TipoDeServicio
        fields = [
            "id",
            "nombre",
        ]
        read_only_fields = ["id"]

    def create(self, validated_data):
        return TipoDeServicio.objects.create(**validated_data)

    def update(self, instance, validated_data):
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        return instance


# -----------Tiempos-----------
class TiemposSerializers(serializers.ModelSerializer):
    class Meta:
        model = Tiempos
        fields = [
            "id",
            "nombre_de_medición",
            "carga",
            "rodaje",
            "viraje",
        ]
        read_only_fields = ["id"]

    def create(self, validated_data):
        return Tiempos.objects.create(**validated_data)

    def update(self, instance, validated_data):
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        return instance


# -----------Presupuesto-----------
class PresupuestoSerializers(serializers.ModelSerializer):
    """
    El front NO debe enviar 'costo_operativo_por_hora'.
    Se resuelve automáticamente según la aeronave seleccionada:
    - create(): exige aeronave y asigna el costo operativo vigente.
    - update(): si cambia la aeronave, recalcula el costo operativo.
    """
    class Meta:
        model = Presupuesto
        fields = [
            "id",
            "fecha",
            "nombre_cliente",
            "tipo_producto",
            "tipo_servicio",
            "has",
            "metros",
            "distancia_lote",
            "aeronave",
            "velocidad",
            "franja",
            "kg_ha",
            "tiempos",
            "ferry_base_a_pista",
            "costo_operativo_por_hora",
            "apoyo_tierra",
            "pilotaje",
            "tarifa_ofrecida",
            "fecha_trabajo_realizado",
            "estado",
            "comentario_opcional",
            # solo mostrar
            "carga_tolva",
            "volumen_tolva",
            "total_hs_trabajo",
            "has_hs_vuelo",
            "tarifa_sugerida",
            "cargas",
            "facturacion",
        ]
        read_only_fields = [
            "id",
            "fecha",
            "carga_tolva",
            "volumen_tolva",
            "total_hs_trabajo",
            "has_hs_vuelo",
            "tarifa_sugerida",
            "cargas",
            "facturacion",
        ]

    def create(self,validated_data):
        presupuesto = Presupuesto.objects.create(**validated_data)
        # Creamos un nuevo registro de cliente si no lo tenia
        nombre_cliente = presupuesto.nombre_cliente
        if nombre_cliente:
            # Busca o crea el cliente según el nombre
            cliente, creado = Cliente.objects.get_or_create(
                nombre=nombre_cliente,
                defaults={
                    "created_by": presupuesto.created_by,
                    "has": presupuesto.has,
                    "metros": presupuesto.metros,
                    "distancia_lote": presupuesto.distancia_lote,
                    "nota_opcional": presupuesto.comentario_opcional or "S/C"
                }
            )
        return presupuesto
    
    def update(self,instance,validated_data):
        for attr, value in validated_data.items():
            setattr(instance,attr,value)
        instance.save()
        return instance


# -----------Historial Facturado-----------
class HistorialSerializers(serializers.ModelSerializer):
    class Meta:
        model = HistorialFacturacion
        fields = [
            
            "id",
            "fecha",
            "presupuesto",
            "created_by",
            "nombre_cliente",
            "has",
            "distancia_lote",
            "t_producto",
            "t_servicio",
            "aeronave",
            "costo_h_trabajo",
            "total_hs_trabajo",
            "tarifa_sug",
            "tarifa_of",
            "facturacion_final",
            "cant_cargas",
            "comentario_opcional",
            "fecha_trabajo_realizado"
        ]
        read_only_fields = [
            "id",
            "fecha",
            "presupuesto",
            "created_by",
            "nombre_cliente",
            "has",
            "distancia_lote",
            "t_producto",
            "t_servicio",
            "aeronave",
            "costo_h_trabajo",
            "total_hs_trabajo",
            "tarifa_sug",
            "tarifa_of",
            "facturacion_final",
            "cant_cargas",
            "comentario_opcional",
            "fecha_trabajo_realizado",
        ]


# -----------Clientes-----------
class ClienteSerializers(serializers.ModelSerializer):
    class Meta:
        model = Cliente
        fields = [
            "id",
            "created_by",
            "nombre",
            "has",
            "metros",
            "distancia_lote",
            "nota_opcional",
        ]
        read_only_fields = ["id","created_by"]
