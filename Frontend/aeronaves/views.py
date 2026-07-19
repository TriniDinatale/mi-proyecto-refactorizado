from django.shortcuts import render

# Create your views here.
def aeronaves_view(request):
    return render(request, "aeronaves.html")

def combustibles_view(request):
    return render(request, 'combustibles.html')

def aceites_view(request):
    return render(request, 'aceites.html')
