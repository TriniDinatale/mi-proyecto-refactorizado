from django.contrib import admin
from .models import CostoOperativo, Combustible, Aceite, ManoDeObra, OtrosParametros

@admin.register(CostoOperativo)
class CostoOperativoAdmin(admin.ModelAdmin):
    list_display = ("id", "aeronave", "total", "creado_en")
    list_filter = ("aeronave",)
    readonly_fields = ("combustible", "aceite", "reservas_revision_motor",
                       "reservas_revision_helice", "amortizacion", "total",
                       "creado_en", "actualizado_en")

admin.site.register(Combustible)
admin.site.register(Aceite)
admin.site.register(ManoDeObra)
admin.site.register(OtrosParametros)
