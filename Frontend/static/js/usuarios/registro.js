const API_BASE = window.COTIZAIR_CONFIG?.API_BASE_URL || "http://127.0.0.1:8000";

function setMsgReg(text, type = "info") {
  const el = document.getElementById("mensaje-reg");
  if (!el) return;
  el.className = `alert alert-${type}`;
  el.textContent = text;
  el.classList.remove("d-none");
}

// Toggles de password (ojito)
function setupRegPasswordToggles() {
  const pairs = [
    { input: "regPass1", btn: "toggleRegPass1", icon: "toggleRegPass1Icon" },
    { input: "regPass2", btn: "toggleRegPass2", icon: "toggleRegPass2Icon" },
  ];
  pairs.forEach(({ input, btn, icon }) => {
    const $input = document.getElementById(input);
    const $btn = document.getElementById(btn);
    const $icon = document.getElementById(icon);
    if (!$input || !$btn || !$icon) return;
    $btn.addEventListener("click", () => {
      const showing = $input.type === "text";
      $input.type = showing ? "password" : "text";
      $icon.classList.toggle("bi-eye", showing);
      $icon.classList.toggle("bi-eye-slash", !showing);
      $btn.setAttribute("aria-pressed", String(!showing));
      $btn.setAttribute("aria-label", showing ? "Mostrar contraseña" : "Ocultar contraseña");
      $input.focus({ preventScroll: true });
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  setupRegPasswordToggles();

  const form = document.getElementById("registroForm");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setMsgReg("Creando cuenta…", "secondary");

    const fd = new FormData(form);
    const payload = {
      nombre: (fd.get("nombre") || "").trim(),
      apellido: (fd.get("apellido") || "").trim(),
      email: (fd.get("email") || "").trim(),
      password1: fd.get("password1") || "",
      password2: fd.get("password2") || "",
    };

    // Validaciones mínimas
    if (!payload.nombre || !payload.email || !payload.password1 || !payload.password2) {
      setMsgReg("Completá los campos requeridos.", "warning");
      return;
    }
    if (payload.password1.length < 6) {
      setMsgReg("La contraseña debe tener al menos 6 caracteres.", "warning");
      return;
    }
    if (payload.password1 !== payload.password2) {
      setMsgReg("Las contraseñas no coinciden.", "warning");
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/registro/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        // xxxxx
        setMsgReg(typeof data === "object" ? JSON.stringify(data) : "No se pudo crear la cuenta.", "danger");
        return;
      }

      setMsgReg("¡Cuenta creada con éxito! Te llevamos al inicio de sesión…", "success");
      setTimeout(() => {
        window.location.href = "/usuarios/login/";
      }, 1200);
    } catch (err) {
      console.error(err);
      setMsgReg("No se pudo crear la cuenta. Intentá de nuevo.", "danger");
    }
  });
});
