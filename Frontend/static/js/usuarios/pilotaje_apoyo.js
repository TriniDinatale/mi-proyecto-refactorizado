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

// Normaliza coma a punto y fija 2 decimales como string (DRF Decimal friendly)
function normalizeMoney(value) {
  if (value === "" || value === null || value === undefined) return "";
  const s = String(value).replace(",", ".");
  const n = Number(s);
  if (Number.isNaN(n) || n < 0) return null;
  return n.toFixed(2);
}

// === Data I/O ===
async function cargarValores() {
  try {
    const res = await fetch(`${API_BASE}/api/costos/parametros/mano-obra/`, {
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

    const v = data?.valores || {};
    const inpP = document.getElementById("inpPilotaje");
    const inpA = document.getElementById("inpApoyo");

    if (inpP) inpP.value = v.Pilotaje ?? "";
    if (inpA) inpA.value = v.Apoyo ?? "";
  } catch (e) {
    console.error(e);
    setMsg("Error de conexión al cargar valores.", "danger");
  }
}

async function guardarCambios(e) {
  e.preventDefault();
  clearMsg();

  const pRaw = document.getElementById("inpPilotaje").value;
  const aRaw = document.getElementById("inpApoyo").value;

  let Pilotaje = normalizeMoney(pRaw);
  let Apoyo = normalizeMoney(aRaw);

  if (Pilotaje === "" || Apoyo === "") {
    setMsg("Completá ambos valores.", "warning");
    return;
  }
  if (Pilotaje === null || Apoyo === null) {
    setMsg("Ingresá importes válidos (números ≥ 0, con punto o coma).", "warning");
    return;
  }

  const payload = { Pilotaje, Apoyo };

  try {
    setLoading(true);
    const res = await fetch(`${API_BASE}/api/costos/parametros/mano-obra/`, {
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

    setMsg("Cambios guardados correctamente.", "success");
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
  const form = document.getElementById("formPA");
  if (form) form.addEventListener("submit", guardarCambios);
});
