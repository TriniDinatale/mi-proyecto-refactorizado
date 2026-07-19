
from __future__ import annotations

from datetime import date, datetime, timedelta, time
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from openpyxl import load_workbook

from aeronaves.models import Aeronaves, RendimientoPorHora
from costos_operativos.models import (
    Aceite,
    Combustible,
    CostoOperativo,
    ManoDeObra,
    OtrosParametros,
)
from cotizaciones.models import (
    Cliente,
    HistorialFacturacion,
    Presupuesto,
    Tiempos,
    TipoDeProducto,
    TipoDeServicio,
)


class Command(BaseCommand):
    help = (
        "Importa los datos demo de CotizAir desde la planilla Excel en USD. "
        "Crea/actualiza el usuario demo y carga combustibles, aceites, aeronaves, "
        "costos, clientes y presupuestos respetando la lógica del ORM."
    )

    REQUIRED_SHEETS = [
        "01_USUARIO_DEMO",
        "02_COMBUSTIBLES",
        "03_ACEITES",
        "04_AERONAVES",
        "05_RENDIMIENTOS",
        "06_MANO_DE_OBRA",
        "07_OTROS_PARAMETROS",
        "08_TIEMPOS",
        "09_TIPOS_PRODUCTO",
        "10_TIPOS_SERVICIO",
        "11_COSTOS_OPERATIVOS",
        "12_CLIENTES",
        "13_TRABAJOS_INPUT",
    ]

    def add_arguments(self, parser):
        parser.add_argument(
            "excel_path",
            type=str,
            help="Ruta al archivo .xlsx con los datos demo.",
        )
        parser.add_argument(
            "--email",
            dest="email",
            default=None,
            help="Email del usuario a importar. Si no se pasa, se toma de 01_USUARIO_DEMO.",
        )
        parser.add_argument(
            "--password",
            dest="password",
            default=None,
            help="Password a asignar al usuario demo. Si no se pasa, se toma de 01_USUARIO_DEMO.",
        )
        parser.add_argument(
            "--no-reset",
            action="store_true",
            help=(
                "No borra los datos previos del usuario antes de importar. "
                "Por defecto, el comando limpia los datos del usuario para evitar duplicados."
            ),
        )

    def handle(self, *args, **options):
        excel_path = Path(options["excel_path"]).expanduser().resolve()
        if not excel_path.exists():
            raise CommandError(f"No existe el archivo Excel: {excel_path}")

        try:
            wb = load_workbook(excel_path, data_only=True)
        except Exception as exc:
            raise CommandError(f"No se pudo abrir el Excel: {exc}") from exc

        missing = [sheet for sheet in self.REQUIRED_SHEETS if sheet not in wb.sheetnames]
        if missing:
            raise CommandError(f"Faltan hojas requeridas en el Excel: {', '.join(missing)}")

        user_data = self._read_user_sheet(wb["01_USUARIO_DEMO"])
        email = options["email"] or self._clean_text(user_data.get("email"))
        if not email:
            raise CommandError("No se encontró un email válido en 01_USUARIO_DEMO ni en --email.")

        raw_password = options["password"] or user_data.get("password (texto plano)") or user_data.get("password")
        nombre = self._clean_text(user_data.get("nombre")) or "AgroDemo"
        apellido = self._clean_text(user_data.get("apellido")) or "CotizAir"
        is_admin = self._to_bool(user_data.get("is_admin"), default=False)
        reset = not bool(options["no_reset"])

        User = get_user_model()

        with transaction.atomic():
            user, created = User.objects.get_or_create(
                email=email,
                defaults={
                    "nombre": nombre,
                    "apellido": apellido,
                    "is_admin": is_admin,
                    "is_active": True,
                },
            )

            user.nombre = nombre
            user.apellido = apellido
            user.is_admin = is_admin
            user.is_active = True
            if raw_password:
                user.set_password(str(raw_password))
            user.save()

            if reset:
                self._reset_user_data(user)

            self.stdout.write(self.style.WARNING(
                "Importando datos demo con reseteo previo..." if reset else "Importando datos demo sin borrar datos previos..."
            ))

            counts: dict[str, int] = {
                "combustibles": 0,
                "aceites": 0,
                "mano_de_obra": 0,
                "otros_parametros": 0,
                "tiempos": 0,
                "tipos_producto": 0,
                "tipos_servicio": 0,
                "aeronaves": 0,
                "rendimientos": 0,
                "costos_operativos": 0,
                "clientes": 0,
                "presupuestos": 0,
                "historiales": 0,
            }

            counts["tipos_servicio"] = self._import_tipos_servicio(wb["10_TIPOS_SERVICIO"])
            counts["combustibles"] = self._import_combustibles(wb["02_COMBUSTIBLES"], user, email)
            counts["aceites"] = self._import_aceites(wb["03_ACEITES"], user, email)
            counts["mano_de_obra"] = self._import_mano_de_obra(wb["06_MANO_DE_OBRA"], user, email)
            counts["otros_parametros"] = self._import_otros_parametros(wb["07_OTROS_PARAMETROS"], user, email)
            counts["tiempos"] = self._import_tiempos(wb["08_TIEMPOS"], user, email)
            counts["tipos_producto"] = self._import_tipos_producto(wb["09_TIPOS_PRODUCTO"], user, email)
            counts["aeronaves"] = self._import_aeronaves(wb["04_AERONAVES"], user, email)
            counts["rendimientos"] = self._import_rendimientos(wb["05_RENDIMIENTOS"], user, email)
            counts["costos_operativos"] = self._import_costos_operativos(wb["11_COSTOS_OPERATIVOS"], user)
            counts["clientes"] = self._import_clientes(wb["12_CLIENTES"], user, email)
            presupuestos, historiales = self._import_presupuestos(wb["13_TRABAJOS_INPUT"], user, email)
            counts["presupuestos"] = presupuestos
            counts["historiales"] = historiales

        self.stdout.write(self.style.SUCCESS("Importación finalizada correctamente."))
        self.stdout.write(f"Usuario demo: {user.email} (id={user.pk})")
        for key, value in counts.items():
            self.stdout.write(f"- {key}: {value}")
        if created:
            self.stdout.write(self.style.SUCCESS("El usuario demo fue creado."))
        else:
            self.stdout.write(self.style.WARNING("El usuario demo ya existía y fue actualizado."))

    # ---------- Lectura / normalización ----------

    def _sheet_rows(self, ws):
        headers = [self._clean_text(cell.value) for cell in ws[1]]
        rows = []
        for raw_row in ws.iter_rows(min_row=2, values_only=True):
            if all(value is None or str(value).strip() == "" for value in raw_row):
                continue
            row = {headers[i]: raw_row[i] for i in range(len(headers)) if headers[i]}
            rows.append(row)
        return rows

    def _read_user_sheet(self, ws):
        data = {}
        for row in self._sheet_rows(ws):
            field = self._clean_text(row.get("Campo"))
            value = row.get("Valor")
            if field:
                data[field.lower()] = value
        return data

    def _clean_text(self, value: Any) -> str:
        if value is None:
            return ""
        return str(value).strip()

    def _to_decimal(self, value: Any, default: str = "0") -> Decimal:
        if value is None or value == "":
            return Decimal(default)
        if isinstance(value, Decimal):
            return value
        try:
            return Decimal(str(value).strip())
        except (InvalidOperation, ValueError, TypeError):
            return Decimal(default)

    def _to_bool(self, value: Any, default: bool = False) -> bool:
        if value is None:
            return default
        if isinstance(value, bool):
            return value
        text = str(value).strip().lower()
        if text in {"1", "true", "t", "yes", "y", "si", "sí"}:
            return True
        if text in {"0", "false", "f", "no", "n"}:
            return False
        return default

    def _to_date(self, value: Any) -> date | None:
        if value in (None, ""):
            return None
        if isinstance(value, datetime):
            return value.date()
        if isinstance(value, date):
            return value
        text = str(value).strip()
        for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%Y/%m/%d"):
            try:
                return datetime.strptime(text, fmt).date()
            except ValueError:
                continue
        return None

    def _matches_email(self, row: dict[str, Any], email: str) -> bool:
        row_email = self._clean_text(row.get("created_by_email"))
        return (not row_email) or (row_email.lower() == email.lower())

    def _normalize_percent(self, value: Any, field_name: str) -> Decimal:
        dec = self._to_decimal(value)
        if dec > 0 and dec <= 1:
            normalized = dec * Decimal("100")
            self.stdout.write(self.style.WARNING(
                f"{field_name}: se detectó valor fraccional {dec}; se normaliza a {normalized}% "
                "porque el modelo usa 5.00 = 5%."
            ))
            return normalized
        return dec

    def _get_or_fail(self, model, **filters):
        obj = model.objects.filter(**filters).first()
        if not obj:
            detail = ", ".join(f"{k}={v}" for k, v in filters.items())
            raise CommandError(f"No se encontró {model.__name__} con {detail}")
        return obj

    def _user_lookup(self, model, user, name: str, field_name: str = "nombre"):
        query = {"created_by": user, field_name: name}
        obj = model.objects.filter(**query).first()
        if obj:
            return obj
        query_global = {f"{field_name}": name, "created_by__isnull": True}
        return model.objects.filter(**query_global).first()

    # ---------- Reset ----------

    def _reset_user_data(self, user):
        HistorialFacturacion.objects.filter(created_by=user).delete()
        Presupuesto.objects.filter(created_by=user).delete()
        Cliente.objects.filter(created_by=user).delete()
        CostoOperativo.objects.filter(aeronave__created_by=user).delete()
        RendimientoPorHora.objects.filter(aeronave__created_by=user).delete()
        Aeronaves.objects.filter(created_by=user).delete()
        Combustible.objects.filter(created_by=user).delete()
        Aceite.objects.filter(created_by=user).delete()
        ManoDeObra.objects.filter(created_by=user).delete()
        OtrosParametros.objects.filter(created_by=user).delete()
        Tiempos.objects.filter(created_by=user).delete()
        TipoDeProducto.objects.filter(created_by=user).delete()

    # ---------- Importadores ----------

    def _import_combustibles(self, ws, user, email: str) -> int:
        count = 0
        for row in self._sheet_rows(ws):
            if not self._matches_email(row, email):
                continue
            nombre = self._clean_text(row.get("nombre"))
            if not nombre:
                continue
            Combustible.objects.update_or_create(
                created_by=user,
                nombre=nombre,
                defaults={
                    "tipo": self._clean_text(row.get("tipo")) or "SIN_TIPO",
                    "precio": self._to_decimal(row.get("precio_USD_por_litro")),
                    "vigente_desde": self._to_date(row.get("vigente_desde")),
                },
            )
            count += 1
        return count

    def _import_aceites(self, ws, user, email: str) -> int:
        count = 0
        for row in self._sheet_rows(ws):
            if not self._matches_email(row, email):
                continue
            nombre = self._clean_text(row.get("nombre"))
            if not nombre:
                continue
            Aceite.objects.update_or_create(
                created_by=user,
                nombre=nombre,
                defaults={
                    "tipo": self._clean_text(row.get("tipo")) or "SIN_TIPO",
                    "precio": self._to_decimal(row.get("precio_USD_por_litro")),
                    "vigente_desde": self._to_date(row.get("vigente_desde")),
                },
            )
            count += 1
        return count

    def _import_mano_de_obra(self, ws, user, email: str) -> int:
        count = 0
        for row in self._sheet_rows(ws):
            if not self._matches_email(row, email):
                continue
            nombre = self._clean_text(row.get("nombre"))
            if not nombre:
                continue
            ManoDeObra.objects.update_or_create(
                created_by=user,
                nombre=nombre,
                defaults={
                    "importe": self._to_decimal(row.get("importe")),
                },
            )
            count += 1
        return count

    def _import_otros_parametros(self, ws, user, email: str) -> int:
        count = 0
        for row in self._sheet_rows(ws):
            if not self._matches_email(row, email):
                continue
            nombre = self._clean_text(row.get("nombre"))
            if not nombre:
                continue
            OtrosParametros.objects.update_or_create(
                created_by=user,
                nombre=nombre,
                defaults={
                    "porcentaje": self._normalize_percent(row.get("porcentaje"), nombre),
                },
            )
            count += 1
        return count

    def _import_tiempos(self, ws, user, email: str) -> int:
        count = 0
        for row in self._sheet_rows(ws):
            if not self._matches_email(row, email):
                continue
            nombre = self._clean_text(row.get("nombre_de_medicion"))
            if not nombre:
                continue
            Tiempos.objects.update_or_create(
                created_by=user,
                nombre_de_medición=nombre,
                defaults={
                    "carga": self._to_decimal(row.get("carga_min")),
                    "rodaje": self._to_decimal(row.get("rodaje_min")),
                    "viraje": self._to_decimal(row.get("viraje_min")),
                },
            )
            count += 1
        return count

    def _import_tipos_producto(self, ws, user, email: str) -> int:
        count = 0
        for row in self._sheet_rows(ws):
            if not self._matches_email(row, email):
                continue
            nombre = self._clean_text(row.get("nombre"))
            if not nombre:
                continue
            TipoDeProducto.objects.update_or_create(
                created_by=user,
                nombre=nombre,
                defaults={
                    "peso_hectolitrico": self._to_decimal(row.get("peso_hectolitrico")),
                },
            )
            count += 1
        return count

    def _import_tipos_servicio(self, ws) -> int:
        count = 0
        for row in self._sheet_rows(ws):
            nombre = self._clean_text(row.get("nombre"))
            if not nombre:
                continue
            TipoDeServicio.objects.update_or_create(nombre=nombre)
            count += 1
        return count

    def _import_aeronaves(self, ws, user, email: str) -> int:
        count = 0
        for row in self._sheet_rows(ws):
            if not self._matches_email(row, email):
                continue
            nombre = self._clean_text(row.get("nombre"))
            if not nombre:
                continue

            combustible = self._user_lookup(
                Combustible,
                user,
                self._clean_text(row.get("tipo_de_combustible_nombre")),
            )
            aceite = self._user_lookup(
                Aceite,
                user,
                self._clean_text(row.get("tipo_de_aceite_nombre")),
            )

            Aeronaves.objects.update_or_create(
                created_by=user,
                nombre=nombre,
                defaults={
                    "tipo_de_combustible": combustible,
                    "tipo_de_aceite": aceite,
                    "consumo_de_combustible": self._to_decimal(row.get("consumo_combustible_L_h")),
                    "consumo_de_aceite_y_recambio": self._to_decimal(row.get("consumo_aceite_L_h")),
                    "revision_100horas_y_repuestos": self._to_decimal(row.get("revision_100h_y_repuestos_USD")),
                    "tiempo_revision_del_motor": self._to_decimal(row.get("tiempo_rev_motor_h")),
                    "costo_revision_del_motor": self._to_decimal(row.get("costo_rev_motor_USD")),
                    "tiempo_revision_helice": self._to_decimal(row.get("tiempo_rev_helice_h")),
                    "costo_revision_helice": self._to_decimal(row.get("costo_rev_helice_USD")),
                    "horas_voladas_anuales": self._to_decimal(row.get("horas_voladas_anuales_h")),
                    "valor_aeronave": self._to_decimal(row.get("valor_aeronave_USD")),
                    "volumen_tolva": self._to_decimal(row.get("volumen_tolva_L")),
                    "franja_de_cobertura": self._to_decimal(row.get("franja_cobertura_m")),
                    "velocidad_de_trabajo": self._to_decimal(row.get("velocidad_trabajo_km_h")),
                },
            )
            count += 1
        return count

    def _import_rendimientos(self, ws, user, email: str) -> int:
        count = 0
        for row in self._sheet_rows(ws):
            if not self._matches_email(row, email):
                continue
            aeronave_nombre = self._clean_text(row.get("aeronave_nombre"))
            nombre = self._clean_text(row.get("nombre"))
            if not aeronave_nombre or not nombre:
                continue
            aeronave = self._get_or_fail(Aeronaves, created_by=user, nombre=aeronave_nombre)
            RendimientoPorHora.objects.update_or_create(
                aeronave=aeronave,
                nombre=nombre,
                defaults={
                    "valor": self._to_decimal(row.get("valor")),
                },
            )
            count += 1
        return count

    def _import_costos_operativos(self, ws, user) -> int:
        count = 0
        for row in self._sheet_rows(ws):
            aeronave_nombre = self._clean_text(row.get("aeronave_nombre"))
            if not aeronave_nombre:
                continue
            aeronave = self._get_or_fail(Aeronaves, created_by=user, nombre=aeronave_nombre)

            combustible_nombre = self._clean_text(row.get("combustible_nombre"))
            aceite_nombre = self._clean_text(row.get("aceite_nombre"))
            combustible = self._user_lookup(Combustible, user, combustible_nombre) if combustible_nombre else None
            aceite = self._user_lookup(Aceite, user, aceite_nombre) if aceite_nombre else None

            costo = CostoOperativo.actual_para(aeronave) or CostoOperativo(aeronave=aeronave)
            costo.aeronave = aeronave
            costo.combustible_item = combustible
            costo.aceite_item = aceite
            costo.mano_de_obra = self._to_decimal(row.get("mano_de_obra_USD_h"))
            costo.repuestos = self._to_decimal(row.get("repuestos_USD_h"))
            costo.intereses_sobre_capital = self._to_decimal(row.get("intereses_sobre_capital_USD_h"))
            costo.seguro_anual = self._to_decimal(row.get("seguro_anual_USD_h"))
            costo.costo_pilotaje = self._to_decimal(row.get("costo_pilotaje_USD_h"))
            costo.is_activo = True
            costo.save()
            count += 1
        return count

    def _import_clientes(self, ws, user, email: str) -> int:
        count = 0
        for row in self._sheet_rows(ws):
            if not self._matches_email(row, email):
                continue
            nombre = self._clean_text(row.get("nombre"))
            if not nombre:
                continue
            localidad = self._clean_text(row.get("localidad"))
            nota = self._clean_text(row.get("nota_opcional"))
            if localidad and nota:
                nota_final = f"Localidad: {localidad}. {nota}"
            elif localidad:
                nota_final = f"Localidad: {localidad}."
            else:
                nota_final = nota or None

            Cliente.objects.update_or_create(
                created_by=user,
                nombre=nombre,
                defaults={
                    "has": self._to_decimal(row.get("has_referencia")),
                    "metros": self._to_decimal(row.get("metros_referencia")),
                    "distancia_lote": self._to_decimal(row.get("distancia_lote_km")),
                    "nota_opcional": nota_final,
                },
            )
            count += 1
        return count

    def _import_presupuestos(self, ws, user, email: str) -> tuple[int, int]:
        presupuestos = 0
        historiales = 0
        rows = sorted(self._sheet_rows(ws), key=lambda r: self._to_decimal(r.get("job_id"), default="0"))
        today = date.today()

        for row in rows:
            if not self._matches_email(row, email):
                continue

            nombre_cliente = self._clean_text(row.get("nombre_cliente"))
            tipo_servicio_nombre = self._clean_text(row.get("tipo_servicio"))
            tipo_producto_nombre = self._clean_text(row.get("tipo_producto"))
            aeronave_nombre = self._clean_text(row.get("aeronave_nombre"))
            tiempos_nombre = self._clean_text(row.get("tiempos_medicion"))

            if not all([nombre_cliente, tipo_servicio_nombre, tipo_producto_nombre, aeronave_nombre, tiempos_nombre]):
                continue

            tipo_servicio = self._get_or_fail(TipoDeServicio, nombre=tipo_servicio_nombre)
            tipo_producto = self._get_or_fail(TipoDeProducto, created_by=user, nombre=tipo_producto_nombre)
            aeronave = self._get_or_fail(Aeronaves, created_by=user, nombre=aeronave_nombre)
            tiempos = self._get_or_fail(Tiempos, created_by=user, nombre_de_medición=tiempos_nombre)
            costo_activo = CostoOperativo.actual_para(aeronave)
            if not costo_activo:
                raise CommandError(f"La aeronave {aeronave.nombre} no tiene costo operativo activo.")

            cliente, _ = Cliente.objects.get_or_create(
                created_by=user,
                nombre=nombre_cliente,
                defaults={
                    "has": self._to_decimal(row.get("has")),
                    "metros": self._to_decimal(row.get("metros")),
                    "distancia_lote": self._to_decimal(row.get("distancia_lote_km")),
                    "nota_opcional": (
                        f"Localidad: {self._clean_text(row.get('localidad_ref'))}."
                        if self._clean_text(row.get("localidad_ref")) else None
                    ),
                },
            )

            presupuesto = Presupuesto.objects.create(
                created_by=user,
                nombre_cliente=nombre_cliente,
                tipo_producto=tipo_producto,
                tipo_servicio=tipo_servicio,
                has=self._to_decimal(row.get("has")),
                metros=self._to_decimal(row.get("metros")),
                distancia_lote=self._to_decimal(row.get("distancia_lote_km")),
                aeronave=aeronave,
                velocidad=aeronave.velocidad_de_trabajo,
                franja=aeronave.franja_de_cobertura,
                kg_ha=self._to_decimal(row.get("kg_ha (o L/ha)"), default="1"),
                volumen_tolva=aeronave.volumen_tolva,
                tiempos=tiempos,
                ferry_base_a_pista=self._to_decimal(row.get("ferry_base_a_pista_km")),
                costo_operativo_por_hora=costo_activo.total,
                apoyo_tierra=self._to_decimal(row.get("apoyo_tierra_USD_h")),
                pilotaje=self._to_decimal(row.get("pilotaje_USD_ha")),
                tarifa_ofrecida=self._to_decimal(row.get("tarifa_ofrecida_USD_ha (opcional)")) if row.get("tarifa_ofrecida_USD_ha (opcional)") not in (None, "") else None,
                comentario_opcional=self._clean_text(row.get("comentario_opcional")) or "S/C",
            )
            presupuestos += 1

            fecha_real = self._to_date(row.get("fecha_trabajo_realizado (opcional)"))
            if fecha_real:
                fecha_presupuesto = fecha_real if fecha_real >= today else fecha_real - timedelta(days=1)
                Presupuesto.objects.filter(pk=presupuesto.pk).update(fecha=fecha_presupuesto)
                presupuesto.refresh_from_db(fields=["fecha"])
                presupuesto.fecha_trabajo_realizado = fecha_real
                presupuesto.save()

                if presupuesto.tarifa_ofrecida and presupuesto.tarifa_ofrecida > 0:
                    presupuesto.confirmar_facturacion()
                    historial = HistorialFacturacion.objects.filter(
                        presupuesto=presupuesto,
                        created_by=user,
                    ).order_by("-id").first()
                    if historial:
                        fecha_hist = timezone.make_aware(
                            datetime.combine(fecha_real, time(hour=12, minute=0))
                        )
                        HistorialFacturacion.objects.filter(pk=historial.pk).update(fecha=fecha_hist)
                    historiales += 1

            # Silenciar variable no usada y mantener el vínculo lógico en la demo
            _ = cliente

        return presupuestos, historiales
