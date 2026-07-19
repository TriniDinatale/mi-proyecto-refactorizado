from django.urls import path
from . import views

urlpatterns = [
    path('aeronaves/', views.aeronaves_view, name='aeronaves'),
    path('combustibles/', views.combustibles_view, name='combustibles'),
    path('aceites/', views.aceites_view, name='aceites'),
]