const historialEl= document.getElementById("historial")
const contenedor = document.getElementById("metricas")
const btnDescargar = document.getElementById("btnDescargarExcel")
const API_BASE = window.COTIZAIR_CONFIG?.API_BASE_URL || "http://127.0.0.1:8000";

function authHeaders(extra = {}) {
  const headers = { ...extra };
  const token = localStorage.getItem("access");
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

async function apiFetch(endpoint, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}/${endpoint}`, {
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
    alert("Tu sesión expiró. Iniciá sesión nuevamente.");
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

function formatearFecha(fechaStr) {
    const [fecha] = fechaStr.split("T");
    const [anio, mes, dia] = fecha.split("-");
    return `${dia}/${mes}/${anio}`;
}

function formatearHs(hsStr) {
  const bruto = parseFloat(hsStr);
  const hs = Math.floor(bruto);                 
  const min = Math.round((bruto - hs) * 60);     
  const minFmt = String(min).padStart(2, "0");   
  return `${hs}:${minFmt}`;
}

function crearHistorial(item){
    const fechaFormateada = formatearFecha(item.fecha)
    const fechaTrReFormateada = formatearFecha(item.fecha_trabajo_realizado)
    const totalHsTrabajoFormateada = formatearHs(item.total_hs_trabajo)
    const row = document.createElement("tr")

    row.innerHTML= `
        <th scope="row">${fechaFormateada}</th>
        <td>${item.nombre_cliente}</td>
        <td>${item.t_servicio}</td>
        <td>$ ${item.facturacion_final}</td>
        <td class="p-0 m-0">
            <button type="button" class="btn w-100 h-100 btn-hover" data-bs-toggle="dropdown" aria-expanded="false"><i class="bi bi-chevron-double-down"></i></button>
            <ul class="dropdown-menu dropdown-menu-end px-3 pt-3">
              <table class="table table-striped border border-1 rounded">
                <tr><th>Trabajo Realizado:</th><td>${fechaTrReFormateada}</td></tr>
                <tr><th>Producto:</th><td>${item.t_producto}</td></tr>
                <tr><th>Aeronave:</th><td>${item.aeronave}</td></tr>
                <tr><th>Comentario:</th><td class="overflow-auto" style="max-width: 200px;">${item.comentario_opcional}</td></tr>
                <tr><th>Hectáreas:</th><td>${item.has} has</td></tr>
                <tr><th>Distancia al Lote:</th><td>${item.distancia_lote} km</td></tr>
                <tr><th>Costo por Hora:</th><td>$ ${item.costo_h_trabajo}</td></tr>
                <tr><th>Total de Horas Trabajadas:</th><td> ${totalHsTrabajoFormateada} hs</td></tr>
                <tr><th>Cantidad de Cargas:</th><td>${item.cant_cargas} cargas</td></tr>
                <tr><th>Tarifa Sugerida:</th><td>$ ${item.tarifa_sug}</td></tr>
                <tr><th>Tarifa Ofrecida:</th><td>$ ${item.tarifa_of}</td></tr>
              </table>
            </ul>
        </td>

    `
    return row
}

async function cargarHistorial() {
    try{
        let historial = await apiFetch(`api/historiales/`)

        historialEl.innerHTML = ""

        // Si no hay datos
        if (!historial.length) {
          historialEl.innerHTML = `<p class="alert alert-secondary w-100 text-center"> No hay historial registrado.</p>`
          return;
        }

        // Crear tabla
        const tabla = document.createElement("table");
        tabla.className = "table table-striped border border-1 rounded";

        tabla.innerHTML = `
            <thead>
                <tr>
                    <th>Fecha</th>
                    <th>Nombre del Cliente</th>
                    <th>Servicio Realizado</th>
                    <th>Facturación</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        `;

        const tbody = tabla.querySelector("tbody");

        // Agregar cada fila al tbody
        historial.forEach(item => {
            tbody.prepend(crearHistorial(item));
        });

        historialEl.appendChild(tabla);
        } catch (err){
            console.error("Error cargando historial:", err);
            historialEl.innerHTML = `<p class="text-danger">Error al cargar el historial.</p>`
        }
    }

// Excel
btnDescargar.addEventListener("click", descargarExcel)

async function descargarExcel() {
  try{
    const response = await fetch(`${API_BASE}/api/descargar_historial/`,{
      method: "GET",
      headers: authHeaders()
    })

    if(response.status=== 401){
      alert("Tu sesión expiró. Iniciá sesión nuevamente.");
      window.location.href = "/usuarios/login/";
      return
    }
    if (!response.ok) {
      throw new Error("Error al descargar Excel");
    }
    // Convertir respuesta en archivo binario
        const blob = await response.blob();
        // Crear URL temporal
        const url = window.URL.createObjectURL(blob);
        // Crear link invisible
        const a = document.createElement("a");
        a.href = url;
        // Nombre archivo
        a.download = "historial.xlsx";
        document.body.appendChild(a)
        // Descargar
        a.click()
        // Limpiar
        a.remove()
        window.URL.revokeObjectURL(url)
  }catch(error){
    console.error("Error descargando Excel:", error)
    alert("No se pudo descargar el Excel del historial.")
  }
}

// Excel
btnDescargar.addEventListener("click", descargarExcel)

async function descargarExcel() {
  try{
    const response = await fetch(`${API_BASE}/api/descargar_historial/`,{
      method: "GET",
      headers: authHeaders()
    })

    if(response.status=== 401){
      alert("Tu sesión expiró. Iniciá sesión nuevamente.");
      window.location.href = "/usuarios/login/";
      return
    }
    if (!response.ok) {
      throw new Error("Error al descargar Excel");
    }
    // Convertir respuesta en archivo binario
        const blob = await response.blob();
        // Crear URL temporal
        const url = window.URL.createObjectURL(blob);
        // Crear link invisible
        const a = document.createElement("a");
        a.href = url;
        // Nombre archivo
        a.download = "historial.xlsx";
        document.body.appendChild(a)
        // Descargar
        a.click()
        // Limpiar
        a.remove()
        window.URL.revokeObjectURL(url)
  }catch(error){
    console.error("Error descargando Excel:", error)
    alert("No se pudo descargar el Excel del historial.")
  }
}

// Metricas

document.addEventListener("DOMContentLoaded", () => {
    cargarMetricas();
    cargarHistorial()
});

function obtenerSemanaISO(fechaStr) {
  const fecha = new Date(fechaStr);
  const año = fecha.getFullYear();

  // Día en formato ISO
  const dia = fecha.getDay() === 0 ? 7 : fecha.getDay();

  // Fecha del jueves de esta semana
  fecha.setDate(fecha.getDate() + 4 - dia);

  const inicioAño = new Date(Date.UTC(año, 0, 1));
  const diff = (fecha - inicioAño) / 86400000;

  return `${año}-S${Math.ceil(diff / 7)}`;
}

function obtenerMes(fechaStr) {
  const f = new Date(fechaStr);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}`;
}

