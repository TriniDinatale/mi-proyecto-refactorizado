// === Config ===
const API_BASE = window.COTIZAIR_CONFIG?.API_BASE_URL || "http://127.0.0.1:8000";

function getAccessToken() {
  return localStorage.getItem("access") || "";
}

function apiHeaders() {
  const h = { "Content-Type": "application/json" };
  const t = getAccessToken();
  if (t) h["Authorization"] = "Bearer " + t;
  return h;
}

// === UI helpers ===
function setMsg(text, type = "info") {
  const el = document.getElementById("msg");
  if (!el) return;
  el.className = `alert alert-${type}`;
  el.textContent = text;
  el.classList.remove("d-none");
}

function clearMsg() {
  const el = document.getElementById("msg");
  if (!el) return;
  el.className = "alert d-none";
  el.textContent = "";
}

function setLoading(loading) {
  const btn = document.getElementById("btnGuardar");
  if (!btn) return;
  btn.disabled = !!loading;
  btn.innerHTML = loading
    ? `<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span> Guardando...`
    : `<i class="bi bi-check2-circle"></i> Guardar cambios`;
}

// Normaliza coma/punto y devuelve string con 2 decimales (apto para DRF Decimal).
// Para porcentajes: 5.00 = 5% (permitimos >= 0).
function normalizePercent(value) {
  if (value === "" || value === null || value === undefined) return "";
  const s = String(value).replace(",", ".");
  const n = Number(s);
  if (Number.isNaN(n) || n < 0) return null;
  return n.toFixed(2);
}

// === Data I/O ===
async function cargarValores() {
  try {
    const res = await fetch(`${API_BASE}/api/costos/parametros/seguros-intereses/`, {
      headers: apiHeaders(),
    });
    const data = await res.json().catch(() => ({}));

    if (res.status === 401) {
      setMsg("No autorizado. Iniciá sesión para editar estos parámetros.", "warning");
      return;
    }
    if (!res.ok) {
      setMsg("No se pudieron cargar los valores.", "danger");
      return;
    }

    // data.valores = { InteresSobreElCapital: "5.00", SeguroAnual: "5.00" }
    const v = data?.valores || {};
    const inpI = document.getElementById("inpInteres");
    const inpS = document.getElementById("inpSeguro");

    if (inpI) inpI.value = v.InteresSobreElCapital ?? "";
    if (inpS) inpS.value = v.SeguroAnual ?? "";
  } catch (e) {
    console.error(e);
    setMsg("Error de conexión al cargar valores.", "danger");
  }
}

async function guardarCambios(e) {
  e.preventDefault();
  clearMsg();

  const iRaw = document.getElementById("inpInteres").value;
  const sRaw = document.getElementById("inpSeguro").value;

  let InteresSobreElCapital = normalizePercent(iRaw);
  let SeguroAnual = normalizePercent(sRaw);

  if (InteresSobreElCapital === "" || SeguroAnual === "") {
    setMsg("Completá ambos porcentajes.", "warning");
    return;
  }
  if (InteresSobreElCapital === null || SeguroAnual === null) {
    setMsg("Ingresá porcentajes válidos (números ≥ 0, con punto o coma).", "warning");
    return;
  }

  const payload = { InteresSobreElCapital, SeguroAnual };

  try {
    setLoading(true);
    const res = await fetch(`${API_BASE}/api/costos/parametros/seguros-intereses/`, {
      method: "PATCH",
      headers: apiHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));

    if (res.status === 401) {
      setMsg("Sesión expirada o no autorizada. Volvé a iniciar sesión.", "warning");
      return;
    }
    if (!res.ok) {
      setMsg("No se pudieron guardar los cambios.", "danger");
      return;
    }

    setMsg("Parámetros actualizados correctamente.", "success");
    await cargarValores();
  } catch (e) {
    console.error(e);
    setMsg("Error de conexión al guardar.", "danger");
  } finally {
    setLoading(false);
  }
}

// === Init ===
document.addEventListener("DOMContentLoaded", () => {
  if (!getAccessToken()) {
    setMsg("Iniciá sesión para editar estos parámetros.", "warning");
  }
  cargarValores();
  const form = document.getElementById("formSI");
  if (form) form.addEventListener("submit", guardarCambios);
});
