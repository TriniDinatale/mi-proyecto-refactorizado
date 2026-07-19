from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth.hashers import make_password, check_password
from .models import Usuario


class UsuarioSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True)

    class Meta:
        model = Usuario
        fields = [
            "id", "nombre", "apellido", "email",
            "password",          # solo entrada
            "token",             # lectura
            "is_admin", "is_active",  # para el panel del admin
            "creado", "actualizado",
        ]
        read_only_fields = ["id", "token", "creado", "actualizado"]

    def create(self, validated_data):
        password = validated_data.pop("password")
        validated_data["password_hash"] = make_password(password)
        return Usuario.objects.create(**validated_data)

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)
        if password:
            instance.password_hash = make_password(password)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        return instance


class UsuarioTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    Login por email y contraseña del modelo Usuario propio.
    Devuelve JWT + info útil del usuario (token interno e is_admin).
    """
    username_field = "email"  # browsable API muestre 'email' en lugar de 'username'

    def validate(self, attrs):
        email = (attrs.get("email") or "").strip()
        password = attrs.get("password") or ""

        # Busca por email sin importar mayúsc/minúsc
        usuario = Usuario.objects.filter(email__iexact=email).first()
        if not usuario:
            raise serializers.ValidationError("Credenciales inválidas")

        # Activo
        if not usuario.is_active:
            raise serializers.ValidationError("La cuenta está inactiva")

        # Password ok
        if not check_password(password, usuario.password_hash):
            raise serializers.ValidationError("Credenciales inválidas")

        # Generamos tokens
        refresh = RefreshToken.for_user(usuario)
        access = str(refresh.access_token)

        return {
            "access": access,
            "refresh": str(refresh),
            "usuario": {
                "id": usuario.id,
                "nombre": usuario.nombre,
                "apellido": usuario.apellido,
                "email": usuario.email,
                "is_admin": usuario.is_admin,
                "token": usuario.token,  # para endpoints admin con X-ADMIN-TOKEN 
            },
        }


# =========================
#  Serializers "Configuración de cuenta"
#  (para /api/usuarios/me/*)
# =========================

class MeSerializer(serializers.ModelSerializer):
    """Datos básicos del usuario autenticado (solo lectura)."""
    class Meta:
        model = Usuario
        fields = ["id", "nombre", "apellido", "email", "is_admin", "is_active", "creado", "actualizado"]
        read_only_fields = fields


class UpdateEmailSerializer(serializers.Serializer):
    """Cambiar email: pide contraseña actual como confirmación."""
    new_email = serializers.EmailField()
    current_password = serializers.CharField()

    def validate(self, attrs):
        user: Usuario = self.context["user"]

        # Validar contraseña actual
        if not check_password(attrs["current_password"], user.password_hash):
            raise serializers.ValidationError({"current_password": "La contraseña actual no es correcta."})

        # Unicidad de email
        new_email = attrs["new_email"].strip()
        if Usuario.objects.filter(email__iexact=new_email).exclude(id=user.id).exists():
            raise serializers.ValidationError({"new_email": "Este email ya está en uso."})

        attrs["new_email"] = new_email
        return attrs


class UpdatePasswordSerializer(serializers.Serializer):
    """Cambiar contraseña: actual + nueva (x2)."""
    current_password = serializers.CharField()
    new_password1 = serializers.CharField(min_length=6)
    new_password2 = serializers.CharField(min_length=6)

    def validate(self, attrs):
        user: Usuario = self.context["user"]

        if not check_password(attrs["current_password"], user.password_hash):
            raise serializers.ValidationError({"current_password": "La contraseña actual no es correcta."})

        if attrs["new_password1"] != attrs["new_password2"]:
            raise serializers.ValidationError({"new_password2": "Las contraseñas nuevas no coinciden."})

        if attrs["new_password1"] == attrs["current_password"]:
            raise serializers.ValidationError({"new_password1": "La nueva no puede ser igual a la actual."})

        return attrs

    def save(self, **kwargs):
        user: Usuario = self.context["user"]
        user.password_hash = make_password(self.validated_data["new_password1"])
        user.save()
        return user


# --- Registro de usuarios (NO admin) ---
class RegistroUsuarioSerializer(serializers.Serializer):
    nombre = serializers.CharField(max_length=100)
    apellido = serializers.CharField(max_length=100, required=False, allow_blank=True)
    email = serializers.EmailField()
    password1 = serializers.CharField(min_length=6, write_only=True)
    password2 = serializers.CharField(min_length=6, write_only=True)

    def validate_email(self, value):
        if Usuario.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Ya existe un usuario con ese email.")
        return value.strip()

    def validate(self, attrs):
        if attrs["password1"] != attrs["password2"]:
            raise serializers.ValidationError({"password2": "Las contraseñas no coinciden."})
        return attrs

    def create(self, validated_data):
        # Forzar NO admin
        user = Usuario(
            nombre=validated_data.get("nombre").strip(),
            apellido=validated_data.get("apellido", "").strip(),
            email=validated_data.get("email").strip(),
            is_admin=False,
            # si hay is_active y default=True, no hace falta setearlo acá.
        )
        from django.contrib.auth.hashers import make_password
        user.password_hash = make_password(validated_data["password1"])
        user.save()
        return user

    def to_representation(self, instance):
        # Lo que muestra tras crear usuario nuevo (sin passwords).
        return {
            "id": instance.id,
            "nombre": instance.nombre,
            "apellido": instance.apellido,
            "email": instance.email,
            "is_admin": instance.is_admin,
            "creado": instance.creado,
        }
