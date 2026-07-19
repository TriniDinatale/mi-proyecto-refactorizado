# Backend/usuarios/utils.py
from rest_framework_simplejwt.tokens import AccessToken
from rest_framework import exceptions
from .models import Usuario

def get_current_usuario(request):
    auth_header = request.headers.get("Authorization", "")
    prefix = "Bearer "
    if not auth_header.startswith(prefix):
        raise exceptions.AuthenticationFailed("Falta token Bearer")

    raw_token = auth_header[len(prefix):].strip()
    try:
        token = AccessToken(raw_token)
        user_id = token.get("user_id")
        if not user_id:
            raise exceptions.AuthenticationFailed("Token sin user_id")
        return Usuario.objects.get(id=user_id)
    except Exception:
        raise exceptions.AuthenticationFailed("Token inválido o expirado")
