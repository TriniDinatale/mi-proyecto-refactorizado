from django.urls import path, include
from django.http import JsonResponse
from rest_framework.routers import DefaultRouter

from .views import (
    CostoOperativoListCreate,
    CostoOperativoDetail,
    CombustibleViewSet,
    AceiteViewSet,
    ManoDeObraViewSet,
    OtrosParametrosViewSet,
    ManoDeObraParametrosView,
    SegurosInteresesParametrosView,  
)

def ping(_request):
    return JsonResponse({"ok": True, "app": "costos_operativos"})

# Router para los catálogos (CRUD)
router = DefaultRouter()
router.register(r'combustibles', CombustibleViewSet, basename='combustible')
router.register(r'aceites', AceiteViewSet, basename='aceite')
router.register(r'mano-de-obra', ManoDeObraViewSet, basename='mano-de-obra')
router.register(r'otros-parametros', OtrosParametrosViewSet, basename='otros-parametros')

urlpatterns = [
    path("costos-operativos/ping/", ping, name="costos_operativos_ping"),

    # Endpoints de CostoOperativo (List y Detail con generics)
    path("costos-operativos/", CostoOperativoListCreate.as_view(), name="costooperativo-list-create"),
    path("costos-operativos/<int:pk>/", CostoOperativoDetail.as_view(), name="costooperativo-detail"),

    # Parámetros de mano de obra (Pilotaje/Apoyo)
    path("costos/parametros/mano-obra/", ManoDeObraParametrosView.as_view(), name="mano-obra-parametros"),

    # Parámetros de seguros e intereses (porcentajes)
    path("costos/parametros/seguros-intereses/", SegurosInteresesParametrosView.as_view(), name="seguros-intereses"),

    # Incluye los endpoints generados por el router
    path("", include(router.urls)),
]
