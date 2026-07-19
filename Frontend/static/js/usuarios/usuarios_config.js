// == Configuración ==
const API_BASE = window.COTIZAIR_CONFIG?.API_BASE_URL || "http://127.0.0.1:8000";

function token() {
  return localStorage.getItem("access") || "";
}

function headers() {
  const h = { "Content-Type": "application/json" };
  const t = token();
  if (t) h["Authorization"] = "Bearer " + t;
  return h;
}

// == Utilidad: toasts Bootstrap ==
let toastEl, toastInstance;
function showToast(msg, type = "primary") {
  // Parche: nunca mostrar este mensaje genérico. Bloqueado.
  if (msg === "No se pudo conectar al servidor.") {
    console.warn("[Toast bloqueado]:", msg);
    return;
  }

  if (!toastEl) {
    toastEl = document.getElementById("toast");
    toastInstance = bootstrap.Toast.getOrCreateInstance(toastEl);
  }
  const body = document.getElementById("toastMsg");
  body.textContent = msg;
  // Cambiar color según tipo
  toastEl.className = `toast align-items-center text-bg-${type} border-0`;
  toastInstance.show();
}

// == Cargar datos de /me ==
async function cargarMe() {
  try {
    const r = await fetch(`${API_BASE}/api/usuarios/me/`, { headers: headers() });
    const data = await r.json();

    if (!r.ok) {
      showToast(data.detail || "Error al cargar mis datos", "danger");
      return;
    }

    const spanNombre = document.getElementById("miNombre");
    const spanEmail = document.getElementById("miEmail");

    if (spanNombre) {
      spanNombre.innerText =
        data.nombre + (data.apellido ? " " + data.apellido : "");
    }
    if (spanEmail) {
      spanEmail.innerText = data.email;
    }

  } catch (e) {
    console.error("Error en cargarMe:", e);
    // Feedback discreto en los campos.
    const spanNombre = document.getElementById("miNombre");
    const spanEmail = document.getElementById("miEmail");
    if (spanNombre) spanNombre.innerText = "No se pudieron cargar los datos.";
    if (spanEmail) spanEmail.innerText = "—";
  }
}

// == Cambiar email ==
async function cambiarEmail(e) {
  e.preventDefault();
  try {
    const fd = new FormData(e.target);
    const payload = Object.fromEntries(fd.entries());
    const r = await fetch(`${API_BASE}/api/usuarios/me/email/`, {
      method: "PATCH",
      headers: headers(),
      body: JSON.stringify(payload),
    });
    const data = await r.json();
    if (!r.ok) {
      showToast(JSON.stringify(data), "danger");
      return;
    }
    showToast(`Email actualizado: ${data.email}`, "success");
    e.target.reset();
    await cargarMe();
  } catch (e) {
    console.error("No se pudo actualizar el email:", e);
    showToast("No se pudo actualizar el email.", "danger");
  }
}

// == Cambiar contraseña ==
async function cambiarPassword(e) {
  e.preventDefault();
  try {
    const fd = new FormData(e.target);
    const payload = Object.fromEntries(fd.entries());
    const r = await fetch(`${API_BASE}/api/usuarios/me/password/`, {
      method: "PATCH",
      headers: headers(),
      body: JSON.stringify(payload),
    });
    const data = await r.json();
    if (!r.ok) {
      showToast(JSON.stringify(data), "danger");
      return;
    }
    showToast("Contraseña actualizada. Iniciá sesión de nuevo.", "success");
    e.target.reset();
    // Opcional: forzar relogin
    localStorage.removeItem("access");
    location.href = "/usuarios/login/"; // para redirigir
  } catch (e) {
    console.error("No se pudo actualizar la contraseña:", e);
    showToast("No se pudo actualizar la contraseña.", "danger");
  }
}

// == Eventos ==
function bindEventos() {
  const formEmail = document.getElementById("formEmail");
  const formPassword = document.getElementById("formPassword");
  const btnRefrescar = document.getElementById("btnRefrescar");

  if (formEmail) formEmail.addEventListener("submit", cambiarEmail);
  if (formPassword) formPassword.addEventListener("submit", cambiarPassword);
  if (btnRefrescar) btnRefrescar.addEventListener("click", cargarMe);
}

// == Inicio ==
document.addEventListener("DOMContentLoaded", async () => {
  if (!token()) {
    showToast("Iniciá sesión primero.", "warning");
    return;
  }
  bindEventos();
  await cargarMe();
});
