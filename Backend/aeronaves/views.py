from rest_framework import viewsets, status
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied
from rest_framework.decorators import action

from .models import Aeronaves, RendimientoPorHora
from .serializers import AeronavesSerializer, RendimientoPorHoraSerializer

# Helper que obtiene el usuario desde el token Bearer
from usuarios.utils import get_current_usuario

# Costo Operativo (para traer o crear el actual por aeronave)
from costos_operativos.models import CostoOperativo


class AeronavesViewSet(viewsets.ModelViewSet):
    """
    CRUD de Aeronaves (aislado por usuario).
    """
    serializer_class = AeronavesSerializer

    def get_queryset(self):
        """
        Solo devuelve aeronaves del usuario autenticado.
        """
        usuario = get_current_usuario(self.request)
        return (
            Aeronaves.objects
            .select_related("tipo_de_combustible", "tipo_de_aceite")
            .filter(created_by=usuario)
            .order_by("id")
        )

    def create(self, request, *args, **kwargs):
        """
        Endpoint POST para crear aeronave.
        """
        print("Datos recibidos en backend:", request.data)
        serializer = self.get_serializer(data=request.data)

        if not serializer.is_valid():
            print("❌ Errores de validación:", serializer.errors)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        self.perform_create(serializer)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    def perform_create(self, serializer):
        """
        Guarda la aeronave con el usuario autenticado
        y crea un Costo Operativo inicial vacío si no existe.
        """
        usuario = get_current_usuario(self.request)
        aeronave = serializer.save(created_by=usuario)

        # Crear costo operativo inicial si no hay uno activo
        if not CostoOperativo.objects.filter(aeronave=aeronave, is_activo=True).exists():
            CostoOperativo.objects.create(
                aeronave=aeronave,
                is_activo=True,
                total=0,
                combustible=0,
                aceite=0,
                mano_de_obra=0,
                repuestos=0,
                reservas_revision_motor=0,
                reservas_revision_helice=0,
                amortizacion=0,
                intereses_sobre_capital=0,
                seguro_anual=0,
                costo_pilotaje=0,
            )

    def perform_update(self, serializer):
        """
        Evita que un usuario actualice aeronaves que no son suyas.
        """
        usuario = get_current_usuario(self.request)
        if serializer.instance.created_by_id != usuario.id:
            raise PermissionDenied("No podés modificar aeronaves de otro usuario.")
        serializer.save()

    def perform_destroy(self, instance):
        """
        Evita que un usuario elimine aeronaves que no son suyas.
        """
        usuario = get_current_usuario(self.request)
        if instance.created_by_id != usuario.id:
            raise PermissionDenied("No podés eliminar aeronaves de otro usuario.")
        instance.delete()

    # ============================
    # Costo Operativo vigente
    # ============================
    @action(detail=True, methods=["get"], url_path="costo-operativo-actual")
    def costo_operativo_actual(self, request, pk=None):
        """
        Devuelve (o crea si no existe) el Costo Operativo por Hora vigente de la aeronave.
        """
        usuario = get_current_usuario(request)
        aeronave = self.get_object()

        if aeronave.created_by_id != usuario.id:
            raise PermissionDenied("No podés ver costos de aeronaves de otro usuario.")

        co = CostoOperativo.actual_para(aeronave)

        # Si no hay costo operativo, creamos uno automáticamente
        if not co:
            co = CostoOperativo.objects.create(
                aeronave=aeronave,
                is_activo=True,
                # Ligamos el costo operativo al combustible y aceite de la aeronave
                combustible_item=aeronave.tipo_de_combustible,
                aceite_item=aeronave.tipo_de_aceite,
                # Rubros que no dependen de la aeronave se inician en 0
                mano_de_obra=0,
                repuestos=0,
                intereses_sobre_capital=0,
                seguro_anual=0,
                costo_pilotaje=0,
            )
            # El save() del modelo CostoOperativo recalcula combustible, aceite,
            # reservas, amortización y total automáticamente.

        # Serializamos decimales y fechas como string para JSON
        def s(v):
            return None if v is None else str(v)

        data = {
            "aeronave_id": aeronave.id,
            "costo_operativo": {
                "id": co.id,
                "is_activo": co.is_activo,
                "costo_por_hora": s(co.costo_por_hora),  # @property que devuelve total
                "total": s(co.total),
                "desglose": {
                    "combustible": s(co.combustible),
                    "aceite": s(co.aceite),
                    "mano_de_obra": s(co.mano_de_obra),
                    "repuestos": s(co.repuestos),
                    "reservas_revision_motor": s(co.reservas_revision_motor),
                    "reservas_revision_helice": s(co.reservas_revision_helice),
                    "amortizacion": s(co.amortizacion),
                    "intereses_sobre_capital": s(co.intereses_sobre_capital),
                    "seguro_anual": s(co.seguro_anual),
                    "costo_pilotaje": s(co.costo_pilotaje),
                },
                "actualizado_en": s(co.actualizado_en),
            },
        }
        return Response(data, status=status.HTTP_200_OK)


# ===============================================================
# Rendimientos por hora
# ===============================================================
class RendimientoPorHoraViewSet(viewsets.ModelViewSet):
    """
    CRUD de rendimientos por aeronave (ha/h, kg/h, etc.), aislado por usuario.
    """
    serializer_class = RendimientoPorHoraSerializer

    def get_queryset(self):
        """
        Solo rendimientos de aeronaves que pertenecen al usuario actual.
        """
        usuario = get_current_usuario(self.request)
        return (
            RendimientoPorHora.objects
            .select_related("aeronave")
            .filter(aeronave__created_by=usuario)
            .order_by("id")
        )

    def perform_create(self, serializer):
        """
        Al crear un rendimiento, validar que la aeronave elegida sea del usuario.
        """
        usuario = get_current_usuario(self.request)
        aeronave = serializer.validated_data.get("aeronave")
        if not aeronave or aeronave.created_by_id != usuario.id:
            raise PermissionDenied("No podés agregar rendimientos a aeronaves de otro usuario.")
        serializer.save()

    def perform_update(self, serializer):
        """
        Validar que el rendimiento pertenezca a una aeronave del usuario.
        (Si cambian la aeronave en el update, se revalida también.)
        """
        usuario = get_current_usuario(self.request)
        if serializer.instance.aeronave.created_by_id != usuario.id:
            raise PermissionDenied("No podés modificar rendimientos de otro usuario.")

        nueva_aeronave = serializer.validated_data.get("aeronave")
        if nueva_aeronave and nueva_aeronave.created_by_id != usuario.id:
            raise PermissionDenied("No podés asignar este rendimiento a una aeronave de otro usuario.")

        serializer.save()

    def perform_destroy(self, instance):
        """
        Evita que un usuario borre rendimientos sobre aeronaves ajenas.
        """
        usuario = get_current_usuario(self.request)
        if instance.aeronave.created_by_id != usuario.id:
            raise PermissionDenied("No podés eliminar rendimientos de otro usuario.")
        instance.delete()
