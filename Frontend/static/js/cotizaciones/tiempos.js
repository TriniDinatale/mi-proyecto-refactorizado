document.addEventListener("DOMContentLoaded", () => {
    // === Elementos ===
    const lista = document.getElementById("listaTiempos");
    const form = document.getElementById("formTiempo");
    const seccionListado = document.getElementById("seccionListado");
    const seccionFormulario = document.getElementById("seccionFormulario");
    const btnNueva = document.getElementById("btnNuevoTiempo");
    const btnCancelar = document.getElementById("btnCancelar");
    const tiempoIdEl = document.getElementById("tiempoId");
    const btnGuardar = document.getElementById("btnGuardar");

    // Campos del formulario
    const nombreEl = document.getElementById("nombreMedicion");
    const cargaEl = document.getElementById("tiempoCarga");
    const rodajeEl = document.getElementById("tiempoRodaje");
    const virajeEl = document.getElementById("tiempoViraje");

    // === API ===
    const API_BASE = window.COTIZAIR_CONFIG?.API_ROOT_URL || "http://127.0.0.1:8000/api";
    // Asumiendo que el endpoint de tu API para Tiempos es este
    const END_TIEMPOS = `${API_BASE}/tiempos/`; 

    let tiemposData = [];

    // === Lista de campos numéricos ===
    const camposNumericos = [
        cargaEl, rodajeEl, virajeEl
    ];

    // --- Función de validación en tiempo real ---
    function validarCampoEnTiempoReal(e) {
        const input = e.target;
        const valor = parseFloat(input.value);

        // 1. Validación de negativos
        if (valor < 0) {
            input.setCustomValidity('El valor no puede ser negativo.');
            input.reportValidity(); // Muestra el error
            return;
        }

        // 2. Si todo está OK, limpiar errores
        input.setCustomValidity('');
    }

    // --- Asignar el listener a cada campo numérico ---
    camposNumericos.forEach(campo => {
        campo.addEventListener('input', validarCampoEnTiempoReal);
    });

    // === Función para mostrar formulario (Crear o Editar) ===
    function mostrarFormulario(tiempo = null) {
        seccionListado.classList.add("d-none");
        seccionFormulario.classList.remove("d-none");
        form.reset();

        // Limpiar estilos de error
        form.classList.remove('was-validated');
        camposNumericos.forEach(campo => {
            campo.setCustomValidity('');
        });

        if (tiempo) {
            // Modo Edición
            tiempoIdEl.value = tiempo.id;
            btnGuardar.textContent = "Actualizar Medición";
            nombreEl.value = tiempo.nombre_de_medición;
            cargaEl.value = tiempo.carga;
            rodajeEl.value = tiempo.rodaje;
            virajeEl.value = tiempo.viraje;
        } else {
            // Modo Creación
            tiempoIdEl.value = "";
            btnGuardar.textContent = "Guardar Medición";
        }
    }

    // === Función para mostrar el listado ===
    function mostrarListado() {
        seccionFormulario.classList.add("d-none");
        seccionListado.classList.remove("d-none");
    }

    // === Función para listar todos los tiempos ===
    async function listarTiempos() {
        try {
            const token = localStorage.getItem("access")

            const res = await fetch(END_TIEMPOS, {
                method: "GET",
                headers: { 
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`,
                },
                
            })
            
            if (!res.ok) {
                lista.innerHTML = `<div class="text-danger text-center">Error al cargar mediciones (${res.status})</div>`;
                return;
            }
            tiemposData = await res.json();
            if (!Array.isArray(tiemposData) || tiemposData.length === 0) {
                lista.innerHTML = `<p class="text-muted text-center py-3">No hay mediciones de tiempo registradas.</p>`;
                return;
            }

            // Renderizar lista
            lista.innerHTML = tiemposData.map(t => `
                <div class="card shadow-sm border-0">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-start mb-2 border-bottom pb-2">
                            <h5 class="fw-bold text-primary">${t.nombre_de_medición}</h5>
                            <div>
                                <button class="btn btn-editar btn-sm me-2 btnEditar text-white" data-id="${t.id}"><i class="bi bi-pencil-square"></i> Editar</button>
                                <button class="btn btn-danger btn-sm btnEliminar" data-id="${t.id}"><i class="bi bi-trash3-fill"></i> Eliminar</button>
                            </div>
                        </div>
                        <div class="row small text-secondary">
                            <div class="col">Carga: <strong>${(t.carga ?? 0).toLocaleString('es-AR')} min</strong></div>
                            <div class="col">Rodaje: <strong>${(t.rodaje ?? 0).toLocaleString('es-AR')} min</strong></div>
                            <div class="col">Viraje: <strong>${(t.viraje ?? 0).toLocaleString('es-AR')} min</strong></div>
                        </div>
                    </div>
                </div>
            `).join("");

            // --- Listeners para botones de la lista ---
            document.querySelectorAll(".btnEliminar").forEach(btn => {
                btn.addEventListener("click", async () => {
                    const confirmar= await Swal.fire({
                        icon: "warning",
                        text: "Eliminar esta medición de tiempo",
                        showCancelButton: true,
                        confirmButtonText: "Eliminar",
                        cancelButtonText: "Cancelar"
                    })

                    if (!confirmar.isConfirmed) return;
                    try {
                        const token = localStorage.getItem("access")
                        const r = await fetch(`${END_TIEMPOS}${btn.dataset.id}/`, { 
                            method: "DELETE",
                            headers: {
                                "Content-Type": "application/json",
                                "Authorization": `Bearer ${token}`,
                            }
                         });
                        if (!r.ok) {
                            Swal.fire({
                                icon: "error",
                                text: "Error al eliminar."
                            })
                            return;
                        }
                        listarTiempos(); // Recargar lista
                    } catch (err) { 
                        console.error(err); 
                        Swal.fire({
                            icon: "error",
                            text: "Error al eliminar."
                        })
                    }
                });
            });

            document.querySelectorAll(".btnEditar").forEach(btn => {
                btn.addEventListener("click", () => {
                    const id = parseInt(btn.dataset.id);
                    const tiempoAEditar = tiemposData.find(t => t.id === id);
                    if (tiempoAEditar) mostrarFormulario(tiempoAEditar);
                });
            });
        } catch (err) {
            console.error("listarTiempos error:", err);
            lista.innerHTML = `<div class="text-danger text-center">Error al cargar mediciones.</div>`;
        }
    }

    // --- Listener para el envío del formulario (Crear/Actualizar) ---
    form.addEventListener("submit", async (e) => {
        e.preventDefault(); // Prevenir envío

        // --- Re-validar TODOS los campos antes de enviar ---
        let esValido = true;
        for (const campo of camposNumericos) {
            const valor = parseFloat(campo.value);
            
            // 1. Chequeo de negativos
            if (valor < 0) {
                campo.setCustomValidity('El valor no puede ser negativo.');
                esValido = false;
            }
            // 2. Si es válido, limpiar error
            else if (campo.checkValidity()) {
                campo.setCustomValidity('');
            }
        }
        // --- Fin Re-validación ---

        // --- Chequeo de validez (Bootstrap + custom) ---
        if (!form.checkValidity() || !esValido) {
            e.stopPropagation();
            form.classList.add('was-validated'); // Muestra errores de Bootstrap
            
            const primerError = form.querySelector(':invalid');
            if (primerError) primerError.focus();
            
            return; // Detiene el envío
        }

        form.classList.remove('was-validated');

        // --- Payload (datos a enviar a la API) ---
        // Los nombres deben coincidir con tu Serializer/Modelo
        const payload = {
            nombre_de_medición: nombreEl.value,
            carga: parseFloat(cargaEl.value) || 0,
            rodaje: parseFloat(rodajeEl.value) || 0,
            viraje: parseFloat(virajeEl.value) || 0
        };

        const isEdit = !!tiempoIdEl.value;
        const method = isEdit ? "PUT" : "POST";
        const url = isEdit ? `${END_TIEMPOS}${tiempoIdEl.value}/` : END_TIEMPOS;

        try {
            const token = localStorage.getItem("access")
            const res = await fetch(url, {
                method: method,
                headers: { 
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(payload)
            });

            if (!res.ok) {
                const errorData = await res.json();
                console.error("Error del backend:", errorData);
                const errorMensaje = Object.entries(errorData)
                    .map(([campo, errores]) => `${campo}: ${errores.join(', ')}`)
                    .join('\n');
                Swal.fire({
                    icon: "error",
                    text: `Error al guardar/actualizar:\n${errorMensaje}`
                })
                return;
            }
            Swal.fire({
                icon: "success",
                text: `Medición ${isEdit ? 'actualizada' : 'creada'} correctamente.`,
                showConfirmButton: false,
                timer: 1500,
                timerProgressBar: true
            })
            mostrarListado();
            form.reset();
            listarTiempos(); // Recargar la lista
        } catch (err) {
            console.error(err);
            Swal.fire({
                icon: "error",
                text: "Error al guardar."
            })
        }
    });

    // === Listeners de botones principales ===
    btnNueva.addEventListener("click", () => mostrarFormulario(null));
    btnCancelar.addEventListener("click", () => mostrarListado());
    
    // === Carga inicial ===
    listarTiempos();
});