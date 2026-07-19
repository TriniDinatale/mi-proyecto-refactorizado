from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied
from .models import Aeronaves, RendimientoPorHora
from usuarios.utils import get_current_usuario


class AeronavesSerializer(serializers.ModelSerializer):
    # Campos de solo lectura para mostrar nombres de las FK
    tipo_de_combustible_nombre = serializers.CharField(
        source="tipo_de_combustible.nombre", read_only=True
    )
    tipo_de_aceite_nombre = serializers.CharField(
        source="tipo_de_aceite.nombre", read_only=True
    )

    class Meta:
        model = Aeronaves
        fields = [
            "id",
            "nombre",
            "consumo_de_combustible",
            "consumo_de_aceite_y_recambio",
            "tipo_de_combustible",          # FK a costos_operativos.Combustible (id)
            "tipo_de_combustible_nombre",   # nombre del combustible (solo lectura)
            "tipo_de_aceite",               # FK a costos_operativos.Aceite (id)
            "tipo_de_aceite_nombre",        # nombre del aceite (solo lectura)
            "revision_100horas_y_repuestos",
            "tiempo_revision_del_motor",
            "costo_revision_del_motor",
            "tiempo_revision_helice",
            "costo_revision_helice",
            "horas_voladas_anuales",
            "valor_aeronave",
            "volumen_tolva",
            "franja_de_cobertura",
            "velocidad_de_trabajo",
            "token",
            "creado",
            "actualizado",
        ]
        read_only_fields = ["token", "creado", "actualizado"]

    # --- Validaciones simples de dominio (no negativos ni vacíos) ---
    def validate(self, attrs):
        nums = [
            ("consumo_de_combustible", attrs.get("consumo_de_combustible")),
            ("consumo_de_aceite_y_recambio", attrs.get("consumo_de_aceite_y_recambio")),
            ("tiempo_revision_del_motor", attrs.get("tiempo_revision_del_motor")),
            ("costo_revision_del_motor", attrs.get("costo_revision_del_motor")),
            ("tiempo_revision_helice", attrs.get("tiempo_revision_helice")),
            ("costo_revision_helice", attrs.get("costo_revision_helice")),
            ("horas_voladas_anuales", attrs.get("horas_voladas_anuales")),
            ("valor_aeronave", attrs.get("valor_aeronave")),
            ("volumen_tolva", attrs.get("volumen_tolva")),
            ("franja_de_cobertura", attrs.get("franja_de_cobertura")),
            ("velocidad_de_trabajo", attrs.get("velocidad_de_trabajo")),
        ]
        for name, value in nums:
            if value is not None and value < 0:
                raise serializers.ValidationError({name: "Debe ser ≥ 0"})
        return attrs

    # NOTA: 'created_by' lo setea la view en perform_create(), no se expone aquí.


class RendimientoPorHoraSerializer(serializers.ModelSerializer):
    aeronave_nombre = serializers.CharField(source="aeronave.nombre", read_only=True)

    class Meta:
        model = RendimientoPorHora
        fields = ["id", "aeronave", "aeronave_nombre", "nombre", "valor"]

    def validate(self, attrs):
        """
        Impide crear/editar rendimientos sobre aeronaves de otro usuario.
        """
        request = self.context.get("request")
        if not request:
            return attrs  # fallback: DRF siempre debería pasar el request

        usuario = get_current_usuario(request)

        # En create viene en attrs; en update podría no venir: usar instancia
        aeronave = attrs.get("aeronave") or getattr(self.instance, "aeronave", None)
        if aeronave is None:
            raise serializers.ValidationError({"aeronave": "Este campo es obligatorio."})

        if aeronave.created_by_id != usuario.id:
            raise PermissionDenied("No podés operar rendimientos de una aeronave que no es tuya.")

        # Validación del valor del rendimiento
        valor = attrs.get("valor")
        if valor is not None and valor < 0:
            raise serializers.ValidationError({"valor": "Debe ser ≥ 0"})

        return attrs
