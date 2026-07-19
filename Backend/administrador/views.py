# Backend/administrador/views.py
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

from usuarios.models import Usuario
from usuarios.serializers import UsuarioSerializer
from cotizaciones.models import Presupuesto

# Intenta importar JWTAuthentication (SimpleJWT)
try:
    from rest_framework_simplejwt.authentication import JWTAuthentication
    _HAS_JWT = True
except Exception:
    _HAS_JWT = False


def get_admin_from_request(request):
    """
    Autoriza admin por:
    1) X-ADMIN-TOKEN (token propio almacenado en Usuario.token)
    2) Authorization: Bearer <JWT> (SimpleJWT), si está instalado
    """
    # 1) Header/Query X-ADMIN-TOKEN
    admin_token = request.headers.get("X-ADMIN-TOKEN") or request.GET.get("admin_token")
    if admin_token:
        try:
            admin = Usuario.objects.get(token=admin_token, is_admin=True, is_active=True)
            return admin
        except Usuario.DoesNotExist:
            pass  # seguimos con JWT

    # 2) Authorization: Bearer <JWT>
    if _HAS_JWT:
        try:
            auth = JWTAuthentication()
            auth_result = auth.authenticate(request)
            if auth_result is not None:
                user, validated_token = auth_result
                if getattr(user, "is_admin", False) and getattr(user, "is_active", True):
                    return user
        except Exception:
            # Cualquier problema con JWT, sigue como no autorizado
            pass

    return None


class AdminMetricsView(APIView):
    def get(self, request):
        admin = get_admin_from_request(request)
        if not admin:
            return Response({"detail": "No autorizado"}, status=status.HTTP_401_UNAUTHORIZED)

        data = {
            "usuarios_total": Usuario.objects.count(),
            "presupuestos_total": Presupuesto.objects.count(),
        }
        return Response(data)


@method_decorator(csrf_exempt, name='dispatch')
class AdminUsuariosView(APIView):
    def get(self, request):
        admin = get_admin_from_request(request)
        if not admin:
            return Response({"detail": "No autorizado"}, status=status.HTTP_401_UNAUTHORIZED)

        usuarios = Usuario.objects.all().order_by('id')
        serializer = UsuarioSerializer(usuarios, many=True)
        return Response(serializer.data)

    def post(self, request):
        admin = get_admin_from_request(request)
        if not admin:
            return Response({"detail": "No autorizado"}, status=status.HTTP_401_UNAUTHORIZED)

        serializer = UsuarioSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            out = UsuarioSerializer(user).data
            return Response(out, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@method_decorator(csrf_exempt, name='dispatch')
class AdminUsuarioDetailView(APIView):
    def put(self, request, pk):
        admin = get_admin_from_request(request)
        if not admin:
            return Response({"detail": "No autorizado"}, status=status.HTTP_401_UNAUTHORIZED)

        try:
            usuario = Usuario.objects.get(pk=pk)
        except Usuario.DoesNotExist:
            return Response({"detail": "No encontrado"}, status=status.HTTP_404_NOT_FOUND)

        serializer = UsuarioSerializer(usuario, data=request.data, partial=False)
        if serializer.is_valid():
            usuario = serializer.save()
            return Response(UsuarioSerializer(usuario).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        admin = get_admin_from_request(request)
        if not admin:
            return Response({"detail": "No autorizado"}, status=status.HTTP_401_UNAUTHORIZED)

        try:
            usuario = Usuario.objects.get(pk=pk)
        except Usuario.DoesNotExist:
            return Response({"detail": "No encontrado"}, status=status.HTTP_404_NOT_FOUND)

        usuario.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
