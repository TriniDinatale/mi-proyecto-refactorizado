document.addEventListener("DOMContentLoaded", () => {
    // === Elementos del DOM ===
    const lista = document.getElementById("listaAceites");
    const form = document.getElementById("formAceite");
    const seccionListado = document.getElementById("seccionListado");
    const seccionFormulario = document.getElementById("seccionFormulario");
    const btnNueva = document.getElementById("btnNuevoAceite");
    const btnCancelar = document.getElementById("btnCancelar");
    const aceiteIdEl = document.getElementById("aceiteId");
    const btnGuardar = document.getElementById("btnGuardar");

    // Campos del formulario (IDs genéricos, está OK)
    const nombreEl = document.getElementById("nombre");
    const tipoEl = document.getElementById("tipo");
    const precioEl = document.getElementById("precio");
    const vigenteDesdeEl = document.getElementById("vigenteDesde");

    // === Constantes API ===
    const API_BASE = window.COTIZAIR_CONFIG?.API_ROOT_URL || "http://127.0.0.1:8000/api";
    // Usamos el endpoint de Aceites (definido en tu aeronaves.js original)
    const END_ACEITES = `${API_BASE}/aceites/`;

    let aceitesData = [];

    // === Lista de campos numéricos (para validación) ===
    const camposNumericos = [ precioEl ];

    // === Función de validación en tiempo real (idéntica a combustibles) ===
    function validarCampoEnTiempoReal(e) {
        const input = e.target;
        const valor = parseFloat(input.value); 

        if (valor < 0) {
            input.setCustomValidity('El valor no puede ser negativo.');
            input.reportValidity();
            return;
        }
        input.setCustomValidity('');
    }

    camposNumericos.forEach(campo => {
        campo.addEventListener('input', validarCampoEnTiempoReal);
    });

    // === Funciones de UI ===

    /**
     * Muestra el formulario para crear o editar un aceite.
     * @param {object | null} aceite - El objeto aceite a editar, o null para crear uno nuevo.
     */
    function mostrarFormulario(aceite = null) {
        seccionListado.classList.add("d-none");
        seccionFormulario.classList.remove("d-none");
        form.reset();
        form.classList.remove('was-validated');
        camposNumericos.forEach(campo => {
            campo.setCustomValidity(''); 
        });

        if (aceite) {
            // Modo Edición
            aceiteIdEl.value = aceite.id;
            btnGuardar.textContent = "Actualizar Aceite";
            
            nombreEl.value = aceite.nombre;
            tipoEl.value = aceite.tipo;
            precioEl.value = aceite.precio;
            vigenteDesdeEl.value = aceite.vigente_desde; 
        } else {
            // Modo Creación
            aceiteIdEl.value = "";
            btnGuardar.textContent = "Guardar Aceite";
        }
    }

    /**
     * Oculta el formulario y muestra el listado.
     */
    function mostrarListado() {
        seccionFormulario.classList.add("d-none");
        seccionListado.classList.remove("d-none");
    }

    /**
     * Carga y renderiza la lista de aceites desde la API.
     */
    async function listarAceites() {
        try {
            const token = localStorage.getItem("access") || localStorage.getItem("user_token") || localStorage.getItem("token") || localStorage.getItem("accessToken")
            
            const res = await fetch(END_ACEITES,{
                method: "GET",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`,
                }
            });
            if (!res.ok) {
                lista.innerHTML = `<div class="text-danger text-center">Error al cargar aceites (${res.status})</div>`;
                return;
            }
            
            aceitesData = await res.json();
            
            if (!Array.isArray(aceitesData) || aceitesData.length === 0) {
                lista.innerHTML = `<p class="text-muted text-center py-3">No hay aceites registrados.</p>`;
                return;
            }

            // Renderizar lista
            lista.innerHTML = aceitesData.map(a => `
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
                            <div class="col-md-4">Tipo: <strong>${a.tipo ?? '-'}</strong></div>
                            <div class="col-md-4">Precio: <strong class="text-success">$${(a.precio ?? 0).toLocaleString('es-AR')}</strong></div>
                            <div class="col-md-4">Vigente desde: <strong>${a.vigente_desde ?? '-'}</strong></div>
                        </div>
                    </div>
                </div>
            `).join("");

            // --- Asignar Eventos a Botones ---

            // Eliminar
            document.querySelectorAll(".btnEliminar").forEach(btn => {
                btn.addEventListener("click", async () => {

                    const result = await Swal.fire({
                        title:'¿Eliminar este aceite?',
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

                        const r = await fetch(`${END_ACEITES}${btn.dataset.id}/`, { 
                            method: "DELETE",
                            headers: {
                                "Content-Type": "application/json",
                                "Authorization": `Bearer ${token}`,
                            } 
                        });
                        if (!r.ok) {
                           Swal.fire("Error", "No se puede eliminar el aceite.", "error");
                            return;
                        }

                        Swal.fire({
                            icon: 'success',
                            title: 'Eliminado',
                            text: 'El aceite ha sido borrado',
                            timer: 1500,
                            showConfirmButton: false
                        });
            
                        listarAceites(); // Recargar la lista
                    } catch (err) {
                        console.error(err);
                        Swal.fire("Error", "Ocurrió un error inesperado.", "error");
                    }
                }    
                        
                });
            });

            // Editar
            document.querySelectorAll(".btnEditar").forEach(btn => {
                btn.addEventListener("click", () => {
                    const id = parseInt(btn.dataset.id);
                    const aceiteAEditar = aceitesData.find(a => a.id === id);
                    if (aceiteAEditar) mostrarFormulario(aceiteAEditar);
                });
            });
        } catch (err) {
            console.error("listarAceites error:", err);
            lista.innerHTML = `<div class="text-danger text-center">Error fatal al cargar la lista.</div>`;
        }
    }

    // === Evento Submit del Formulario ===
    form.addEventListener("submit", async (e) => {
        e.preventDefault(); 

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
        
        if (!form.checkValidity() || !esValido) { 
            e.stopPropagation();
            form.classList.add('was-validated');
            const primerError = form.querySelector(':invalid');
            if (primerError) primerError.focus();
            return;
        }
        
        form.classList.remove('was-validated');

        // --- Preparar Payload ---
        const payload = {
            nombre: nombreEl.value,
            tipo: tipoEl.value,
            precio: parseFloat(precioEl.value) || 0,
            vigente_desde: vigenteDesdeEl.value ? vigenteDesdeEl.value : null
        };

        const isEdit = !!aceiteIdEl.value;
        const method = isEdit ? "PUT" : "POST";
        const url = isEdit ? `${END_ACEITES}${aceiteIdEl.value}/` : END_ACEITES;

        try {
            const token = localStorage.getItem("access") ||
                    localStorage.getItem("user_token") ||
                    localStorage.getItem("token") ||
                    localStorage.getItem("accessToken")

            const res = await fetch(url, {
                method: method,
                headers: { 
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`,
                },
                body: JSON.stringify(payload)
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                const errorMensaje = Object.entries(errorData)
                    .map(([campo, errores]) => `<b>${campo}:<b> ${errores.join(', ')}`)
                    .join('<br>');
                Swal.fire({
                    icon: 'error',
                    title: 'Error al guardar',
                    html: errorMensaje
                });
                return;
            }

            Swal.fire ({
                icon: 'success',
                title: '¡Operación exitosa!',
                text: `Aceite ${isEdit ? 'actualizado' : 'creado'} correctamente.`,
                timer: 2000,
                showConfirmButton: false
            });

            mostrarListado();
            form.reset();
            listarAceites(); // Recargar la lista
        } catch (err) {
            console.error(err);
            Swal.fire('Error', 'No se pudo conectar con el servidor.', 'error');
        }
    });

    // === Listeners de Botones (Navegación) ===
    btnNueva.addEventListener("click", () => mostrarFormulario(null));
    btnCancelar.addEventListener("click", () => mostrarListado());
    
    // === Carga inicial ===
    listarAceites();
});