document.addEventListener("DOMContentLoaded", () => {
    // === Elementos del DOM ===
    const lista = document.getElementById("listaCombustibles");
    const form = document.getElementById("formCombustible");
    const seccionListado = document.getElementById("seccionListado");
    const seccionFormulario = document.getElementById("seccionFormulario");
    const btnNueva = document.getElementById("btnNuevoCombustible");
    const btnCancelar = document.getElementById("btnCancelar");
    const combustibleIdEl = document.getElementById("combustibleId");
    const btnGuardar = document.getElementById("btnGuardar");

    // Campos del formulario
    const nombreEl = document.getElementById("nombre");
    const tipoEl = document.getElementById("tipo");
    const precioEl = document.getElementById("precio");
    const vigenteDesdeEl = document.getElementById("vigenteDesde");

    // === Constantes API ===
    // Asumo que tu API base es la misma
    const API_BASE = window.COTIZAIR_CONFIG?.API_ROOT_URL || "http://127.0.0.1:8000/api";
    const END_COMBUSTIBLES = `${API_BASE}/combustibles/`;
    // No necesitamos los endpoints de Aceites ni Aeronaves aquí

    let combustiblesData = [];

    // === Lista de campos numéricos (para validación) ===
    const camposNumericos = [ precioEl ];

    // === Función de validación en tiempo real (adaptada) ===
    function validarCampoEnTiempoReal(e) {
        const input = e.target;
        const valor = parseFloat(input.value); 

        // 1. Validación de negativos
        if (valor < 0) {
            input.setCustomValidity('El valor no puede ser negativo.');
            input.reportValidity(); // Muestra el error ahora
            return;
        }

        // 3. Si todo está OK, limpiar errores
        input.setCustomValidity('');
    }

    camposNumericos.forEach(campo => {
        campo.addEventListener('input', validarCampoEnTiempoReal);
    });

    // === Funciones de UI ===

    /**
     * Muestra el formulario, opcionalmente cargando datos si se pasa un objeto.
     * @param {object | null} combustible - El objeto combustible a editar, o null para crear uno nuevo.
     */
    function mostrarFormulario(combustible = null) {
        seccionListado.classList.add("d-none");
        seccionFormulario.classList.remove("d-none");
        form.reset();

        // Limpiar estilos de error de Bootstrap
        form.classList.remove('was-validated');
        camposNumericos.forEach(campo => {
            campo.setCustomValidity(''); 
        });

        if (combustible) {
            // Modo Edición
            combustibleIdEl.value = combustible.id;
            btnGuardar.textContent = "Actualizar Combustible";
            
            nombreEl.value = combustible.nombre;
            tipoEl.value = combustible.tipo;
            precioEl.value = combustible.precio;
            // El API debería devolver la fecha como 'YYYY-MM-DD', que el input type="date" entiende.
            vigenteDesdeEl.value = combustible.vigente_desde; 
        } else {
            // Modo Creación
            combustibleIdEl.value = "";
            btnGuardar.textContent = "Guardar Combustible";
        }
        // No necesitamos cargarOpciones() aquí, a diferencia de aeronaves.
    }

    /**
     * Oculta el formulario y muestra el listado.
     */
    function mostrarListado() {
        seccionFormulario.classList.add("d-none");
        seccionListado.classList.remove("d-none");
    }

    /**
     * Carga y renderiza la lista de combustibles desde la API.
     */
    async function listarCombustibles() {
        try {
            const token = localStorage.getItem("access") || localStorage.getItem("user_token") || localStorage.getItem("token") || localStorage.getItem("accessToken")

            const res = await fetch(END_COMBUSTIBLES, {
                method: "GET",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`,
                }
            });
            if (!res.ok) {
                lista.innerHTML = `<div class="text-danger text-center">Error al cargar combustibles (${res.status})</div>`;
                return;
            }
            
            combustiblesData = await res.json();
            
            if (!Array.isArray(combustiblesData) || combustiblesData.length === 0) {
                lista.innerHTML = `<p class="text-muted text-center py-3">No hay combustibles registrados.</p>`;
                return;
            }

            // Renderizar lista
            lista.innerHTML = combustiblesData.map(c => `
                <div class="card shadow-sm border-0">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-start mb-2 border-bottom pb-2">
                            <h5 class="fw-bold text-primary">${c.nombre}</h5>
                            <div>
                                <button class="btn btn-editar btn-sm me-2 btnEditar text-white" data-id="${c.id}"><i class="bi bi-pencil-square"></i> Editar</button>
                                <button class="btn btn-danger btn-sm btnEliminar" data-id="${c.id}"><i class="bi bi-trash3-fill"></i> Eliminar</button>
                            </div>
                        </div>
                        <div class="row small text-secondary">
                            <div class="col-md-4">Tipo: <strong>${c.tipo ?? '-'}</strong></div>
                            <div class="col-md-4">Precio: <strong class="text-success">$${(c.precio ?? 0).toLocaleString('es-AR')}</strong></div>
                            <div class="col-md-4">Vigente desde: <strong>${c.vigente_desde ?? '-'}</strong></div>
                        </div>
                    </div>
                </div>
            `).join("");

            // --- Asignar Eventos a Botones ---

            // Eliminar
            document.querySelectorAll(".btnEliminar").forEach(btn => {
                btn.addEventListener("click", async () => {
                    
                    const result = await Swal.fire({
                        title: '¿Eliminar este combustible',
                        text: "Esta acción no se puede deshacer.",
                        icon: 'warning',
                        showCancelButton: true,
                        confirmButtonColor: '#d33',
                        confirmButtonText: 'Sí, eliminar',
                        cancelButtonText: 'Cancelar'
                    });

                    if (result.isConfirmed) {
                   
                    try {
                        const token = localStorage.getItem("access") ||
                            localStorage.getItem("user_token") ||
                            localStorage.getItem("token") ||
                            localStorage.getItem("accessToken")

                        const r = await fetch(`${END_COMBUSTIBLES}${btn.dataset.id}/`, {
                            method: "DELETE",
                            headers: {
                                "Content-Type": "application/json",
                                "Authorization": `Bearer ${token}`
                            }
                        });
                        
                        if (!r.ok) {
                            Swal.fire('Error', 'No se pude eliminar.', 'error');
                            return;
                        }
                        Swal.fire({
                            icon: 'success',
                            title: 'Eliminado',
                            timer: 1500,
                            showConfirmButton: false
                        });
                        listarCombustibles(); // Recargar la lista
                    } catch (err) {
                        console.error(err);
                        Swal.fire('Error', 'Error de red.', 'error');
                    }
                }
            });
        }); 

            // Editar
            document.querySelectorAll(".btnEditar").forEach(btn => {
                btn.addEventListener("click", () => {
                    const id = parseInt(btn.dataset.id);
                    const combustibleAEditar = combustiblesData.find(c => c.id === id);
                    if (combustibleAEditar) mostrarFormulario(combustibleAEditar);
                });
            });
        } catch (err) {
            console.error("listarCombustibles error:", err);
            lista.innerHTML = `<div class="text-danger text-center">Error fatal al cargar la lista.</div>`;
        }
    }

    // === Evento Submit del Formulario ===
    form.addEventListener("submit", async (e) => {
        e.preventDefault(); // Prevenir envío HTML

        // --- Re-validar campos numéricos antes de enviar ---
        let esValido = true;
        for (const campo of camposNumericos) {
            const valor = parseFloat(campo.value);
            if (valor < 0) {
                campo.setCustomValidity('El valor no puede ser negativo.');
                esValido = false;
            } else if (campo.checkValidity()) {
                campo.setCustomValidity(''); 
            }
        }
        
        // --- Chequeo de validez (Bootstrap + custom) ---
        if (!form.checkValidity() || !esValido) { 
            e.stopPropagation();
            form.classList.add('was-validated'); // Muestra errores de Bootstrap
            
            const primerError = form.querySelector(':invalid');
            if (primerError) primerError.focus(); // Foco en el primer error
            
            return; // Detiene el envío
        }
        
        form.classList.remove('was-validated'); // Limpiar errores si todo OK

        // --- Preparar Payload ---
        const payload = {
            nombre: nombreEl.value,
            tipo: tipoEl.value,
            precio: parseFloat(precioEl.value) || 0,
            // Si el campo de fecha está vacío, enviar 'null' (no un string vacío)
            vigente_desde: vigenteDesdeEl.value ? vigenteDesdeEl.value : null
        };

        const isEdit = !!combustibleIdEl.value;
        const method = isEdit ? "PUT" : "POST";
        const url = isEdit ? `${END_COMBUSTIBLES}${combustibleIdEl.value}/` : END_COMBUSTIBLES;

        try {
            const token = localStorage.getItem("access") ||
                localStorage.getItem("user_token") ||
                localStorage.getItem("token") ||
                localStorage.getItem("accessToken")

            const res = await fetch(url, {
                method: method,
                headers: { 
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(payload)
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                const errorMensaje = Object.entries(errorData)
                    .map(([campo, errores]) => `<b>${campo}:</b> ${errores.join(', ')}`)
                    .join('<br>');
                
                    Swal.fire({
                        icon: 'error',
                        title: 'Error al guardar',
                        html: errorMensaje
                    });
                return;
            }

            Swal.fire({
                icon: 'success',
                title: '¡Operación exitosa!',
                text: `Combustible ${isEdit ? 'actualizado' : 'creado'} correctamente.`,
                timer: 2000,
                showConfirmButton: false
            });

           
            mostrarListado();
            form.reset();
            listarCombustibles(); // Recargar la lista

        } catch (err) {
            console.error(err);
            Swal.fire('Error', 'No se pudo conectar con el servidor.', 'error');
        }
    });

    // === Listeners de Botones (Navegación) ===
    btnNueva.addEventListener("click", () => mostrarFormulario(null));
    btnCancelar.addEventListener("click", () => mostrarListado());
    
    // === Carga inicial ===
    listarCombustibles();
});