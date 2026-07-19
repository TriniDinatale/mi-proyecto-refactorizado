from django.shortcuts import render

# === Pantalla de inicio de sesión ===
def login_view(request):
    return render(request, "login.html")

# === Pantalla de configuraciones del usuario ===
def configuraciones_view(request):
    return render(request, "configuracion.html")

# === Pantalla de registro de nuevos usuarios ===
def registro_view(request):
    return render(request, "registro.html")

# === Pantalla para editar Pilotaje y Apoyo en Tierra ===
def pilotaje_apoyo_view(request):
    return render(request, "pilotaje_apoyo.html")

# === Pantalla para editar Seguro e Intereses ===
def seguros_intereses_view(request):
    return render(request, "seguros_intereses.html")