function obtenerTrimestre(fechaStr) {
  const f = new Date(fechaStr);
  const trimestre = Math.floor(f.getMonth() / 3) + 1;
  return `${f.getFullYear()}-T${trimestre}`;
}

function obtenerAño(fechaStr) {
  const f = new Date(fechaStr)
  return `${f.getFullYear()}`;
}

async function cargarMetricas() {
  contenedor.innerHTML = `<p class="text-center">Cargando métricas...</p>`;
  try {
      const data = await apiFetch("api/historiales/chart/");
      const registros = data.historial;
      
      // Agrupamiento por fecha
      const porFecha = {};
      const mensual = {};
      const cantidadMensual = {}
      const trimestral = {};
      const anual = {};
      const porCliente = {};
      const servicios = {};
      const productos = {}
      const tarifasSug = [];
      const tarifasOf = [];

      registros.forEach(r => {
          // Normalizamos fecha
          const fecha = r.fecha;
          if (!porFecha[fecha]) {
              porFecha[fecha] = { has: 0, facturacion: 0, cantidad: 0 };
          }
          porFecha[fecha].has += r.has;
          porFecha[fecha].facturacion += r.facturacion_final;
          porFecha[fecha].cantidad += 1

          // --- Agrupar por cantidad mensual
          const cantMes = obtenerMes(r.fecha)
          if (!cantidadMensual[cantMes]) cantidadMensual[cantMes] = 0
          cantidadMensual[cantMes]++

          // --- Agrupar por mes ---
          const mes = obtenerMes(r.fecha);
          if (!mensual[mes]) mensual[mes] = 0;
          mensual[mes] += r.facturacion_final;

          // --- Agrupar por trimestre ---
          const tri = obtenerTrimestre(r.fecha);
          if (!trimestral[tri]) trimestral[tri] = 0;
          trimestral[tri] += r.facturacion_final;

          // --- Agrupar por Año
          const anu = obtenerAño(r.fecha);
          if (!anual[anu]) anual[anu] = 0;
          anual[anu] += r.facturacion_final;

          // Por cliente
          if (!porCliente[r.nombre_cliente]) {
              porCliente[r.nombre_cliente] = 0;
          }
          porCliente[r.nombre_cliente] += r.has;

          // Tarifas
          tarifasSug.push(r.tarifa_sug);
          tarifasOf.push(r.tarifa_of);

          // Tipo de servicio
          if (!servicios[r.t_servicio]) {
              servicios[r.t_servicio] = 0;
          }
          servicios[r.t_servicio]++;

          // Tipo de productos
          if (!productos[r.t_producto]){
            productos[r.t_producto] = 0
          }
          productos[r.t_producto]++
      });

      // Fechas ordenadas
      const fechas = Object.keys(porFecha);

      contenedor.innerHTML = ""; 
      contenedor.innerHTML = `
          <div class="accordion" id="accordionMetricas">
            <div class="accordion-item">
              <h2 class="accordion-header">
                <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#chartFact">
                  Facturación
                </button>
              </h2>
              <div id="chartFact" class="accordion-collapse collapse">
                <div class="accordion-body">
                  <div class="mt-3"><canvas id="graficoMensual"></canvas></div>
                  <div class="my-3"><canvas id="graficoTrimestral"></canvas></div>
                  <div class="mt-3"><canvas id="graficoAnual"></canvas></div>
                </div>
              </div>
            </div>
            <div class="accordion-item">
              <h2 class="accordion-header">
                <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#chartCant">
                  Cantidad de trabajos
                </button>
              </h2>
              <div id="chartCant" class="accordion-collapse collapse">
                <div class="accordion-body">
                  <canvas id="graficoCantidad"></canvas>
                </div>
              </div>
            </div>
            <div class="accordion-item">
              <h2 class="accordion-header">
                <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#chartClientes">
                  Hectáreas por cliente
                </button>
              </h2>
              <div id="chartClientes" class="accordion-collapse collapse">
                <div class="accordion-body">
                  <canvas id="graficoClientes"></canvas>
                </div>
              </div>
            </div>
            <div class="accordion-item">
              <h2 class="accordion-header">
                <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#chartTarifas">
                  Tarifas sugeridas vs ofrecidas
                </button>
              </h2>
              <div id="chartTarifas" class="accordion-collapse collapse">
                <div class="accordion-body">
                  <canvas id="graficoTarifas"></canvas>
                </div>
              </div>
            </div>
            <div class="accordion-item">
              <h2 class="accordion-header">
                <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#chartServicios">
                  Tipos de servicios y Productos
                </button>
              </h2>
              <div id="chartServicios" class="accordion-collapse collapse ">
                <div class="row accordion-body">
                  <div class="col-6 p-0 w-50 m-auto"><canvas id="graficoServicios"></canvas></div>
                  <div class="col-6 p-0 w-50 m-auto"><canvas id="graficoProductos"></canvas></div>
                </div>
              </div>
            </div>
          </div>
          `;

      const graficoMensual = document.getElementById("graficoMensual");
      const graficoTrimestral = document.getElementById("graficoTrimestral");
      const graficoAnual = document.getElementById("graficoAnual");
      const graficoCantidad = document.getElementById("graficoCantidad");
      const graficoClientes = document.getElementById("graficoClientes");
      const graficoTarifas = document.getElementById("graficoTarifas");
      const graficoServicios = document.getElementById("graficoServicios");
      const graficoProductos = document.getElementById("graficoProductos");
      
      // ---------- GRAFICO 2: FACTURACIÓN ----------
      new Chart(graficoMensual, {
        type: "bar",
        data: {
          labels: Object.keys(mensual),
          datasets: [{
            label: "Facturación Mensual ($)",
            data: Object.values(mensual)
          }]
        }
      });

      new Chart(graficoTrimestral, {
        type: "bar",
        data: {
          labels: Object.keys(trimestral),
          datasets: [{
            label: "Facturación Trimestral ($)",
            data: Object.values(trimestral)
          }]
        }
      });

      new Chart(graficoAnual, {
          type: "bar",
          data: {
              labels: Object.keys(anual), 
              datasets: [{
                  label: "Facturación Anual ($)",
                  data: Object.values(anual)
              }]
          }
      });

      // ---------- GRAFICO 3: CANTIDAD DE TRABAJOS ----------
      new Chart(graficoCantidad, {
          type: "bar",
          data: {
              labels: Object.keys(cantidadMensual),
              datasets: [{
                  label: "Cantidad de trabajos mensuales",
                  data: Object.values(cantidadMensual),
                  borderWidth: 1
              }]
          }
      });

      // ---------- GRAFICO 4: HAS POR CLIENTE ----------
      new Chart(graficoClientes, {
          type: "bar",
          data: {
              labels: Object.keys(porCliente),
              datasets: [{
                  label: "Hectáreas trabajadas por cliente",
                  data: Object.values(porCliente),
                  borderWidth: 1
              }]
          }
      });
      
      // ---------- GRAFICO 5: TARIFA SUGERIDA vs OFRECIDA ----------
      new Chart(graficoTarifas, {
          type: "line",
          data: {
              labels: registros.map(r => r.fecha),
              datasets: [
                  {
                      label: "Tarifa sugerida",
                      data: tarifasSug,
                      borderWidth: 2
                  },
                  {
                      label: "Tarifa ofrecida",
                      data: tarifasOf,
                      borderWidth: 2
                  }
              ]
          }
      });
      
      // ---------- GRAFICO 6: SERVICIOS Y PRODUCTOS ----------
      new Chart(graficoServicios, {
          type: "pie",
          data: {
              labels: Object.keys(servicios),
              datasets: [{
                  label: "Servicios",
                  data: Object.values(servicios)
              }]
          }
      });
      
      new Chart(graficoProductos, {
          type: "pie",
          data: {
              labels: Object.keys(productos),
              datasets: [{
                  label: "Productos",
                  data: Object.values(productos)
              }]
          }
      });
  }
  catch (error) {
      console.error("Error cargando métricas:", error);
  }
}
