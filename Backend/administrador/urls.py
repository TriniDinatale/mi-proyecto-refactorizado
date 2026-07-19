from django.urls import path
from .views import AdminMetricsView, AdminUsuariosView, AdminUsuarioDetailView

urlpatterns = [
    path('api/admin/metrics/', AdminMetricsView.as_view(), name='admin-metrics'),
    path('api/admin/usuarios/', AdminUsuariosView.as_view(), name='admin-usuarios'),
    path('api/admin/usuarios/<int:pk>/', AdminUsuarioDetailView.as_view(), name='admin-usuario-detalle'),
]
