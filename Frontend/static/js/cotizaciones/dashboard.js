// ==========================
// Config y helpers de auth
// ==========================
const API_BASE_URL = window.COTIZAIR_CONFIG?.API_ROOT_URL || "http://127.0.0.1:8000/api";
let tipoProductosMap = new Map();
let todasPendientes = [];
let todasCotizadas = [];

/** Devuelve el token desde varias posibles claves de localStorage */
function getAccessToken() {
  const candidates = ["access", "user_token", "token"];
  for (const key of candidates) {
    const v = localStorage.getItem(key);
    if (v) {
      return v;
    }
  }
  return null;
}

/** Arma headers con Authorization usando el token guardado en localStorage */
function authHeaders(extra = {}) {
  const headers = { ...extra };
  const raw = getAccessToken();
  if (!raw) {
    const err = new Error("Falta token Bearer");
    err.code = "NO_TOKEN";
    throw err;
  }
  // Si ya viene con prefijo (Bearer/Token), lo respetamos; si no, lo agregamos
  const authValue =
    raw.startsWith("Bearer ") || raw.startsWith("Token ") ? raw : `Bearer ${raw}`;
  headers["Authorization"] = authValue;
  return headers;
}

/** Fetch con auth + manejo de 401/errores comunes. */
async function apiFetch(endpoint, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/${endpoint}`, {
      ...options,
      headers: authHeaders({
        "Content-Type": "application/json",
        ...(options.headers || {}),
      }),
    });
  } catch (e) {
    // Error de red (no llega al backend)
    throw new Error("Error de red o CORS.");
  }

  if (response.status === 401) {
    // Token inválido/expirado
    Swal.fire({
      icon: "info",
      title: "Tu sesión expiro.",
      text: "Iniciá sesión nuevamente."
    })

    window.location.href = "/usuarios/login/";
    throw new Error("401 Unauthorized");
  }

  if (!response.ok) {
    // Intentar leer mensaje del backend
    let errorMessage = `Error ${response.status}: ${response.statusText}`;
    try {
      const errorData = await response.json();
      errorMessage =
        errorData.message || errorData.detail || JSON.stringify(errorData);
    } catch (_) {}
    throw new Error(errorMessage);
  }

  // 204 No Content (DELETE)
  if (response.status === 204) return null;

  return response.json();
}

function formatearHs(hsStr) {
  const bruto = parseFloat(hsStr);
  const hs = Math.floor(bruto);                 
  const min = Math.round((bruto - hs) * 60);    
  const minFmt = String(min).padStart(2, "0");   
  return `${hs}:${minFmt}`;
}


// ==========================
// Boot
// ==========================
document.addEventListener("DOMContentLoaded", () => {
  // Guard: si no hay token, no seguimos y mandamos a login
  if (!getAccessToken()) {
    Swal.fire({
      icon: "error",
      text: "Inicia sesión para ver tus cotizaciones."
    })
    window.location.href = "/usuarios/login/";
    return;
  }

  const modalEditarElement = document.getElementById("editar-coti");

  modalEditarElement.addEventListener("hidden.bs.modal", () => {
    const form = document.getElementById("form-cot");

    form.reset();
    form.removeAttribute("data-editing-id");

    form.querySelector(".vol-tolva").textContent = " ... ";
    form.querySelector(".carga-tolva").textContent = " ... ";
    form.querySelector(".t-nombre-medicion").textContent = " ... ";
    form.querySelector(".t-carga").textContent = " ... ";
    form.querySelector(".t-rodaje").textContent = " ... ";
    form.querySelector(".t-viraje").textContent = " ... ";
  });

  const filtroNombreEl = document.getElementById("filtro-nombre");
  const filtroFechaEl = document.getElementById("filtro-fecha");

  filtroNombreEl.addEventListener("input", filtrarCotizaciones);
  filtroFechaEl.addEventListener("change", filtrarCotizaciones);

  cargarDatosYRenderizar();
});

// ==========================
// Carga y render principal
// ==========================
async function cargarDatosYRenderizar() {
  const contenedor_pendiente = document.getElementById("container-pendientes");
  const contenedor_confirmado = document.getElementById("container-confirmados");

  try {
    contenedor_pendiente.innerHTML = "";
    contenedor_confirmado.innerHTML = "";

    const [cotizaciones, productos] = await Promise.all([
      fetchCotizaciones(),
      fetchTipoProductos(),
    ]);

    // Creamos un "mapa" de productos para búsquedas rápidas
    tipoProductosMap = new Map(productos.map((p) => [p.id, p.nombre]));

    // Filtramos y separamos las cotizaciones
    const cotizacionesActivas = cotizaciones.filter(
      (item) => item.estado !== "TERMINADO"
    );
    const pendientes = cotizacionesActivas.filter(
      (item) => item.estado === "PENDIENTE"
    );
    const confirmadas = cotizacionesActivas.filter(
      (item) => item.estado === "COTIZADO"
    );

    // Guardamos listas completas para el filtro
    todasPendientes = pendientes;
    todasCotizadas = confirmadas;

    // Renderizamos cada lista en su contenedor
    renderizarLista(todasPendientes, contenedor_pendiente, crearCardPendiente);
    renderizarLista(todasCotizadas, contenedor_confirmado, crearCardConfirmada);

    // Mostramos mensajes si las listas están vacías
    mostrarMensajesVacios(pendientes, contenedor_pendiente, "pendientes");
    mostrarMensajesVacios(confirmadas, contenedor_confirmado, "confirmadas");
  } catch (error) {
    if (error?.code === "NO_TOKEN") {
      Swal.fire({
        icon: "error",
        text: "Es necesario iniciar sesión para ver tus cotizaciones."
      })
      window.location.href = "/usuarios/login/";
      return;
    }
    console.error("Error al cargar los datos:", error);
    contenedor_pendiente.innerHTML = `<p class="alert alert-danger w-100 text-center">Error al cargar los datos. Intente nuevamente.</p>`;
  }
}

/**
 * Recorre una lista de cotizaciones y las añade a su contenedor usando una función creadora de tarjetas.
 * @param {Array} lista - El array de cotizaciones (pendientes o confirmadas).
 * @param {HTMLElement} contenedor - El elemento del DOM donde se insertarán las tarjetas.
 * @param {Function} creadorDeCard - La función que crea el elemento HTML de la tarjeta (crearCardPendiente o crearCardConfirmada).
 */
function renderizarLista(lista, contenedor, creadorDeCard) {
  lista.forEach((item) => {
    const card = creadorDeCard(item);
    contenedor.appendChild(card);
  });
}

function mostrarMensajesVacios(lista, contenedor, tipo) {
  if (lista.length === 0) {
    contenedor.innerHTML = `<p class="alert alert-secondary w-100 text-center"> No hay cotizaciones ${tipo}.</p>`;
  }
}

// ==========================
// Creadores de cards
// ==========================
function crearCardPendiente(item) {
  const card = document.createElement("div");
  card.classList.add("card", "col-4", "p-0");
  card.style.width = "16rem";

  const { bg_head_card, icon } = getCardHeaderInfo(item.tipo_servicio);
  const n_producto = getNombreProducto(item.tipo_producto);
  const fechaformateada = formatearFecha(item.fecha);
  const totalHsTrabajoFormateada = formatearHs(item.total_hs_trabajo)

  card.innerHTML = `
        <div class="card-body w-100 p-0">
            ${bg_head_card}
                <button class="btn btn-danger position-absolute eliminar top-0 end-0 p-1">
                    <i class="bi bi-trash3-fill p-1"></i>
                </button>
                <h5><time class="text-center" datetime="${fechaformateada}">${icon} ${fechaformateada}</time></h5>
                <div class="d-flex justify-content-center text-center overflow-auto" style="height: 2.5rem">
                  <h5 class="card-title">${item.nombre_cliente}</h5>
                </div>
                <div class="d-flex justify-content-center text-center overflow-auto mt-1" style="height: 3.5rem">
                  <h5 class="card-title">${n_producto}</h5>
                </div>
            </div>
            <div class="card-body bg-body-secondary">
                <div class="overflow-auto" style="height: 3rem">
                    <p class="card-text text-center">${item.comentario_opcional}</p>
                </div>
                <table class="my-2 w-100 border border-2">
                    <tr><th class="text-center bg-dark-subtle">Horas de Trabajo Estimada</th></tr>
                    <tr><td class="text-center">${totalHsTrabajoFormateada} hs</td></tr>
                    <tr><th class="text-center bg-dark-subtle">Cantidad de Cargas</th></tr>
                    <tr><td class="text-center">${item.cargas} Cargas</td></tr>
                    <tr><th class="text-center bg-dark-subtle">Tarífa Sugerida $/Ha</th></tr>
                    <tr><td class="text-center">$ ${item.tarifa_sugerida}</td></tr>
                    <tr><th class="text-center bg-dark-subtle">Tarifa Ofrecida $/Ha</th></tr>
                    <tr><td><input type="number" class="form-control form-control-sm text-center tarifa_ofrecida" placeholder="Ingrese tarifa"></td></tr>
                    <tr><th class="text-center bg-dark-subtle">Facturación</th></tr>
                    <tr><td class="text-center facturacion"> ... </td></tr>
                </table>
                <div class="row d-flex justify-content-center align-items-center">
                    <button type="button" class="btn btn-confirmacion confirmar col-8 text-center bg-confirmacion">
                        Confirmar
                    </button>
                    <button type="button" class="btn btn-editar editar col-4 text-center bg-editar" data-bs-toggle="modal" data-bs-target="#editar-coti">
                        Editar
                    </button>
                </div>
            </div>
        </div>
    `;

  agregarListenersPendiente(card, item);
  return card;
}

function crearCardConfirmada(item) {
  const card = document.createElement("div");
  card.classList.add("card", "col-4", "p-0");
  card.style.width = "16rem";

  const { bg_head_card, icon } = getCardHeaderInfo(item.tipo_servicio);
  const n_producto = getNombreProducto(item.tipo_producto);
  const fechaformateada = formatearFecha(item.fecha);

  card.innerHTML = `
        <div class="card col-4 p-0" style="width: 16rem">
            <div class="card-body w-100 p-0">
                ${bg_head_card}
                    <h5><time class="text-center" datetime="${fechaformateada}">${icon} ${fechaformateada}</time></h5>
                    <div class="d-flex justify-content-center text-center overflow-auto" style="height: 2.5rem">
                      <h5 class="card-title">${item.nombre_cliente}</h5>
                    </div>
                    <div class="d-flex justify-content-center text-center overflow-auto mt-1" style="height: 3.5rem">
                      <h5 class="card-title">${n_producto}</h5>
                    </div>
                </div>
                <div class="card-body bg-body-secondary">
                    <div class="overflow-auto" style="height: 3rem">
                        <p class="card-text text-center">${item.comentario_opcional}</p>
                    </div>
                    <table class="my-2 w-100 border border-2">
                        <tr><th class="text-center bg-dark-subtle">Facturación</th></tr>
                        <tr><td class="text-center">${item.facturacion}</td></tr>
                        <tr><th class="text-center bg-dark-subtle">Fecha que se realizó el Trabajo</th></tr>
                        <tr><td><input type="date" class="w-100 trabajo-realizado text-center"></td></tr>
                    </table>
                    <div class="row d-flex justify-content-center align-items-center">
                        <button class="btn btn-editar retroceder col-4 text-center bg-editar"><i class="bi bi-arrow-left-square"></i></button>
                        <button class="btn btn-confirmacion confirmar col-8 text-center bg-confirmacion">Confirmar</button>
                    </div>
                </div>
            </div>
        </div>
    `;

  agregarListenersConfirmada(card, item);
  return card;
}

// ==========================
// Listeners de cards
// ==========================
function agregarListenersPendiente(card, item) {
  const input_tarifa = card.querySelector(".tarifa_ofrecida");
  const facturacion_td = card.querySelector(".facturacion");

  input_tarifa.addEventListener("input", () => {
    const tarifa = parseFloat(input_tarifa.value);
    const facturacion = tarifa * item.has;
    facturacion_td.textContent =
      facturacion > 0 ? `$ ${facturacion.toFixed(2)}` : "...";
  });

  // Eliminar cotización
  card.querySelector(".eliminar").addEventListener("click", () => {
    handleEliminar(item);
  });

  // Editar cotización
  card.querySelector(".editar").addEventListener("click", () => {
    handleEditar(item);
  });

  // Confirmar cotización (PENDIENTE -> COTIZADO)
  card.querySelector(".confirmar").addEventListener("click", () => {
    handleConfirmarPendiente(card, item);
  });
}

function agregarListenersConfirmada(card, item) {
  // Retroceder cotización (COTIZADO -> PENDIENTE)
  card.querySelector(".retroceder").addEventListener("click", () => {
    handleRetroceder(item);
  });

  // Confirmar trabajo (COTIZADO -> TERMINADO)
  card.querySelector(".confirmar").addEventListener("click", () => {
    handleConfirmarTrabajo(card, item);
  });
}

// ==========================
// Acciones (eliminar/editar/confirmar/etc.)
// ==========================
async function handleEliminar(item) {
  const result = await Swal.fire({
    icon: "warning",
    title: `Estas seguro de querer eliminar la cotización de ${item.nombre_cliente}`,
    text: "Esta acción no se puede deshacer",
    showCancelButton: true,
    confirmButtonText: "Eliminar",
    cancelButtonText: "Cancelar"
  })

  if (!result.isConfirmed) {
    return
  }

  try {
    await apiFetch(`presupuestos/${item.id}/`, { method: "DELETE" });
    Swal.fire({
      icon: "success",
      text: "Se eliminó correctamente.",
      showConfirmButton: false,
      timer: 1500,
      timerProgressBar: true
    })

    await cargarDatosYRenderizar(); // Recargar todo
  } catch (error) {
    console.error("Error al eliminar:", error);
    Swal.fire({
      icon: "error",
      text: "Error al eliminar la cotización." +
        (error.message || "Error de conexión")
    })
  }
}

// Lógica para editar una cotización
async function handleEditar(item) {
  try {
    const form = document.getElementById("form-cot");

    // Modo edición
    form.dataset.editingId = item.id;

    form.querySelector("#nombre").value = item.nombre_cliente || "";
    form.querySelector("#has").value = item.has || "";
    form.querySelector("#metros").value = item.metros || "";
    form.querySelector("#distancia-lote").value = item.distancia_lote || "";
    form.querySelector("#vel-trabajo").value = item.velocidad || "";
    form.querySelector("#franja-cobertura").value = item.franja || "";
    form.querySelector("#kg-ha").value = item.kg_ha || "";
    form.querySelector("#ferry-b-p").value = item.ferry_base_a_pista || "";
    form.querySelector("#comentario").value = item.comentario_opcional || "";

    // Selects
    form.querySelector("#servicio").value = item.tipo_servicio;
    form.querySelector("#producto").value = item.tipo_producto;
    form.querySelector("#aeronave").value = item.aeronave;
    form.querySelector("#tiempos").value = item.tiempos;
    form.querySelector("#costo-x-hora").value = item.costo_operativo_por_hora;

    // Triggers de cambio
    form.querySelector("#aeronave").dispatchEvent(new Event("change"));
    form.querySelector("#producto").dispatchEvent(new Event("change"));
    form.querySelector("#tiempos").dispatchEvent(new Event("change"));
  } catch (error) {
    console.error("Error al rellenar el formulario de edición:", error);
    Swal.fire({
      icon: "error",
      text: "No se pudieron cargar los datos para editar."
    })
  }
}

// Lógica para confirmar una cotización (PENDIENTE -> COTIZADO).
async function handleConfirmarPendiente(card, item) {

  const tarifa_o = card.querySelector(".tarifa_ofrecida");
  const tarifa_ofrecida = parseFloat(tarifa_o.value);
  const facturacion_texto = card
    .querySelector(".facturacion")
    .textContent.replace("$", "")
    .trim();
  const facturacion_valor = parseFloat(facturacion_texto);

  if (isNaN(tarifa_ofrecida) || tarifa_ofrecida <= 0) {
    Swal.fire({
      icon: "warning",
      text: "Ingrese un valor en tarifa ofrecida mayor a 0 antes de confirmar."
    })
    return;
  }

  const confirmar = await Swal.fire({  
    icon: "question",
    title: `¿Estas seguro de confirmar la cotizacion de ${item.nombre_cliente}?`,
    showCancelButton: true,
    confirmButtonText: "Confirmar",
    cancelButtonText: "Cancelar"
  })

  if (!confirmar.isConfirmed) return;

  const dato_confirmado = {
    tarifa_ofrecida,
    facturacion: facturacion_valor,
    estado: "COTIZADO",
  };

  try {
    await apiFetch(`presupuestos/${item.id}/`, {
      method: "PATCH",
      body: JSON.stringify(dato_confirmado),
    });
    Swal.fire({
      icon: "success",
      text: "Cotización confirmada correctamente.",
      showConfirmButton: false,
      timer: 1500,
      timerProgressBar: true
    })
    await cargarDatosYRenderizar(); // Recargar todo
  } catch (error) {
    console.error("Error en la confirmación:", error);
    Swal.fire({
      icon: "error",
      text: "Error al confirmar la cotización. " +
        (error.message || "Error de conexión")
    })
  }
}

// Lógica para retroceder una cotización (COTIZADO -> PENDIENTE).
async function handleRetroceder(item) {
  const confirmar = await Swal.fire({
    icon: "question",
    text: `¿Estas seguro de deshacer los cambios de la cotizacion del cliente ${item.nombre_cliente}?`,
    showCancelButton: true,
    confirmButtonText: "Deshacer",
    cancelButtonText: "Cancelar"
  })

  if (!confirmar.isConfirmed) return;

  const dato_invertido = {
    tarifa_ofrecida: null,
    facturacion: null,
    estado: "PENDIENTE",
  };

  try {
    await apiFetch(`presupuestos/${item.id}/`, {
      method: "PATCH",
      body: JSON.stringify(dato_invertido),
    });
    
    Swal.fire({
      icon: "success",
      text: "Se deshicieron los datos correctamente.",
      showConfirmButton: false,
      timer: 1500,
      timerProgressBar: true
    })

    await cargarDatosYRenderizar(); // Recargar todo
  } catch (error) {
    console.error("Error al deshacer la cotización:", error);
    Swal.fire({
      icon: "error",
      text: "Error al deshacer la cotización. " +
        (error.message || "Error de conexión")
    })
  }
}

async function handleConfirmarTrabajo(card, item) {
  const fecha_trabajo_realizado_input = card.querySelector(".trabajo-realizado");
  const fechaInicio = new Date(item.fecha);
  const fechaTrabajoAjustada = new Date(
    fecha_trabajo_realizado_input.value + "T00:00:00-03:00"
  );

  if (!fecha_trabajo_realizado_input.value || fechaTrabajoAjustada < fechaInicio) {
    Swal.fire({
      icon: "warning",
      text: "Por favor ingrese una fecha válida (mayor o igual a la fecha de inicio) en el campo de 'Fecha que se realizó el trabajo'."
    })
    return;
  }

  const confirmar = await Swal.fire({
    icon: "question",
    text: `¿Estas seguro de que se realizo el trabajo del cliente ${item.nombre_cliente}?`,
    showCancelButton: true,
    confirmButtonText: "Confirmar",
    cancelButtonText: "Cancelar"
  })
    
  if (!confirmar.isConfirmed) return;

  const dato_fecha_trabajo = {
    fecha_trabajo_realizado: fecha_trabajo_realizado_input.value,
  };

  try {
    // Actualizar la fecha del trabajo
    await apiFetch(`presupuestos/${item.id}/`, {
      method: "PATCH",
      body: JSON.stringify(dato_fecha_trabajo),
    });

    // Confirmar la facturación
    await apiFetch(`presupuestos/${item.id}/confirmar_facturacion/`, {
      method: "POST",
    });
    Swal.fire({
      icon: "success",
      text: "Se registró la cotización en el Historial correctamente",
      showConfirmButton: false,
      timer: 1500,
      timerProgressBar: true
    })
    await cargarDatosYRenderizar(); // Recargar todo
  } catch (error) {
    console.error("Error al confirmar la cotización:", error);
    Swal.fire({
      icon: "error",
      text: "Error al finalizar la cotización. " +
        (error.message || "Error de conexión")
    })
  }
}

// ==========================
// Endpoints específicos
// ==========================
function fetchCotizaciones() {
  return apiFetch("presupuestos/");
}
function fetchTipoProductos() {
  return apiFetch("tipo_productos/");
}

// ==========================
// Utilidades varias
// ==========================
function getNombreProducto(productoId) {
  return tipoProductosMap.get(productoId) || "Sin producto";
}

function formatearFecha(fechaStr) {
    const [fecha] = fechaStr.split("T");
    const [anio, mes, dia] = fecha.split("-");
    return `${dia}/${mes}/${anio}`;
}


function getCardHeaderInfo(tipoServicio) {
  if (tipoServicio == 1) {
    return {
      bg_head_card:
        '<div class="w-100 position-relative bg-claro p-2 text-center">',
      icon: '<i class="bi bi-droplet-fill"></i>',
    };
  } else {
    return {
      bg_head_card:
        '<div class="w-100 position-relative bg-v-claro p-2 text-center">',
      icon: '<i class="bi bi-leaf-fill"></i>',
    };
  }
}

function filtrarCotizaciones() {
  const contenedor_pendiente = document.getElementById("container-pendientes");
  const contenedor_confirmado =
    document.getElementById("container-confirmados");

  const filtroNombre = document
    .getElementById("filtro-nombre")
    .value.toLowerCase();
  const filtroFecha = document.getElementById("filtro-fecha").value;

  const pendientesFiltradas = todasPendientes.filter((item) => {
    const nombreProducto = getNombreProducto(item.tipo_producto).toLowerCase();
    const nombreCliente = item.nombre_cliente.toLowerCase();

    const matchNombre =
      filtroNombre === "" ||
      nombreCliente.includes(filtroNombre) ||
      nombreProducto.includes(filtroNombre);

    const matchFecha = filtroFecha === "" || item.fecha.startsWith(filtroFecha);

    return matchNombre && matchFecha;
  });

  const confirmadasFiltradas = todasCotizadas.filter((item) => {
    const nombreProducto = getNombreProducto(item.tipo_producto).toLowerCase();
    const nombreCliente = item.nombre_cliente.toLowerCase();

    const matchNombre =
      filtroNombre === "" ||
      nombreCliente.includes(filtroNombre) ||
      nombreProducto.includes(filtroNombre);

    const matchFecha = filtroFecha === "" || item.fecha.startsWith(filtroFecha);

    return matchNombre && matchFecha;
  });

  contenedor_pendiente.innerHTML = "";
  contenedor_confirmado.innerHTML = "";

  renderizarLista(pendientesFiltradas, contenedor_pendiente, crearCardPendiente);
  renderizarLista(
    confirmadasFiltradas,
    contenedor_confirmado,
    crearCardConfirmada
  );

  mostrarMensajesVacios(
    pendientesFiltradas,
    contenedor_pendiente,
    "pendientes con ese filtro"
  );
  mostrarMensajesVacios(
    confirmadasFiltradas,
    contenedor_confirmado,
    "confirmadas con ese filtro"
  );
}
