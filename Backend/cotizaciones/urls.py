from django.urls import path
from .views import TipoProductoListCreate, TipoProductoDetail, TipoDeServicioListCreate, TipoDeServicioDetail, TiemposListCreate, TiemposDetail, PresupuestoListCreate, PresupuestoDetail, ConfirmarFacturacionAPIView, HistorialListCreate, HistorialDetail, HistorialChartData, ClienteListCreate, ClienteDetail, DescargarHistorialExcelView

urlpatterns = [
    # Tipo Productos
    path('api/tipo_productos/', TipoProductoListCreate.as_view(), name='tipo-productos-lista'),
    path('api/tipo_productos/<int:pk>/', TipoProductoDetail.as_view(), name='tipo-producto-detalle'),
    # Tipo Servicios
    path('api/tipo_servicios/', TipoDeServicioListCreate.as_view(), name='tipo-servicios-lista'),
    path('api/tipo_servicios/<int:pk>/', TipoDeServicioDetail.as_view(), name='tipo-servicio-detalle'),
    # Tiempos
    path('api/tiempos/', TiemposListCreate.as_view(), name='tiempos-lista'),
    path('api/tiempos/<int:pk>/', TiemposDetail.as_view(), name='tiempo-detalle'),
    # Presupuesto
    path('api/presupuestos/', PresupuestoListCreate.as_view(), name='presupuestos-lista'),
    path('api/presupuestos/<int:pk>/', PresupuestoDetail.as_view(), name='presupuesto-detalle'),
    path('api/presupuestos/<int:pk>/confirmar_facturacion/', ConfirmarFacturacionAPIView.as_view(), name='confirmar-facturacion'),
    # Historial Facturado
    path('api/historiales/', HistorialListCreate.as_view(), name='historiales-lista'),
    path('api/historiales/<int:pk>', HistorialDetail.as_view(), name='historial-detalle'),
    path('api/historiales/chart/', HistorialChartData.as_view(), name='historiales-chart'),
    # Cliente
    path('api/clientes/', ClienteListCreate.as_view(), name='clientes-lista'),
    path('api/clientes/<int:pk>/', ClienteDetail.as_view(), name='cliente-detalle'),
    # Excel
    path('api/descargar_historial/', DescargarHistorialExcelView.as_view(), name='descargar-historial'),
]
