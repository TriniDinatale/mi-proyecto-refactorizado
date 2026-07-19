from datetime import datetime
from django.utils.timezone import make_aware
from django.db.models import QuerySet

from rest_framework import generics, viewsets, status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework_simplejwt.authentication import JWTAuthentication

from .models import (
    CostoOperativo,
    Combustible,
    Aceite,
    ManoDeObra,
    OtrosParametros,
)
from .serializers import (
    CostoOperativoSerializer,
    CombustibleSerializer,
    AceiteSerializer,
    ManoDeObraSerializer,
    OtrosParametrosSerializer,
    ManoDeObraItemSerializer,
    ManoDeObraBulkUpdateSerializer,
    SegurosInteresesItemSerializer,
    SegurosInteresesBulkUpdateSerializer,
)


def _apply_query_params(qs: QuerySet, request) -> QuerySet:
    """
    Filtros:
      - ?aeronave=<id>
      - ?desde=YYYY-MM-DD
      - ?hasta=YYYY-MM-DD
      - ?ordering=creado_en | -creado_en  (default: -creado_en)
    """
    aeronave_id = request.query_params.get("aeronave")
    if aeronave_id:
        qs = qs.filter(aeronave_id=aeronave_id)

    def _parse_date(d: str):
        try:
            return make_aware(datetime.strptime(d, "%Y-%m-%d"))
        except Exception:
            return None

    desde = request.query_params.get("desde")
    hasta = request.query_params.get("hasta")
    if desde:
        d = _parse_date(desde)
        if d:
            qs = qs.filter(creado_en__gte=d)
    if hasta:
        h = _parse_date(hasta)
        if h:
            qs = qs.filter(creado_en__lte=h)

    ordering = request.query_params.get("ordering") or "-creado_en"
    if ordering.lstrip("-") in {"creado_en"}:
        qs = qs.order_by(ordering)
    return qs


# =========================
# Costo Operativo
# =========================

class CostoOperativoListCreate(generics.ListCreateAPIView):
    serializer_class = CostoOperativoSerializer

    def get_queryset(self):
        qs = (CostoOperativo.objects
              .select_related('aeronave')
              .only(
                  'id', 'aeronave', 'combustible', 'aceite', 'mano_de_obra', 'repuestos',
                  'reservas_revision_motor', 'reservas_revision_helice', 'amortizacion',
                  'intereses_sobre_capital', 'seguro_anual', 'costo_pilotaje',
                  'total', 'creado_en', 'actualizado_en',
                  'aeronave__nombre'
              ))
        return _apply_query_params(qs, self.request)

    def perform_create(self, serializer):
        serializer.save()


class CostoOperativoDetail(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = CostoOperativoSerializer

    def get_queryset(self):
        return (CostoOperativo.objects
                .select_related('aeronave')
                .only(
                    'id', 'aeronave', 'combustible', 'aceite', 'mano_de_obra', 'repuestos',
                    'reservas_revision_motor', 'reservas_revision_helice', 'amortizacion',
                    'intereses_sobre_capital', 'seguro_anual', 'costo_pilotaje',
                    'total', 'creado_en', 'actualizado_en',
                    'aeronave__nombre'
                ))


# =========================
# Catálogos
# =========================

class CombustibleViewSet(viewsets.ModelViewSet):
    serializer_class = CombustibleSerializer
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Combustible.objects.filter(created_by=self.request.user).order_by("id")

    def perform_create(self,serializer):
        serializer.save(created_by=self.request.user)

class AceiteViewSet(viewsets.ModelViewSet):
    serializer_class = AceiteSerializer
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Aceite.objects.filter(created_by=self.request.user).order_by("id")

    def perform_create(self,serializer):
        serializer.save(created_by=self.request.user)

class ManoDeObraViewSet(viewsets.ModelViewSet):
    serializer_class = ManoDeObraSerializer
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return ManoDeObra.objects.filter(created_by=self.request.user).order_by("nombre")

    def perform_create(self,serializer):
        serializer.save(created_by=self.request.user)

class OtrosParametrosViewSet(viewsets.ModelViewSet):
    serializer_class = OtrosParametrosSerializer
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return OtrosParametros.objects.filter(created_by=self.request.user).order_by("nombre")

    def perform_create(self,serializer):
        serializer.save(created_by=self.request.user)


# =================
# Pilotaje y Apoyo 
# =================

class ManoDeObraParametrosView(APIView):
    """
    GET   /api/costos/parametros/mano-obra/
      -> { "items": [...], "valores": {"Pilotaje": "123.45", "Apoyo": "67.89"} }

    PATCH /api/costos/parametros/mano-obra/
      Body (uno o ambos):
        { "Pilotaje": 123.45, "Apoyo": 67.89 }
      -> devuelve los items actualizados
    """
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]   # Exigir login

    def get(self, request):
        # Aseguramos que existan registros para ambos conceptos
        nombres = ["Pilotaje", "Apoyo"]
        items = []
        for n in nombres:
            obj, _ = ManoDeObra.objects.get_or_create(
                nombre=n,
                created_by = request.user
                )
            items.append(obj)

        data = ManoDeObraItemSerializer(items, many=True).data
        mapa = {it["nombre"]: it["importe"] for it in data}
        return Response({"items": data, "valores": mapa}, status=status.HTTP_200_OK)

    def patch(self, request):
        ser = ManoDeObraBulkUpdateSerializer(data=request.data, context={"request": request})
        if not ser.is_valid():
            return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)
        actualizados = ser.save()
        return Response(ManoDeObraItemSerializer(actualizados, many=True).data, status=status.HTTP_200_OK)
    
# ===================
# Seguros e Intereses
# ===================

class SegurosInteresesParametrosView(APIView):
    """
    GET   /api/costos/parametros/seguros-intereses/
      -> {
           "items": [...],
           "valores": {"InteresSobreElCapital": "5.00", "SeguroAnual": "5.00"}
         }

    PATCH /api/costos/parametros/seguros-intereses/
      Body (uno o ambos):
        { "InteresSobreElCapital": 7.50, "SeguroAnual": 6.00 }
      -> devuelve los items actualizados
    """
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]   

    def get(self, request):
        # Asegurar existencia de ambos parámetros
        nombres = ["InteresSobreElCapital", "SeguroAnual"]
        items = []
        for n in nombres:
            obj, _ = OtrosParametros.objects.get_or_create(
                nombre=n,
                created_by=request.user
                )
            items.append(obj)

        data = SegurosInteresesItemSerializer(items, many=True).data
        mapa = {it["nombre"]: it["porcentaje"] for it in data}
        return Response({"items": data, "valores": mapa}, status=status.HTTP_200_OK)

    def patch(self, request):
        ser = SegurosInteresesBulkUpdateSerializer(data=request.data, context={"request": request})
        if not ser.is_valid():
            return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)
        actualizados = ser.save()
        return Response(
            SegurosInteresesItemSerializer(actualizados, many=True).data,
            status=status.HTTP_200_OK
        )
