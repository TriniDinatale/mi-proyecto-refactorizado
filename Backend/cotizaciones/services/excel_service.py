from openpyxl import Workbook
from ..serializers import HistorialSerializers

EXCLUDED_FIELDS = ["created_by", "presupuesto", "id"]
NUMERIC_FIELDS = ["has", "distancia_lote","costo_h_trabajo","total_hs_trabajo","tarifa_sug","tarifa_of","facturacion_final"]

def generar_historial_excel(queryset):
    wb = Workbook()
    ws = wb.active
    ws.title = "Historial de Facturación"

    serializer = HistorialSerializers(queryset, many=True)
    data = serializer.data
    if not data:
        return wb
    
    # encabezados en el excel
    campos = [
        key
        for key in data[0].keys()
        if key not in EXCLUDED_FIELDS
    ]
    ws.append(campos)

    # datos
    for row in data:
        fila = []
        for key, value in row.items():
            if key in EXCLUDED_FIELDS:
                continue
            if key in NUMERIC_FIELDS and value is not None:
                try:
                    value = float(value)
                except:
                    pass
            fila.append(value)

        ws.append(fila)

    return wb