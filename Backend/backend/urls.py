from django.contrib import admin
from django.urls import path, include
from usuarios.views import (
    ListaYCreaUsuario,
    DetalleUsuario,
    LoginView,
    MeView,
    UpdateEmailView,
    UpdatePasswordView,
    RegistroUsuarioView,
)

urlpatterns = [
    path('admin/', admin.site.urls),

    # Usuarios (CRUD general)
    path('api/usuarios/', ListaYCreaUsuario.as_view(), name='usuarios-lista'),
    path('api/usuarios/<int:pk>/', DetalleUsuario.as_view(), name='usuario-detalle'),

    # Login
    path('api/login/', LoginView.as_view(), name='login'),

    # === Configuraciones de cuenta (usuario autenticado con JWT) ===
    path('api/usuarios/me/', MeView.as_view(), name='usuarios-me'),
    path('api/usuarios/me/email/', UpdateEmailView.as_view(), name='usuarios-me-email'),
    path('api/usuarios/me/password/', UpdatePasswordView.as_view(), name='usuarios-me-password'),

    # === Resto de apps ===
    path('api/', include('costos_operativos.urls')),
    path('', include('cotizaciones.urls')),
    path('api/', include('aeronaves.urls')),
    path('administrador/', include('administrador.urls')),
    path('api/registro/', RegistroUsuarioView.as_view(), name='registro'),
]
