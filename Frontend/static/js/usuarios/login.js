// ==== Configuración ====
const API_BASE = window.COTIZAIR_CONFIG?.API_BASE_URL || "http://127.0.0.1:8000";

// ==== Helpers UI ====
function setMsg(text, type = "info") {
  const el = document.getElementById("mensaje");
  if (!el) return;
  el.className = `alert alert-${type}`;
  el.textContent = text;
  el.classList.remove("d-none");
}

// ==== Mostrar / Ocultar contraseña ====
function setupPasswordToggle() {
  const input = document.getElementById("passwordInput");
  const btn = document.getElementById("togglePassword");
  const icon = document.getElementById("togglePasswordIcon");
  if (!input || !btn || !icon) return;

  btn.addEventListener("click", () => {
    const showing = input.type === "text";
    input.type = showing ? "password" : "text";

    // Alternar icono
    icon.classList.toggle("bi-eye", showing);
    icon.classList.toggle("bi-eye-slash", !showing);

    // Accesibilidad
    btn.setAttribute("aria-pressed", String(!showing));
    btn.setAttribute("aria-label", showing ? "Mostrar contraseña" : "Ocultar contraseña");

    // Mantener foco en el input
    input.focus({ preventScroll: true });
  });
}

// ==== Main ====
document.addEventListener("DOMContentLoaded", () => {
  setupPasswordToggle();

  const form = document.getElementById("loginForm");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setMsg("Ingresando…", "secondary");

    const fd = new FormData(form);
    const payload = { email: fd.get("email"), password: fd.get("password") };

    try {
      const res = await fetch(`${API_BASE}/api/login/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      // Intento parsear JSON (aunque no sea 200) para mostrar detalle
      const data = await res.json().catch(() => ({}));
      console.log("Respuesta /api/login:", data);

      if (!res.ok) {
        const detail =
          data?.detail ||
          data?.error ||
          data?.message ||
          data?.non_field_errors?.[0] ||
          "Credenciales inválidas";
        throw new Error(detail);
      }

      // === Normalización de tokens (guardamos TODO por redundancia) ===
      const access = data.access || data.token || data?.usuario?.token || null;
      const refresh = data.refresh || null;

      // Si el backend devuelve el usuario
      const u = data.usuario || {};
      // is_admin puede venir como boolean o 0/1
      const isAdmin =
        typeof u.is_admin === "boolean"
          ? u.is_admin
          : String(u.is_admin) === "1";

      if (!access) {
        setMsg("Login ok, pero no llegó un token. Revisá la consola para ver la respuesta.", "warning");
        console.warn("Respuesta login sin access/token utilizable:", data);
        return;
      }

      // Guardamos en todas las claves que usa el front
      localStorage.setItem("access", access);
      if (refresh) localStorage.setItem("refresh", refresh);
      localStorage.setItem("user_token", access); // por compatibilidad con código existente
      localStorage.setItem("token", access);      // fallback adicional
      localStorage.setItem("is_admin", isAdmin ? "1" : "0");

      console.log("Guardado access:", localStorage.getItem("access"));
      console.log("Guardado user_token:", localStorage.getItem("user_token"));
      console.log("Guardado token:", localStorage.getItem("token"));
      console.log("Guardado is_admin:", localStorage.getItem("is_admin"));

      setMsg("Login exitoso ✅", "success");

      // Redirecciones (mismo host 127.0.0.1:8001 donde estás logueando)
      if (isAdmin) {
        window.location.href = "/administrador/panel/";
      } else {
        window.location.href = "/cotizaciones/dashboard/";
      }
    } catch (err) {
      console.error(err);
      setMsg("Error: " + err.message, "danger");
      // Limpio sesión por las dudas
      localStorage.removeItem("user_token");
      localStorage.removeItem("is_admin");
      localStorage.removeItem("access");
      localStorage.removeItem("refresh");
      localStorage.removeItem("token");
    }
  });
});
