from django.db import models
import secrets
from django.contrib.auth.hashers import make_password, check_password

class Usuario(models.Model):
    """
    Modelo de usuario propio (no hereda de AbstractBaseUser).
    Le agregamos atributos y propiedades mínimas para jugar bien con
    SimpleJWT y algunas funciones de Django Auth.
    """

    # ==== Compatibilidad con Django Auth / SimpleJWT ====
    # SimpleJWT consulta esto al importar sus serializers
    USERNAME_FIELD = "email"
    # Si en el futuro necesitás crear superusuarios por manage.py, acá podrías
    # listar otros campos requeridos. Por ahora lo dejamos vacío porque no usamos
    # el flujo estándar de createsuperuser.
    REQUIRED_FIELDS = []

    nombre = models.CharField(max_length=100)
    apellido = models.CharField(max_length=100, blank=True)
    email = models.EmailField(unique=True)

    # Guardar SIEMPRE hash, nunca texto plano
    password_hash = models.CharField(max_length=128)

    # Flags básicos
    is_admin = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    # Token propio por usuario (autogenerado)
    token = models.CharField(max_length=40, unique=True, editable=False)

    creado = models.DateTimeField(auto_now_add=True)
    actualizado = models.DateTimeField(auto_now=True)

    # ===== Helpers de password =====
    def set_password(self, raw_password: str) -> None:
        self.password_hash = make_password(raw_password)

    def check_password(self, raw_password: str) -> bool:
        return check_password(raw_password, self.password_hash)

    # ===== Compat: propiedades y métodos tipo "User" =====
    @property
    def is_staff(self) -> bool:
        """Para compatibilidad con el admin de Django (si alguna vez lo usás)."""
        return bool(self.is_admin)

    def get_full_name(self) -> str:
        return f"{self.nombre} {self.apellido}".strip()

    def get_short_name(self) -> str:
        return self.nombre or (self.email.split("@")[0] if self.email else "")

    # Estos dos normalmente los provee AbstractBaseUser.
    @property
    def is_authenticated(self) -> bool:  # para que request.user.is_authenticated no explote
        return True

    @property
    def is_anonymous(self) -> bool:
        return False

    # Permisos simples (si algún check los invoca)
    def has_perm(self, perm, obj=None) -> bool:
        return bool(self.is_admin)

    def has_module_perms(self, app_label) -> bool:
        return bool(self.is_admin)

    # ===== Token autogenerado =====
    def save(self, *args, **kwargs):
        if not self.token:
            self.token = secrets.token_hex(20)  # 40 chars
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.nombre} ({self.email})"
