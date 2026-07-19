from django.urls import path
from . import views

urlpatterns = [
    path('dashboard/', views.dashboard_view, name='dashboard'),
    path('nueva-cotizacion/', views.form_cotizacion_view, name='nueva-cotizacion'),
    path('tiempos/', views.tiempos_view, name='gestion_tiempos'),
    path('productos/', views.productos_view, name='gestion_productos'),
    path('clientes/', views.clientes_view, name='gestion_clientes'),
    path('historiales-metricas/', views.historial_metricas_view, name='historiales-metricas')
]