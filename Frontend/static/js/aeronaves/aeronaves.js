// ====== Wrapper global de fetch: agrega Authorization a TODAS las requests (FIX) ======
(function () {
  const _fetch = window.fetch;
  window.fetch = function (input, init = {}) {
    const access = localStorage.getItem('access');
    init.headers = init.headers || {};

    // Normalizamos headers (Headers o objeto plano)
    if (init.headers instanceof Headers) {
      if (access) init.headers.set('Authorization', `Bearer ${access}`);
    } else {
      if (access) init.headers['Authorization'] = `Bearer ${access}`; // <-- FIX: sin paréntesis extra
    }
    return _fetch(input, init);
  };
  console.log('fetch wrapper activo (aeronaves.js v6-fix)');
})();

// ====== Código de Aeronaves ======
document.addEventListener("DOMContentLoaded", () => {
    console.log("aeronaves.js cargado (v6-fix)");

    // === DOM ===
    const lista = document.getElementById("listaAeronaves");
    const form = document.getElementById("formAeronave");
    const seccionListado = document.getElementById("seccionListado");
    const seccionFormulario = document.getElementById("seccionFormulario");
    const btnNueva = document.getElementById("btnNuevaAeronave");
    const btnCancelar = document.getElementById("btnCancelar");
    const aeronaveIdEl = document.getElementById("aeronaveId");
    const btnGuardar = document.getElementById("btnGuardar");

    const nombreEl = document.getElementById("nombre");
    const tipoCombustibleEl = document.getElementById("tipoCombustible");
    const tipoAceiteEl = document.getElementById("tipoAceite");
    const consumoCombEl = document.getElementById("consumoCombustible");
    const consumoAceiteEl = document.getElementById("consumoAceite");
    const horasEl = document.getElementById("horasVoladas");
    const valorEl = document.getElementById("valorAeronave");
    const revision100El = document.getElementById("revision100");
    const tiempoRevMotorEl = document.getElementById("tiempoRevisionMotor");
    const costoRevMotorEl = document.getElementById("costoRevisionMotor");
    const tiempoRevHeliceEl = document.getElementById("tiempoRevisionHelice");
    const costoRevHeliceEl = document.getElementById("costoRevisionHelice");
    const volumenTolvaEl = document.getElementById("volumenTolva");
    const franjaEl = document.getElementById("franjaCobertura");
    const velocidadEl = document.getElementById("velocidadTrabajo");

    // === API ===
    const API_BASE = window.COTIZAIR_CONFIG?.API_ROOT_URL || "http://127.0.0.1:8000/api";
    const END_COMBUSTIBLES = `${API_BASE}/combustibles/`;
    const END_ACEITES = `${API_BASE}/aceites/`;
    const END_AERONAVES = `${API_BASE}/aeronaves/`;

    // === Auth / Login ===
    const getAccess = () => localStorage.getItem("access");
    const LOGIN_URL = "/usuarios/login/"; // ajustá si tu login tiene otra ruta

    function authHeadersJSON() {
        // Content-Type; Authorization lo agrega el wrapper
        return { "Content-Type": "application/json" };
    }
    function manejar401(res) {
        if (res.status === 401) {
            Swal.fire({
                icon: 'error',
                title: 'Sesión expirada',
                text: 'Tu sesión no está activa o el token expiró. Inicia sesión nuevamente',
                confirmButtonText: 'Ir al Login'
            }).then(() => {
                if (LOGIN_URL) window.location.href = LOGIN_URL;
            });
            return true;
        }
        return false; 
    } 

    // token presente?
    const _tok = getAccess();
    console.log("access token presente?", _tok ? (_tok.slice(0, 12) + "...") : "NO");
    if (!_tok) {
        if (LOGIN_URL) window.location.href = LOGIN_URL;
        return;
    }

    let aeronavesData = [];

    // === Validaciones ===
    const camposNumericos = [
        consumoCombEl, consumoAceiteEl, horasEl, valorEl, revision100El,
        tiempoRevMotorEl, costoRevMotorEl, tiempoRevHeliceEl,
        costoRevHeliceEl, volumenTolvaEl, franjaEl, velocidadEl
    ];

    function validarCampoEnTiempoReal(e) {
        const input = e.target;
        const valor = parseFloat(input.value);

        if (valor < 0) {
            input.setCustomValidity('El valor no puede ser negativo.');
            input.reportValidity();
            return;
        }
        if (input.id === 'franjaCobertura' && valor >= 10000) {
            input.setCustomValidity('El valor debe ser menor a 10,000 m.');
            input.reportValidity();
            return;
        }
        input.setCustomValidity('');
    }
    camposNumericos.forEach(campo => campo.addEventListener('input', validarCampoEnTiempoReal));

    // === UI ===
    function mostrarFormulario(aeronave = null) {
        seccionListado.classList.add("d-none");
        seccionFormulario.classList.remove("d-none");
        form.reset();

        form.classList.remove('was-validated');
        camposNumericos.forEach(campo => campo.setCustomValidity(''));

        if (aeronave) {
            aeronaveIdEl.value = aeronave.id;
            btnGuardar.textContent = "Actualizar Aeronave";
            nombreEl.value = aeronave.nombre;
            tipoCombustibleEl.value = aeronave.tipo_de_combustible?.id ?? aeronave.tipo_de_combustible;
            tipoAceiteEl.value = aeronave.tipo_de_aceite?.id ?? aeronave.tipo_de_aceite;
            consumoCombEl.value = aeronave.consumo_de_combustible;
            consumoAceiteEl.value = aeronave.consumo_de_aceite_y_recambio;
            horasEl.value = aeronave.horas_voladas_anuales;
            valorEl.value = aeronave.valor_aeronave;
            revision100El.value = aeronave.revision_100horas_y_repuestos;
            tiempoRevMotorEl.value = aeronave.tiempo_revision_del_motor;
            costoRevMotorEl.value = aeronave.costo_revision_del_motor;
            tiempoRevHeliceEl.value = aeronave.tiempo_revision_helice;
            costoRevHeliceEl.value = aeronave.costo_revision_helice;
            volumenTolvaEl.value = aeronave.volumen_tolva;
            franjaEl.value = aeronave.franja_de_cobertura;
            velocidadEl.value = aeronave.velocidad_de_trabajo;
        } else {
            aeronaveIdEl.value = "";
            btnGuardar.textContent = "Guardar Aeronave";
        }
        cargarOpciones();
    }

    function mostrarListado() {
        seccionFormulario.classList.add("d-none");
        seccionListado.classList.remove("d-none");
    }

    // === Datos ===
    async function cargarOpciones() {
        try {
            // Públicos por ahora; si luego los protegés, el wrapper ya agrega Authorization
            const [combRes, aceRes] = await Promise.all([
                fetch(END_COMBUSTIBLES),
                fetch(END_ACEITES)
            ]);

            if (!combRes.ok || !aceRes.ok) return console.error("Error cargando opciones");

            const combustibles = await combRes.json();
            const aceites = await aceRes.json();

            const selectedCombustibleId = tipoCombustibleEl.value;
            tipoCombustibleEl.innerHTML = '<option value="">-- Seleccioná --</option>' +
                combustibles.map(c => `<option value="${c.id}">${c.nombre}</option>`).join("");
            tipoCombustibleEl.value = selectedCombustibleId;

            const selectedAceiteId = tipoAceiteEl.value;
            tipoAceiteEl.innerHTML = '<option value="">-- Seleccioná --</option>' +
                aceites.map(a => `<option value="${a.id}">${a.nombre}</option>`).join("");
            tipoAceiteEl.value = selectedAceiteId;
        } catch (err) {
            console.error("Error en cargarOpciones:", err);
        }
    }

    async function listarAeronaves() {
        try {
            const res = await fetch(END_AERONAVES); // wrapper añade Authorization
            if (manejar401(res)) return;

            if (!res.ok) {
                lista.innerHTML = `<div class="text-danger text-center">Error al cargar aeronaves (${res.status})</div>`;
                return;
            }
            aeronavesData = await res.json();
            if (!Array.isArray(aeronavesData) || aeronavesData.length === 0) {
                lista.innerHTML = `<p class="text-muted text-center py-3">No hay aeronaves registradas.</p>`;
                return;
            }

            lista.innerHTML = aeronavesData.map(a => `
                <div class="card shadow-sm border-0">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-start mb-2 border-bottom pb-2">
                            <h5 class="fw-bold text-primary">${a.nombre}</h5>
                            <div>
                                <button class="btn btn-editar btn-sm me-2 btnEditar text-white" data-id="${a.id}"><i class="bi bi-pencil-square"></i> Editar</button>
                                <button class="btn btn-danger btn-sm btnEliminar" data-id="${a.id}"><i class="bi bi-trash3-fill"></i> Eliminar</button>
                            </div>
                        </div>
                        <div class="row small text-secondary">
                            <div class="col">Combustible: <strong>${a.tipo_de_combustible_nombre ?? '-'}</strong></div>
                            <div class="col">Aceite: <strong>${a.tipo_de_aceite_nombre ?? '-'}</strong></div>
                            <div class="col">Valor: <strong class="text-success">$${(a.valor_aeronave ?? 0).toLocaleString('es-AR')}</strong></div>
                            <div class="col">Horas: ${(a.horas_voladas_anuales ?? 0)} h</div>
                            <div class="col">Consumo: ${(a.consumo_de_combustible ?? 0)} L/h</div>
                        </div>
                    </div>
                </div>
            `).join("");

            document.querySelectorAll(".btnEliminar").forEach(btn => {
                btn.addEventListener("click", async () => {
                    const result = await Swal.fire({
                        title: '¿Eliminar aeronave?',
                        text: 'Esta acción no se puede deshacer.',
                        icon: 'warning',
                        showCancelButton: true,
                        confirmButtonColor: '#d33',
                        confirmButtonText: 'Sí, eliminar',
                        cancelButtonText: 'Cancelar'
                    });
                    
                    if (result.isConfirmed) {
                        try {
                            const r = await fetch(`${END_AERONAVES}${btn.dataset.id}/`,{ method: "DELETE"});
                            if (manejar401(r)) return;

                            if (r.ok) {
                                Swal.fire('Eliminado', 'La aeronave ha sido borrada.', 'success');
                                listarAeronaves();
                            } else {
                                Swal.fire('Error', 'No se puede eliminar el registro.', 'error');
                            }
                        } catch (err) {
                            console.error(err);
                            Swal.fire('Error', 'Ocurrió un error inesperado.', 'error');
                        } 

                    }
                });
            });


            document.querySelectorAll(".btnEditar").forEach(btn => {
                btn.addEventListener("click", () => {
                    const id = parseInt(btn.dataset.id);
                    const aeronaveAEditar = aeronavesData.find(a => a.id === id);
                    if (aeronaveAEditar) mostrarFormulario(aeronaveAEditar);
                });
            });
        } catch (err) {
            console.error("listarAeronaves error:", err);
        }
    }

    // --- Submit (crear/editar) ---
    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        // Re-validación
        let esValido = true;
        for (const campo of camposNumericos) {
            const valor = parseFloat(campo.value);
            if (valor < 0) {
                campo.setCustomValidity('El valor no puede ser negativo.');
                esValido = false;
            } else if (campo.id === 'franjaCobertura' && valor >= 10000) {
                campo.setCustomValidity('El valor debe ser menor a 10,000.');
                esValido = false;
            } else if (campo.checkValidity()) {
                campo.setCustomValidity('');
            }
        }
        if (!form.checkValidity() || !esValido) {
            e.stopPropagation();
            form.classList.add('was-validated');
            const primerError = form.querySelector(':invalid');
            if (primerError) primerError.focus();
            return;
        }
        form.classList.remove('was-validated');

        const payload = {
            nombre: nombreEl.value,
            tipo_de_combustible: parseInt(tipoCombustibleEl.value),
            tipo_de_aceite: parseInt(tipoAceiteEl.value),
            consumo_de_combustible: parseFloat(consumoCombEl.value) || 0,
            consumo_de_aceite_y_recambio: parseFloat(consumoAceiteEl.value) || 0,
            horas_voladas_anuales: parseFloat(horasEl.value) || 0,
            valor_aeronave: parseFloat(valorEl.value) || 0,
            // en el modelo es TextField: mandamos string, no número
            revision_100horas_y_repuestos: String(revision100El.value ?? ''),
            tiempo_revision_del_motor: parseFloat(tiempoRevMotorEl.value) || 0,
            costo_revision_del_motor: parseFloat(costoRevMotorEl.value) || 0,
            tiempo_revision_helice: parseFloat(tiempoRevHeliceEl.value) || 0,
            costo_revision_helice: parseFloat(costoRevHeliceEl.value) || 0,
            volumen_tolva: parseFloat(volumenTolvaEl.value) || 0,
            franja_de_cobertura: parseFloat(franjaEl.value) || 0,
            velocidad_de_trabajo: parseFloat(velocidadEl.value) || 0
        };

        const isEdit = !!aeronaveIdEl.value;
        const method = isEdit ? "PUT" : "POST";
        const url = isEdit ? `${END_AERONAVES}${aeronaveIdEl.value}/` : END_AERONAVES;

        try {
            const res = await fetch(url, {
                method,
                headers: authHeadersJSON(), 
                body: JSON.stringify(payload)
            });

            if (manejar401(res)) return;

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                console.error("Error del backend:", errorData);
                
                
                const errorMensaje = typeof errorData === "object"
                    ? Object.entries(errorData).map(([campo, errores]) => {
                        const msg = Array.isArray(errores) ? errores.join(', ') : errores;
                        return `<b>${campo}:</b> ${msg}`;
                    }).join('<br>')
                    : String(errorData);

                
                Swal.fire({
                    icon: 'error',
                    title: 'Error al guardar',
                    html: errorMensaje,
                    confirmButtonColor: '#3085d6'
                });
                return;
            }

            
            Swal.fire({
                icon: 'success',
                title: '¡Operación exitosa!',
                text: `La aeronave fue ${isEdit ? 'actualizada' : 'creada'} correctamente.`,
                timer: 2000, 
                showConfirmButton: false
            });

            mostrarListado();
            form.reset();
            listarAeronaves();

        } catch (err) {
            console.error(err);
            
            Swal.fire({
                icon: 'error',
                title: 'Error de red',
                text: 'No se pudo conectar con el servidor. Verificá tu conexión.'
            });
        }
    }); 
    // === Listeners ===
    btnNueva.addEventListener("click", () => mostrarFormulario(null));
    btnCancelar.addEventListener("click", () => mostrarListado());

    // === Init ===
    cargarOpciones();
    listarAeronaves();
});
