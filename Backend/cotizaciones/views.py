from django.shortcuts import render, get_object_or_404
from django.http import HttpResponse
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework_simplejwt.authentication import JWTAuthentication

from .services.excel_service import generar_historial_excel

from .models import (
    TipoDeProducto,
    TipoDeServicio,
    Tiempos,
    Presupuesto,
    HistorialFacturacion,
    Cliente,
)
from .serializers import (
    TipoDeProductoSerializer,
    TipoDeServicioSerializers,
    TiemposSerializers,
    PresupuestoSerializers,
    HistorialSerializers,
    ClienteSerializers,
)

# mismo helper que usan en Aeronaves para sacar el usuario del token
from usuarios.utils import get_current_usuario


# -----------Tipo de Producto-----------
class TipoProductoListCreate(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        tipo_productos = TipoDeProducto.objects.filter(created_by=request.user)
        serializer = TipoDeProductoSerializer(tipo_productos, many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = TipoDeProductoSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(created_by=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class TipoProductoDetail(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get_object(self, pk, user):
        try:
            return TipoDeProducto.objects.get(pk=pk, created_by=user)
        except TipoDeProducto.DoesNotExist:
            return None

    def get(self, request, pk):
        tipo_producto = self.get_object(pk, request.user)
        serializer = TipoDeProductoSerializer(tipo_producto)
        return Response(serializer.data)

    def put(self, request, pk):
        tipo_producto = self.get_object(pk, request.user)
        serializer = TipoDeProductoSerializer(tipo_producto, data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        tipo_producto = self.get_object(pk, request.user)
        tipo_producto.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# -----------Tipo de Servicio-----------
class TipoDeServicioListCreate(APIView):
    def get(self, request):
        tipo_servicio = TipoDeServicio.objects.all().order_by("id")
        serializer = TipoDeServicioSerializers(tipo_servicio, many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = TipoDeServicioSerializers(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class TipoDeServicioDetail(APIView):
    def get(self, request, pk):
        tipo_servicio = get_object_or_404(TipoDeServicio, pk=pk)
        serializer = TipoDeServicioSerializers(tipo_servicio)
        return Response(serializer.data)

    def put(self, request, pk):
        tipo_servicio = get_object_or_404(TipoDeServicio, pk=pk)
        serializer = TipoDeServicioSerializers(tipo_servicio, data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        tipo_servicio = get_object_or_404(TipoDeServicio, pk=pk)
        tipo_servicio.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# -----------Tiempos-----------
class TiemposListCreate(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        tiempos = Tiempos.objects.filter(created_by=request.user)
        serializer = TiemposSerializers(tiempos, many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = TiemposSerializers(data=request.data)
        if serializer.is_valid():
            serializer.save(created_by=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class TiemposDetail(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get_object(self, pk, user):
        try:
            return Tiempos.objects.get(pk=pk, created_by=user)
        except Tiempos.DoesNotExist:
            return None

    def get(self, request, pk):
        tiempo = self.get_object(pk, request.user)
        if not tiempo:
            return Response({"detail": "No encontrado."}, status=status.HTTP_404_NOT_FOUND)
        serializer = TiemposSerializers(tiempo)
        return Response(serializer.data)

    def put(self, request, pk):
        tiempo = self.get_object(pk, request.user)
        if not tiempo:
            return Response({"detail": "No encontrado."}, status=status.HTTP_404_NOT_FOUND)
        serializer = TiemposSerializers(tiempo, data=request.data)
        if serializer.is_valid():
            serializer.save(created_by=request.user)
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        tiempo = self.get_object(pk, request.user)
        if not tiempo:
            return Response({"detail": "No encontrado."}, status=status.HTTP_404_NOT_FOUND)
        tiempo.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# -----------Presupuesto-----------
class PresupuestoListCreate(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        usuario = get_current_usuario(request)
        presupuesto = (
            Presupuesto.objects
            .filter(created_by=usuario)
            .order_by("id")
        )
        serializer = PresupuestoSerializers(presupuesto, many=True)
        return Response(serializer.data)

    def post(self, request):
        usuario = get_current_usuario(request)
        serializer = PresupuestoSerializers(data=request.data)
        if serializer.is_valid():
            instance = serializer.save(created_by=usuario)  # ← dueña la persona logueada
            return Response(PresupuestoSerializers(instance).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)



class PresupuestoDetail(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def _get_owned(self, request, pk):
        usuario = get_current_usuario(request)
        obj = get_object_or_404(Presupuesto, pk=pk)
        if obj.created_by_id != usuario.id:
            raise PermissionDenied("No podés acceder a presupuestos de otro usuario.")
        return obj

    def get(self, request, pk):
        presupuesto = self._get_owned(request, pk)
        serializer = PresupuestoSerializers(presupuesto)
        return Response(serializer.data)

    def put(self, request, pk):
        presupuesto = self._get_owned(request, pk)
        serializer = PresupuestoSerializers(presupuesto, data=request.data)
        if serializer.is_valid():
            instance = serializer.save()
            return Response(PresupuestoSerializers(instance).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def patch(self, request, pk):
        presupuesto = self._get_owned(request, pk)
        serializer = PresupuestoSerializers(presupuesto, data=request.data, partial=True)
        if serializer.is_valid():
            instance = serializer.save()
            return Response(PresupuestoSerializers(instance).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        presupuesto = self._get_owned(request, pk)
        presupuesto.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)



class ConfirmarFacturacionAPIView(APIView):
    def get_object(self, pk, user):
        return get_object_or_404(Presupuesto, pk=pk, created_by=user)

    def post(self, request, pk):
        usuario = get_current_usuario(request)
        presupuesto = get_object_or_404(Presupuesto, pk=pk)
        if presupuesto.created_by_id != usuario.id:
            raise PermissionDenied("No podés confirmar facturación de otro usuario.")
        try:
            facturacion = presupuesto.confirmar_facturacion()
        except ValueError as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"estado": "terminado", "facturacion": facturacion})


# -----------Historial Facturado-----------
class HistorialListCreate(APIView):
    def get(self, request):
        usuario = get_current_usuario(request)
        historial = (
            HistorialFacturacion.objects
            .filter(created_by=usuario, presupuesto__created_by=usuario)
            .order_by("id")
        )
        serializer = HistorialSerializers(historial, many=True)
        return Response(serializer.data)

    def post(self, request):
        # Se genera con confirmar_facturacion(); evitamos creación manual por API.
        return Response(
            {"detail": "El historial se genera automáticamente al confirmar la facturación."},
            status=status.HTTP_405_METHOD_NOT_ALLOWED
        )


class HistorialDetail(APIView):
    def get(self, request, pk):
        usuario = get_current_usuario(request)
        historial = get_object_or_404(HistorialFacturacion, pk=pk)
        if historial.presupuesto and historial.presupuesto.created_by_id != usuario.id:
            raise PermissionDenied("No podés ver historiales de otro usuario.")
        serializer = HistorialSerializers(historial)
        return Response(serializer.data)


class HistorialChartData(APIView):
    def get(self, request):
        usuario = get_current_usuario(request)

        historial = (
            HistorialFacturacion.objects
            .filter(created_by=usuario, presupuesto__created_by=usuario)
            .order_by("fecha")
        )

        data = []

        for item in historial:
            data.append({
                "fecha": item.fecha.strftime("%Y-%m-%d"),
                "fecha_trabajo_realizado": item.fecha_trabajo_realizado,
                "nombre_cliente": item.nombre_cliente,
                "has": float(item.has),
                "distancia_lote": float(item.distancia_lote),
                "t_producto": item.t_producto,
                "t_servicio": item.t_servicio,
                "aeronave": item.aeronave,
                "tarifa_sug": float(item.tarifa_sug),
                "tarifa_of": float(item.tarifa_of),
                "facturacion_final": float(item.facturacion_final),
            })

        return Response({"historial": data})

# -----------Cliente-----------
class ClienteListCreate(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        clientes = Cliente.objects.filter(created_by=request.user).order_by("id")
        serializer = ClienteSerializers(clientes, many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = ClienteSerializers(data=request.data)
        if serializer.is_valid():
            serializer.save(created_by=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class ClienteDetail(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get_object(self, pk, user):
        try:
            return Cliente.objects.get(pk=pk, created_by=user)
        except Cliente.DoesNotExist:
            return None

    def get(self, request, pk):
        cliente = self.get_object(pk, request.user)
        serializer = ClienteSerializers(cliente)
        return Response(serializer.data)

    def put(self, request, pk):
        cliente = self.get_object(pk, request.user)
        serializer = ClienteSerializers(cliente, data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        cliente = self.get_object(pk, request.user)
        cliente.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

# -----------Excel-----------
class DescargarHistorialExcelView(APIView):
    permission_classes= [IsAuthenticated]

    def get(self, request):
        historial = (
            HistorialFacturacion.objects.filter(created_by=request.user)
        )
        workbook = generar_historial_excel(historial)

        response = HttpResponse(
            content_type=(
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            )
        )
        response["Content-Disposition"] = (
            'attachment; filename="historial.xlsx"'
        )
        workbook.save(response)

        return response