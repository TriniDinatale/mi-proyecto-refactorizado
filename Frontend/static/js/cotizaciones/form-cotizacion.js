// ==========================
// Elementos del DOM
// ==========================
const form_cot = document.getElementById("form-cot");

const tipo_producto = document.getElementById("producto");
const tipo_servicio = document.getElementById("servicio");
const aeronaveEl = document.getElementById("aeronave");
const costo_x_h = document.getElementById("costo-x-hora");
const datalistCosto = document.getElementById("costo-operativo-list");
const cohAlert = document.getElementById("coh-alert");

const tiempoEl = document.getElementById("tiempos");
const t_rodaje = document.querySelector(".t-rodaje");
const t_viraje = document.querySelector(".t-viraje");
const t_carga = document.querySelector(".t-carga");
const t_medicion = document.querySelector(".t-nombre-medicion");

const v_trabajo = document.getElementById("vel-trabajo");
const f_cobertura = document.getElementById("franja-cobertura");
const vol_tolva = document.querySelector(".vol-tolva");
const c_tolva = document.querySelector(".carga-tolva");

const btnCalcular = document.getElementById("btnCalcular");
const modalEditarElement = document.getElementById("editar-coti");

// ==========================
// Estado local
// ==========================
let t_data = [];
let a_data = [];
let tp_data = [];

// ==========================
// Config / Helpers
// ==========================
const API_BASE = window.COTIZAIR_CONFIG?.API_BASE_URL || "http://127.0.0.1:8000";

