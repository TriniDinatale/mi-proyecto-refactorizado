from django.shortcuts import get_object_or_404
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.tokens import AccessToken

from .models import Usuario
from .serializers import (
    UsuarioSerializer,
    UsuarioTokenObtainPairSerializer,
    MeSerializer,
    UpdateEmailSerializer,
    UpdatePasswordSerializer,
    RegistroUsuarioSerializer,
)
from rest_framework_simplejwt.views import TokenObtainPairView


# =====================================================
# Helper: obtener el Usuario desde el JWT (Authorization: Bearer <token>)
# =====================================================
def get_usuario_from_request(request):
    try:
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return None
        raw = auth_header.replace("Bearer ", "")
        token = AccessToken(raw)
        user_id = token.get("user_id", None)
        if user_id is None:
            return None
        return Usuario.objects.filter(id=user_id).first()
    except Exception:
        return None


# =====================================================
# Usuarios: lista y creación 
# =====================================================
class ListaYCreaUsuario(APIView):
    """
    GET  -> lista todos los usuarios
    POST -> crea un usuario nuevo (hash de password + token)
    """
    def get(self, request):
        usuarios = Usuario.objects.all().order_by("id")
        serializer = UsuarioSerializer(usuarios, many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = UsuarioSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class DetalleUsuario(APIView):
    """
    Operaciones sobre un usuario específico (por id):
    GET    -> obtiene un usuario
    PUT    -> reemplaza los datos del usuario
    DELETE -> elimina el usuario
    """
    def get(self, request, pk):
        usuario = get_object_or_404(Usuario, pk=pk)
        serializer = UsuarioSerializer(usuario)
        return Response(serializer.data)

    def put(self, request, pk):
        usuario = get_object_or_404(Usuario, pk=pk)
        serializer = UsuarioSerializer(usuario, data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        usuario = get_object_or_404(Usuario, pk=pk)
        usuario.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# =====================================================
# Login 
# =====================================================
class LoginView(TokenObtainPairView):
    """
    Login por email + password usando SimpleJWT, con serializer personalizado.
    Devuelve: access, refresh y objeto 'usuario' con (id, nombre, apellido, email, is_admin, token).
    """
    serializer_class = UsuarioTokenObtainPairSerializer


# =====================================================
# Panel de CONFIGURACIONES del usuario autenticado
# =====================================================
class MeView(APIView):
    """
    GET /api/usuarios/me/  -> devuelve los datos del usuario autenticado
    """
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = get_usuario_from_request(request)
        if not user:
            return Response({"detail": "No autenticado."}, status=401)
        return Response(MeSerializer(user).data, status=200)


class UpdateEmailView(APIView):
    """
    PATCH /api/usuarios/me/email/
    Body: { "new_email": "...", "current_password": "..." }
    """
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def patch(self, request):
        user = get_usuario_from_request(request)
        if not user:
            return Response({"detail": "No autenticado."}, status=401)

        ser = UpdateEmailSerializer(data=request.data, context={"user": user})
        if not ser.is_valid():
            return Response(ser.errors, status=400)

        user.email = ser.validated_data["new_email"]
        user.save()
        return Response({"detail": "Email actualizado.", "email": user.email}, status=200)


class UpdatePasswordView(APIView):
    """
    PATCH /api/usuarios/me/password/
    Body: { "current_password": "...", "new_password1": "...", "new_password2": "..." }
    """
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def patch(self, request):
        user = get_usuario_from_request(request)
        if not user:
            return Response({"detail": "No autenticado."}, status=401)

        ser = UpdatePasswordSerializer(data=request.data, context={"user": user})
        if not ser.is_valid():
            return Response(ser.errors, status=400)

        ser.save()
        return Response({"detail": "Contraseña actualizada."}, status=200)


# =====================================================
# Registro público (solo usuarios comunes, sin admin)
# =====================================================
class RegistroUsuarioView(APIView):
    
    permission_classes = [AllowAny]
    
    def post(self, request):
        ser = RegistroUsuarioSerializer(data=request.data)
        if not ser.is_valid():
            return Response(ser.errors, status=400)
        user = ser.save()  # fuerza is_admin=False en el serializer
        return Response(ser.to_representation(user), status=201)
