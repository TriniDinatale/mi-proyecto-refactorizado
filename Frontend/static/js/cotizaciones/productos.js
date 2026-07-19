document.addEventListener("DOMContentLoaded", () => {
    // === Elementos ===
    const lista = document.getElementById("listaProductos");
    const form = document.getElementById("formProducto");
    const seccionListado = document.getElementById("seccionListado");
    const seccionFormulario = document.getElementById("seccionFormulario");
    const btnNueva = document.getElementById("btnNuevoProducto");
    const btnCancelar = document.getElementById("btnCancelar");
    const productoIdEl = document.getElementById("productoId");
    const btnGuardar = document.getElementById("btnGuardar");

    // Campos del formulario
    const nombreEl = document.getElementById("nombreProducto");
    const pesoEl = document.getElementById("pesoHectolitrico");

  
    const API_BASE = `${window.COTIZAIR_CONFIG?.API_ROOT_URL || "http://127.0.0.1:8000/api"}/tipo_productos/`;

    let productosData = [];

    // === Lista de campos numéricos ===
    const camposNumericos = [ pesoEl ];

    // --- Función de validación en tiempo real ---
    function validarCampoEnTiempoReal(e) {
        const input = e.target;
        const valor = parseFloat(input.value);

        // 1. Validación de negativos
        if (valor < 0) {
            input.setCustomValidity('El valor no puede ser negativo.');
            input.reportValidity();
            return;
        }

        // 2. Validación de máximo (para peso hectolítrico)
        if (input.id === 'pesoHectolitrico' && valor > 1) {
             input.setCustomValidity('El valor no puede ser mayor a 1.');
             input.reportValidity();
             return;
        }

        // 3. Si todo está OK, limpiar errores
        input.setCustomValidity('');
    }

    // --- Asignar el listener a cada campo numérico ---
    camposNumericos.forEach(campo => {
        campo.addEventListener('input', validarCampoEnTiempoReal);
    });

    // === Función para mostrar formulario (Crear o Editar) ===
    function mostrarFormulario(producto = null) {
        seccionListado.classList.add("d-none");
        seccionFormulario.classList.remove("d-none");
        form.reset();

        form.classList.remove('was-validated');
        camposNumericos.forEach(campo => {
            campo.setCustomValidity('');
        });

        if (producto) {
            // Modo Edición
            productoIdEl.value = producto.id;
            btnGuardar.textContent = "Actualizar Producto";
            nombreEl.value = producto.nombre;
            pesoEl.value = producto.peso_hectolitrico;
        } else {
            // Modo Creación
            productoIdEl.value = "";
            btnGuardar.textContent = "Guardar Producto";
        }
    }

    // === Función para mostrar el listado ===
    function mostrarListado() {
        seccionFormulario.classList.add("d-none");
        seccionListado.classList.remove("d-none");
    }

    // === Función para listar todos los productos ===
    async function listarProductos() {
        try {
            const token = localStorage.getItem("access")

            const res = await fetch(API_BASE, {
                method: "GET",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`,
                }
            });
            
            if (!res.ok) {
                lista.innerHTML = `<div class="text-danger text-center">Error al cargar productos (${res.status})</div>`;
                return;
            }
            productosData = await res.json();
            if (!Array.isArray(productosData) || productosData.length === 0) {
                lista.innerHTML = `<p class="text-muted text-center py-3">No hay productos registrados.</p>`;
                return;
            }

            // Renderizar lista
            lista.innerHTML = productosData.map(p => `
                <div class="card shadow-sm border-0">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-start mb-2 border-bottom pb-2">
                            <h5 class="fw-bold text-primary">${p.nombre}</h5>
                            <div>
                                <button class="btn btn-editar btn-sm me-2 btnEditar text-white" data-id="${p.id}"><i class="bi bi-pencil-square"></i> Editar</button>
                                <button class="btn btn-danger btn-sm btnEliminar" data-id="${p.id}"><i class="bi bi-trash3-fill"></i> Eliminar</button>
                            </div>
                        </div>
                        <div class="row small text-secondary">
                            <div class="col">Peso Hectolítrico: <strong>${(p.peso_hectolitrico * 100).toLocaleString('es-AR')}%</strong></div>
                        </div>
                    </div>
                </div>
            `).join("");

            // --- Listeners para botones de la lista ---
            document.querySelectorAll(".btnEliminar").forEach(btn => {
                btn.addEventListener("click", async () => {
                    const confirmar = await Swal.fire({
                        icon: "warning",
                        text: "Eliminar este producto",
                        showCancelButton: true,
                        confirmButtonText: "Eliminar",
                        cancelButtonText: "Cancelar"
                    })
                    if (!confirmar.isConfirmed) return;
                    try {
                        const token = localStorage.getItem("access")
                        const r = await fetch(`${API_BASE}${btn.dataset.id}/`, { 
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
                        listarProductos(); // Recargar lista
                    } catch (err) { console.error(err); 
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
                    const productoAEditar = productosData.find(p => p.id === id);
                    if (productoAEditar) mostrarFormulario(productoAEditar);
                });
            });
        } catch (err) {
            console.error("listarProductos error:", err);
            lista.innerHTML = `<div class="text-danger text-center">Error al cargar productos.</div>`;
        }
    }

    // --- Listener para el envío del formulario (Crear/Actualizar) ---
    form.addEventListener("submit", async (e) => {
        e.preventDefault(); 

        // --- Re-validar TODOS los campos antes de enviar ---
        let esValido = true;
        for (const campo of camposNumericos) {
            const valor = parseFloat(campo.value);
            
            if (valor < 0) {
                campo.setCustomValidity('El valor no puede ser negativo.');
                esValido = false;
            } else if (campo.id === 'pesoHectolitrico' && valor > 1) {
                 campo.setCustomValidity('El valor no puede ser mayor a 1.');
                 esValido = false;
            } else if (campo.checkValidity()) {
                campo.setCustomValidity('');
            }
        }
        // --- Fin Re-validación ---

        if (!form.checkValidity() || !esValido) {
            e.stopPropagation();
            form.classList.add('was-validated'); 
            
            const primerError = form.querySelector(':invalid');
            if (primerError) primerError.focus();
            
            return; 
        }

        form.classList.remove('was-validated');

        // --- Payload (datos a enviar a la API) ---
        const payload = {
            nombre: nombreEl.value,
            peso_hectolitrico: parseFloat(pesoEl.value) || 0,
        };

        const isEdit = !!productoIdEl.value;
        const method = isEdit ? "PUT" : "POST";
        const url = isEdit ? `${API_BASE}${productoIdEl.value}/` : API_BASE;

        try {
            const token = localStorage.getItem("access")

            const res = await fetch(url, {
                method: method,
                headers: { 
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`,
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
                text: `Producto ${isEdit ? 'actualizado' : 'creado'} correctamente.`,
                showConfirmButton: false,
                timer: 1500,
                timerProgressBar: true
            })
            mostrarListado();
            form.reset();
            listarProductos(); // Recargar la lista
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
    listarProductos();
});