from django.urls import path
from . import views

urlpatterns = [
    path('panel/', views.panel_view, name='admin_panel'),
]
