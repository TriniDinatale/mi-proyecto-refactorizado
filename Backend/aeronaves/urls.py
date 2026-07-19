from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    AeronavesViewSet,
    RendimientoPorHoraViewSet,
)

router = DefaultRouter()
router.register(r'aeronaves', AeronavesViewSet, basename='aeronaves')
router.register(r'rendimientos', RendimientoPorHoraViewSet, basename='rendimientos')

urlpatterns = [
    path('', include(router.urls)),
]
