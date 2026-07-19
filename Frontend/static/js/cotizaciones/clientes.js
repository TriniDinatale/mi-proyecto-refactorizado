document.addEventListener("DOMContentLoaded", () => {
    // === Elementos del DOM ===
    const lista = document.getElementById("listaClientes");
    const form = document.getElementById("formCliente");
    const seccionListado = document.getElementById("seccionListado");
    const seccionFormulario = document.getElementById("seccionFormulario");
    const btnNuevo = document.getElementById("btnNuevoCliente");
    const btnCancelar = document.getElementById("btnCancelar");
    const clienteIdEl = document.getElementById("clienteId");
    const btnGuardar = document.getElementById("btnGuardar");

    // === Campos del formulario ===
    const nombreEl = document.getElementById("nombre");
    const hasEl = document.getElementById("has");
    const metrosEl = document.getElementById("metros");
    const distanciaLoteEl = document.getElementById("distanciaLote");
    const notaOpcionalEl = document.getElementById("notaOpcional");

    // === Constantes API ===
    const API_BASE = window.COTIZAIR_CONFIG?.API_ROOT_URL || "http://127.0.0.1:8000/api";
    const END_CLIENTES = `${API_BASE}/clientes/`; 

    const token =
     localStorage.getItem("access") ||
     localStorage.getItem("user_token") ||
     localStorage.getItem("token");

    let clientesData = [];

    // === Lista de campos numéricos ===
    const camposNumericos = [hasEl, metrosEl, distanciaLoteEl];

    // --- Validación en tiempo real ---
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
    camposNumericos.forEach(campo => campo.addEventListener('input', validarCampoEnTiempoReal));

    // === Mostrar formulario ===
    function mostrarFormulario(cliente = null) {
        seccionListado.classList.add("d-none");
        seccionFormulario.classList.remove("d-none");
        form.reset();
        form.classList.remove('was-validated');
        camposNumericos.forEach(campo => campo.setCustomValidity(''));

        if (cliente) {
            clienteIdEl.value = cliente.id;
            btnGuardar.textContent = "Actualizar Cliente";
            nombreEl.value = cliente.nombre;
            hasEl.value = cliente.has;
            metrosEl.value = cliente.metros;
            distanciaLoteEl.value = cliente.distancia_lote;
            notaOpcionalEl.value = cliente.nota_opcional;
        } else {
            clienteIdEl.value = "";
            btnGuardar.textContent = "Guardar Cliente";
        }
    }

    // === Mostrar listado ===
    function mostrarListado() {
        seccionFormulario.classList.add("d-none");
        seccionListado.classList.remove("d-none");
    }

    // === Listar clientes ===
    async function listarClientes() {
        try {
            const res = await fetch(END_CLIENTES, {
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                }
            });

            if (!res.ok) {
                lista.innerHTML = `<div class="text-danger text-center">Error al cargar clientes (${res.status})</div>`;
                return;
            }

            clientesData = await res.json();

            if (!Array.isArray(clientesData) || clientesData.length === 0) {
                lista.innerHTML = `<p class="text-muted text-center py-3">No hay clientes registrados.</p>`;
                return;
            }

            lista.innerHTML = clientesData.map(c => `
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
                            <div class="col-md-3">Hectáreas: <strong>${(c.has ?? 0).toLocaleString('es-AR')} ha</strong></div>
                            <div class="col-md-3">Metros: <strong>${(c.metros ?? 0).toLocaleString('es-AR')} m</strong></div>
                            <div class="col-md-3">Distancia Lote: <strong>${(c.distancia_lote ?? 0).toLocaleString('es-AR')} km</strong></div>
                        </div>
                        ${c.nota_opcional ? `<p class="small text-muted mt-2 mb-0"><strong>Nota:</strong> ${c.nota_opcional}</p>` : ''}
                    </div>
                </div>
            `).join("");

            document.querySelectorAll(".btnEliminar").forEach(btn => {
                btn.addEventListener("click", async () => {
                    const confirmar= await Swal.fire({
                        icon: "warning",
                        text: "¿Eliminar este cliente?",
                        showCancelButton: true,
                        confirmButtonText: "Eliminar",
                        cancelButtonText: "Cancelar"
                    })
                    if (!confirmar.isConfirmed) return;
                    
                    try {
                        const r = await fetch(`${END_CLIENTES}${btn.dataset.id}/`, {
                            method: "DELETE",
                            headers: { "Authorization": `Bearer ${token}` }
                        });
                        if (!r.ok) {
                            Swal.fire({
                                icon: "error",
                                text: "Error al eliminar."
                            })
                            return;
                        }
                        listarClientes();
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
                    const clienteAEditar = clientesData.find(c => c.id === id);
                    if (clienteAEditar) mostrarFormulario(clienteAEditar);
                });
            });

        } catch (err) {
            console.error("listarClientes error:", err);
        }
    }

    // === Guardar / actualizar cliente ===
    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        let esValido = true;
        for (const campo of camposNumericos) {
            const valor = parseFloat(campo.value);
            if (valor < 0) {
                campo.setCustomValidity('El valor no puede ser negativo.');
                esValido = false;
            } else if (campo.checkValidity()) campo.setCustomValidity('');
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
            has: parseFloat(hasEl.value) || 0,
            metros: parseFloat(metrosEl.value) || 0,
            distancia_lote: parseFloat(distanciaLoteEl.value) || 0,
            nota_opcional: notaOpcionalEl.value || null
        };

        const isEdit = !!clienteIdEl.value;
        const method = isEdit ? "PUT" : "POST";
        const url = isEdit ? `${END_CLIENTES}${clienteIdEl.value}/` : END_CLIENTES;

        try {
            const res = await fetch(url, {
                method,
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            if (!res.ok) {
                const errorData = await res.json();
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
                text: `Cliente ${isEdit ? 'actualizado' : 'creado'} correctamente.`,
                showConfirmButton: false,
                timer: 1500,
                timerProgressBar: true
            })

            mostrarListado();
            form.reset();
            listarClientes();

        } catch (err) {
            console.error(err);
            Swal.fire({
                icon: "error",
                text: "Error al guardar."
            })
        }
    });

    // === Botones principales ===
    btnNuevo.addEventListener("click", () => mostrarFormulario(null));
    btnCancelar.addEventListener("click", () => mostrarListado());
    
    // === Carga inicial ===
    listarClientes();
});