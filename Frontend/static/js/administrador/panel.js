// =======================
// Configuración básica
// =======================
const API_BASE = window.COTIZAIR_CONFIG?.API_BASE_URL || "http://127.0.0.1:8000";

document.addEventListener("DOMContentLoaded", () => {
  const badge = document.getElementById("adminBadge");
  const btnLogin = document.getElementById("btnLogin");
  const btnDashboard = document.getElementById("btnDashboard");
  const alertBox = document.getElementById("alertBox");
  const btnSalir = document.getElementById("btnSalir");

  // Helpers de sesión: aceptamos user_token o, como respaldo, access
  function getUserToken() { return localStorage.getItem("user_token"); }
  function getAccess()     { return localStorage.getItem("access"); }
  function getAnyToken()   { return getUserToken() || getAccess(); }
  function getIsAdmin() {
    const v = localStorage.getItem("is_admin");
    return v === "1" || v === "true" || v === "True" || v === "TRUE" || v === 1 || v === true;
  }

  // Logs de diagnóstico (F12 → Console)
  console.log("localStorage user_token:", getUserToken());
  console.log("localStorage access:", getAccess());
  console.log("localStorage is_admin:", localStorage.getItem("is_admin"));

  // UI helpers
  function showError(msg) {
    alertBox.textContent = msg;
    alertBox.classList.remove("d-none");
  }

  // Headers: X-ADMIN-TOKEN y Authorization: Bearer <access> si está
  function adminHeaders() {
    const t = getUserToken();
    const access = getAccess();
    return {
      "Content-Type": "application/json",
      "X-ADMIN-TOKEN": t || "",
      "Authorization": access ? `Bearer ${access}` : ""
    };
  }

  // Botón Salir: limpia sesión y va al login
  btnSalir.addEventListener("click", () => {
    localStorage.removeItem("user_token");
    localStorage.removeItem("is_admin");
    localStorage.removeItem("access");
    localStorage.removeItem("refresh");
    window.location.href = "/usuarios/login/";
  });

  // =======================
  // Guardias de sesión (sin auto-redirect)
  // =======================
  const hasToken = !!getAnyToken();
  const isAdmin = getIsAdmin();

  if (!hasToken) {
    badge.className = "badge bg-danger";
    badge.textContent = "Sin sesión";
    btnLogin.style.display = "inline-block";
    btnDashboard.style.display = "inline-block";
    showError("No hay token de sesión. Iniciá sesión o andá a tu panel de usuario.");
    return; // abortar carga de datos
  } else if (!isAdmin) {
    badge.className = "badge bg-warning";
    badge.textContent = "Sin permisos";
    btnLogin.style.display = "inline-block";
    btnDashboard.style.display = "inline-block";
    showError("Tu usuario no es administrador. Podés ir a tu panel de usuario.");
    return; // abortar carga de datos
  } else {
    badge.className = "badge bg-success";
    badge.textContent = "Admin";
  }

  // =======================
  // Métricas
  // =======================
  async function cargarMetrics() {
    try {
      const res = await fetch(`${API_BASE}/administrador/api/admin/metrics/`, { headers: adminHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Error obteniendo métricas");
      document.getElementById("usuariosTotal").innerText = data.usuarios_total;
      document.getElementById("presupuestosTotal").innerText = data.presupuestos_total;
    } catch (err) {
      showError("No autorizado (métricas). Verificá tu sesión de administrador.");
    }
  }

  // =======================
  // Usuarios (tabla + CRUD)
  // =======================
  function renderUsuarios(lista) {
    const tbody = document.getElementById("tablaUsuarios");
    tbody.innerHTML = "";
    lista.forEach(u => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${u.id}</td>
        <td>${u.nombre}</td>
        <td>${u.apellido ?? ""}</td>
        <td>${u.email}</td>
        <td>${u.is_admin ? "Sí" : "No"}</td>
        <td>${u.is_active ? "Sí" : "No"}</td>
        <td>
          <button class="btn btn-sm btn-outline-primary" data-id="${u.id}" data-action="editar">Editar</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  async function cargarUsuarios() {
    try {
      const res = await fetch(`${API_BASE}/administrador/api/admin/usuarios/`, { headers: adminHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Error obteniendo usuarios");
      renderUsuarios(data);
    } catch (err) {
      showError("No autorizado (usuarios). Verificá tu sesión de administrador.");
    }
  }

  // Crear usuario
  document.getElementById("formCrear").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      nombre: fd.get("nombre"),
      apellido: fd.get("apellido"),
      email: fd.get("email"),
      password: fd.get("password"),
      is_admin: fd.get("is_admin") === "on",
      is_active: fd.get("is_active") === "on",
    };
    try {
      const res = await fetch(`${API_BASE}/administrador/api/admin/usuarios/`, {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || JSON.stringify(data));
      e.target.reset();
      document.querySelector('#modalCrear .btn-close').click();
      await cargarUsuarios();
    } catch (err) {
      showError("Error al crear usuario: " + err.message);
    }
  });

  // Editar / Eliminar usuario
  document.getElementById("tablaUsuarios").addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action='editar']");
    if (!btn) return;
    const id = btn.getAttribute("data-id");

    const tr = btn.closest("tr");
    document.getElementById("editId").value = id;
    document.getElementById("editNombre").value = tr.children[1].innerText;
    document.getElementById("editApellido").value = tr.children[2].innerText;
    document.getElementById("editEmail").value = tr.children[3].innerText;
    document.getElementById("editAdmin").checked = (tr.children[4].innerText.trim() === "Sí");
    document.getElementById("editActivo").checked = (tr.children[5].innerText.trim() === "Sí");
    document.getElementById("editPassword").value = "";

    const modal = new bootstrap.Modal(document.getElementById("modalEditar"));
    modal.show();

    // Eliminar
    document.getElementById("btnEliminar").onclick = async () => {
      if (!confirm("¿Eliminar este usuario?")) return;
      try {
        const res = await fetch(`${API_BASE}/administrador/api/admin/usuarios/${id}/`, {
          method: "DELETE",
          headers: adminHeaders()
        });
        if (res.status !== 204) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.detail || JSON.stringify(data));
        }
        modal.hide();
        await cargarUsuarios();
      } catch (err) {
        showError("Error al eliminar: " + err.message);
      }
    };
  });

  // Guardar cambios (PUT)
  document.getElementById("formEditar").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("editId").value;
    const payload = {
      nombre: document.getElementById("editNombre").value,
      apellido: document.getElementById("editApellido").value,
      email: document.getElementById("editEmail").value,
      is_admin: document.getElementById("editAdmin").checked,
      is_active: document.getElementById("editActivo").checked,
    };
    const pwd = document.getElementById("editPassword").value.trim();
    if (pwd) payload.password = pwd;

    try {
      const res = await fetch(`${API_BASE}/administrador/api/admin/usuarios/${id}/`, {
        method: "PUT",
        headers: adminHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || JSON.stringify(data));
      document.querySelector('#modalEditar .btn-close').click();
      await cargarUsuarios();
    } catch (err) {
      showError("Error al actualizar: " + err.message);
    }
  });

  // =======================
  // Init
  // =======================
  (async function init() {
    await cargarMetrics();
    await cargarUsuarios();
  })();
});
