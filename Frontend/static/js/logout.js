// static/js/logout.js
document.addEventListener("DOMContentLoaded", () => {
  // Selecciona todos los botones con el ID logoutButton (hay uno en móvil y otro en escritorio)
  const logoutButtons = document.querySelectorAll("#logoutButton");

  if (logoutButtons.length === 0) {
    console.warn("No se encontraron botones de cierre de sesión");
    return;
  }

  logoutButtons.forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();

      console.log("Cerrando sesión...");

      // Borrar tokens del almacenamiento local
      localStorage.removeItem("access");
      localStorage.removeItem("refresh");
      localStorage.removeItem("usuario");

      // Redirigir al login
      const loginUrl = btn.dataset.loginUrl;
      if (loginUrl) {
        window.location.href = loginUrl;
      } else {
        console.error("No se encontró la URL de login");
      }
    });
  });

  // Ocultar ambos botones si no hay token
  const token = localStorage.getItem("access");
  if (!token) {
    logoutButtons.forEach(btn => btn.style.display = "none");
  }
});
