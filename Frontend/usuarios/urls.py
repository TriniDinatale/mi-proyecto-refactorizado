from django.urls import path
from . import views

urlpatterns = [
    # Pantalla de inicio de sesión
    path('login/', views.login_view, name='login'),

    # Pantalla de configuraciones del usuario autenticado
    path('configuraciones/', views.configuraciones_view, name='configuraciones'),

    # Pantalla de registro de nuevos usuarios
    path('registro/', views.registro_view, name='registro'),

    # Pantalla para editar Pilotaje y Apoyo en Tierra
    path('parametros/pilotaje-apoyo/', views.pilotaje_apoyo_view, name='pilotaje-apoyo'),

    # Pantalla para editar Seguro e Intereses
    path("parametros/seguros-intereses/", views.seguros_intereses_view, name="seguros-intereses"),
]