function authHeaders(extra = {}) {
  const headers = { ...extra };
  const token = localStorage.getItem("access");
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

function setCostoOperativoValor(valorStr, force = false) {
  if (!costo_x_h) return;

  // Solo reemplaza si está vacío o si se indica forzar
  if (force || costo_x_h.value.trim() === "" || costo_x_h.value === "—") {
    costo_x_h.value = valorStr ?? "—";
  }
}

function showCohAlert(show) {
  if (!cohAlert) return;
  cohAlert.classList.toggle("d-none", !show);
}

// ==========================
// Submit del formulario
// ==========================
form_cot.addEventListener("submit", async (event) => {
  event.preventDefault();

  // datos del formulario
  const form_datos = new FormData(form_cot);
  const datos = Object.fromEntries(form_datos.entries());
  
  // agregamos apoyo y pilotaje
  Object.assign(datos, {
    "apoyo_tierra": manoDeObra.apoyoTierra,
    "pilotaje": manoDeObra.pilotaje
  })
  
  const jsonData = JSON.stringify(datos);
  const editingId = form_cot.dataset.editingId;
  
  const url = editingId
  ? `${API_BASE}/api/presupuestos/${editingId}/`
  : `${API_BASE}/api/presupuestos/`;
  const method = editingId ? "PATCH" : "POST";

  try {
    const response = await fetch(url, {
      method,
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: jsonData,
    });

    if (response.ok) {

      Swal.fire({
        icon: "success",
        text: "Se registro la cotización correctamente",
        showConfirmButton: false,
        timer: 1500,
        timerProgressBar: true
      })

      // Cerrar modal si existe
      if (typeof bootstrap !== "undefined" && modalEditarElement) {
        const modalInstance = bootstrap.Modal.getInstance(modalEditarElement);
        if (modalInstance) modalInstance.hide();
      }

      // ✅ Chequeo seguro de función global
      if (typeof window.cargarDatosYRenderizar === "function") {
        window.cargarDatosYRenderizar();
      } else {
        // Fallback: limpiamos el formulario y subimos
        form_cot.reset();
        setCostoOperativoValor("—");
        showCohAlert(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } else {
      const errorData = await response.json().catch(() => ({}));
      console.error("Error de validación del servidor:", errorData);
      Swal.fire({
        icon: "error",
        text: "No se pudo realizar la cotización."
      })
    }
  } catch (e) {
    console.error("Error al realizar la cotización:", e);
    Swal.fire({
        icon: "error",
        text: "Error de conexión con el servidor."
      })
  }
});

// ==========================
// Cargar opciones iniciales
// ==========================
let manoDeObra = {
  "apoyoTierra": null,
  "pilotaje": null
}

async function cargarManoObra() {
  try{
    const res = await fetch(`${API_BASE}/api/costos/parametros/mano-obra/`, {headers: authHeaders()})
    const data = await res.json().catch(() => ({}))
    const v = data?.valores ?? {}

    manoDeObra.apoyoTierra = Number(v.Apoyo ?? 0 )
    manoDeObra.pilotaje = Number(v.Pilotaje ?? 0 )

  } catch (e){
    console.error("Error al cargar datos de Mano de Obra:", e)
  }
}

async function cargarOpciones() {
  try {
    const [t_prod_res, t_serv_res, aeronaves_res, tiempos_res] = await Promise.all([
      fetch(`${API_BASE}/api/tipo_productos/`, { headers: authHeaders() }),
      fetch(`${API_BASE}/api/tipo_servicios/`, { headers: authHeaders() }),
      fetch(`${API_BASE}/api/aeronaves/`, { headers: authHeaders() }),
      fetch(`${API_BASE}/api/tiempos/`, { headers: authHeaders() }),
    ]);

    if (!t_prod_res.ok || !t_serv_res.ok || !aeronaves_res.ok || !tiempos_res.ok ) {
      console.error("Error al cargar opciones", {
        t_prod: t_prod_res.status,
        t_serv: t_serv_res.status,
        aero: aeronaves_res.status,
        tiempos: tiempos_res.status,
        
      });
      Swal.fire({
        icon: "error",
        text: "Error al cargar opciones."
      })
      return;
    }

    const [prod, serv, aeronaves, tiempos] = await Promise.all([
      t_prod_res.json(),
      t_serv_res.json(),
      aeronaves_res.json(),
      tiempos_res.json(),
      
    ]);

    a_data = aeronaves;
    t_data = tiempos;
    tp_data = prod;

    // Producto
    const selectProducto = tipo_producto.value;
    tipo_producto.innerHTML =
      '<option value="">-- Seleccioná --</option>' +
      prod.map((i) => `<option value="${i.id}">${i.nombre}</option>`).join("");
    tipo_producto.value = selectProducto;

    // Servicio
    const selectServicio = tipo_servicio.value;
    tipo_servicio.innerHTML =
      '<option value="">-- Seleccioná --</option>' +
      serv.map((i) => `<option value="${i.id}">${i.nombre}</option>`).join("");
    tipo_servicio.value = selectServicio;

    // Aeronave
    const selectAeronave = aeronaveEl.value;
    aeronaveEl.innerHTML =
      '<option value="">-- Seleccioná --</option>' +
      aeronaves.map((i) => `<option value="${i.id}">${i.nombre}</option>`).join("");
    aeronaveEl.value = selectAeronave;

    // Tiempos
    const selectTiempo = tiempoEl.value;
    tiempoEl.innerHTML =
      '<option value="">-- Seleccioná --</option>' +
      tiempos.map((i) => `<option value="${i.id}">${i.nombre_de_medición}</option>`).join("");
    tiempoEl.value = selectTiempo;

    // Si ya había una aeronave seleccionada, refresco sus datos y costo operativo
    actualizarAeronaves();
    actualizarCostoOperativoActual();
  } catch (e) {
    console.error("Error al cargar opciones:", e);
    Swal.fire({
      icon: "error",
      text: "Error de conexión con el servidor."
    })
  }
}

// ==========================
// Actualizaciones por cambios
// ==========================
function actualizarAeronaves() {
  const aeroID = aeronaveEl.value;

  if (!aeroID) {
    v_trabajo.value = "";
    f_cobertura.value = "";
    vol_tolva.textContent = " ... ";
    setCostoOperativoValor("—");
    showCohAlert(false);
    return;
  }
  const aeroSeleccionada = a_data.find((i) => String(i.id) === String(aeroID));

  if (!aeroSeleccionada) return
  
  vol_tolva.textContent = aeroSeleccionada.volumen_tolva ?? " … ";
  
  v_trabajo.value = aeroSeleccionada.velocidad_de_trabajo ?? "";
  f_cobertura.value = aeroSeleccionada.franja_de_cobertura ?? "";
}

async function actualizarCostoOperativoActual() {
  const aeroID = aeronaveEl.value;

  if (!aeroID) {
    setCostoOperativoValor("—", true);
    showCohAlert(false);
    return;
  }

  try {
    const res = await fetch(
      `${API_BASE}/api/aeronaves/${encodeURIComponent(aeroID)}/costo-operativo-actual/`,
      { headers: authHeaders() }
    );

    if (res.status === 404) {
      showCohAlert(true);
      setCostoOperativoValor("—", false);
      return;
    }

    if (!res.ok) {
      console.error("Error al obtener costo operativo actual. Status:", res.status);
      showCohAlert(true);
      setCostoOperativoValor("—", false);
      return;
    }

    const data = await res.json();
    const valor = data?.costo_operativo?.costo_por_hora ?? null;

    if (valor) {
      setCostoOperativoValor(valor, true);
      showCohAlert(false);
    } else {
      showCohAlert(true);
      setCostoOperativoValor("—", true);
    }
  } catch (e) {
    console.error("Error al consultar costo operativo actual:", e);
    showCohAlert(true);
    setCostoOperativoValor("—", false);
  }
}

function calcularCargaTolva() {
  const productoID = tipo_producto.value;
  const aeronaveID = aeronaveEl.value;

  if (!productoID || !aeronaveID) {
    c_tolva.textContent = " ... ";
    return;
  }
  const productoSeleccionado = tp_data.find((i) => String(i.id) === String(productoID));
  const aeronaveSeleccionada = a_data.find((i) => String(i.id) === String(aeronaveID));

  if (!productoSeleccionado || !aeronaveSeleccionada) {
    c_tolva.textContent = " ... ";
    return;
  }

  const pesoHecto = Number(productoSeleccionado.peso_hectolitrico) || 0;
  const volTolva = Number(aeronaveSeleccionada.volumen_tolva) || 0;
  const calc = pesoHecto * volTolva;

  c_tolva.textContent = Number.isFinite(calc) ? calc : " ... ";
}

function actualizarTiempos() {
  const tiempoID = tiempoEl.value;

  if (!tiempoID) {
    t_rodaje.textContent = " ... ";
    t_viraje.textContent = " ... ";
    t_carga.textContent = " ... ";
    t_medicion.textContent = " ... ";
    return;
  }
  const tiempo_seleccionado = t_data.find((i) => String(i.id) === String(tiempoID));
  if (tiempo_seleccionado) {
    t_rodaje.textContent = `${tiempo_seleccionado.rodaje}`;
    t_viraje.textContent = `${tiempo_seleccionado.viraje}`;
    t_carga.textContent = `${tiempo_seleccionado.carga}`;
    t_medicion.textContent = `${tiempo_seleccionado.nombre_de_medición}`;
  }
}

// ==========================
// Inicialización
// ==========================
cargarOpciones();
aeronaveEl.addEventListener("change", () => {
  actualizarAeronaves();
  actualizarCostoOperativoActual();
  calcularCargaTolva(); // también recalcula carga_tolva según aeronave/producto
});
if (aeronaveEl.value) {
  actualizarCostoOperativoActual();
}
tipo_producto.addEventListener("change", calcularCargaTolva);
tiempoEl.addEventListener("change", actualizarTiempos);
cargarManoObra()
