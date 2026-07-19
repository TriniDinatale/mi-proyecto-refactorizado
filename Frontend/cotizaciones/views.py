from django.shortcuts import render
from rest_framework import viewsets

def dashboard_view(request):
    return render(request, "dashboard.html")

def form_cotizacion_view(request):
    return render (request, "form-cotizacion.html")

def tiempos_view(request):
    return render(request, "tiempos.html")

def productos_view(request):
    return render(request, 'productos.html')

def clientes_view(request):
    return render(request, "clientes.html")

def historial_metricas_view(request):
    return render(request, "met-hist.html")