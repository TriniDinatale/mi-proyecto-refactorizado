document.addEventListener("DOMContentLoaded", () => {
    // Forzado estilos y clases que leen el customs.css
    const style = document.createElement('style');
    style.innerHTML = `
        .clima-scroll-invisible::-webkit-scrollbar { display: none !important; }
        .clima-scroll-invisible { -ms-overflow-style: none !important; scrollbar-width: none !important; }
        
        /* Leemos tu variable corporativa para los textos */
        .texto-tema-oscuro { color: var(--color-oscuro) !important; }
        .texto-tema-suave { color: var(--color-oscuro) !important; opacity: 0.75; }
        
        .dia-item-hover { transition: transform 0.2s ease, background-color 0.2s ease; }
        .dia-item-hover:hover { background-color: rgba(255,255,255,0.4); transform: translateX(4px); border-radius: 6px; }
        .chevron-rotar { transition: transform 0.3s ease; }
        
        /* El buscador ahora usa el color-secundario de tu tema al hacer foco */
        .input-clima-focus:focus { 
            box-shadow: 0 0 0 0.2rem rgba(10, 90, 93, 0.2) !important; 
            border-color: var(--color-secundario) !important; 
            outline: none !important; 
            background: rgba(255,255,255,0.95) !important; 
        }

        .icono-clima-principal {
            width: 130px;
            height: 130px;
            object-fit: contain;
            filter: drop-shadow(0px 8px 12px rgba(0,0,0,0.18));
        }

        .icono-clima-secundario {
            width: 45px;
            height: 45px;
            object-fit: contain;
            filter: drop-shadow(0px 3px 4px rgba(0,0,0,0.1));
        }

        .icono-clima-fallback-principal {
            font-size: 95px;
            line-height: 1;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 130px;
            height: 130px;
            filter: drop-shadow(0px 8px 12px rgba(0,0,0,0.18));
        }

        .icono-clima-fallback-secundario {
            font-size: 34px;
            line-height: 1;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 45px;
            height: 45px;
            filter: drop-shadow(0px 3px 4px rgba(0,0,0,0.1));
        }
    `;
    document.head.appendChild(style);

    const widgets = document.querySelectorAll(".contenedor-clima-api");
    if (widgets.length === 0) return;

    widgets.forEach(widget => {
        widget.innerHTML = `
            <div class="d-flex justify-content-center align-items-center h-100 w-100 texto-tema-suave">
                <div class="text-center">
                    <div class="spinner-border spinner-border-sm mb-2" role="status"></div>
                    <br>Cargando clima...
                </div>
            </div>
        `;
    });

    function crearUrlIconoAnimado(nombreArchivo) {
        return `https://cdn.jsdelivr.net/npm/@meteocons/svg@3.0.0-next.10/fill/${nombreArchivo}`;
    }

    function reemplazarIconoClima(img) {
        const iconoEstatico = img.dataset.fallbackIcon || "bi bi-cloud-fill";
        const tipo = img.dataset.iconType || "secundario";
        const titulo = img.alt || "Clima";
        const claseFallback = tipo === "principal"
            ? "icono-clima-fallback-principal"
            : "icono-clima-fallback-secundario";

        img.onerror = null;
        img.outerHTML = `<i class="${iconoEstatico} ${claseFallback}" title="${titulo}"></i>`;
    }

    // Porque los íconos se generan con HTML dinámico y usan onerror inline
    window.reemplazarIconoClima = reemplazarIconoClima;

    function interpretarClima(codigo) {
        const mapa = {
            0: {
                texto: "Despejado",
                icono: crearUrlIconoAnimado("clear-day.svg"),
                iconoEstatico: "bi bi-brightness-high-fill"
            },
            1: {
                texto: "Mayormente despejado",
                icono: crearUrlIconoAnimado("mostly-clear-day.svg"),
                iconoEstatico: "bi bi-cloud-sun-fill"
            },
            2: {
                texto: "Parcialmente nublado",
                icono: crearUrlIconoAnimado("partly-cloudy-day.svg"),
                iconoEstatico: "bi bi-cloud-sun-fill"
            },
            3: {
                texto: "Nublado",
                icono: crearUrlIconoAnimado("overcast-day.svg"),
                iconoEstatico: "bi bi-cloud-fill"
            },

            45: {
                texto: "Niebla",
                icono: crearUrlIconoAnimado("fog-day.svg"),
                iconoEstatico: "bi bi-cloud-fog-fill"
            },
            48: {
                texto: "Niebla escarchada",
                icono: crearUrlIconoAnimado("fog-day.svg"),
                iconoEstatico: "bi bi-cloud-fog-fill"
            },

            51: {
                texto: "Llovizna ligera",
                icono: crearUrlIconoAnimado("drizzle.svg"),
                iconoEstatico: "bi bi-cloud-drizzle-fill"
            },
            53: {
                texto: "Llovizna moderada",
                icono: crearUrlIconoAnimado("drizzle.svg"),
                iconoEstatico: "bi bi-cloud-drizzle-fill"
            },
            55: {
                texto: "Llovizna densa",
                icono: crearUrlIconoAnimado("extreme-drizzle.svg"),
                iconoEstatico: "bi bi-cloud-drizzle-fill"
            },

            56: {
                texto: "Llovizna helada",
                icono: crearUrlIconoAnimado("sleet.svg"),
                iconoEstatico: "bi bi-cloud-sleet-fill"
            },
            57: {
                texto: "Llovizna helada",
                icono: crearUrlIconoAnimado("sleet.svg"),
                iconoEstatico: "bi bi-cloud-sleet-fill"
            },

            61: {
                texto: "Lluvia leve",
                icono: crearUrlIconoAnimado("rain.svg"),
                iconoEstatico: "bi bi-cloud-rain-fill"
            },
            63: {
                texto: "Lluvia moderada",
                icono: crearUrlIconoAnimado("rain.svg"),
                iconoEstatico: "bi bi-cloud-rain-fill"
            },
            65: {
                texto: "Lluvia fuerte",
                icono: crearUrlIconoAnimado("extreme-rain.svg"),
                iconoEstatico: "bi bi-cloud-rain-heavy-fill"
            },

            66: {
                texto: "Lluvia helada",
                icono: crearUrlIconoAnimado("sleet.svg"),
                iconoEstatico: "bi bi-cloud-sleet-fill"
            },
            67: {
                texto: "Lluvia helada",
                icono: crearUrlIconoAnimado("sleet.svg"),
                iconoEstatico: "bi bi-cloud-sleet-fill"
            },

            71: {
                texto: "Nieve ligera",
                icono: crearUrlIconoAnimado("snow.svg"),
                iconoEstatico: "bi bi-snow"
            },
            73: {
                texto: "Nieve moderada",
                icono: crearUrlIconoAnimado("snow.svg"),
                iconoEstatico: "bi bi-snow"
            },
            75: {
                texto: "Nieve fuerte",
                icono: crearUrlIconoAnimado("extreme-snow.svg"),
                iconoEstatico: "bi bi-snow2"
            },

            77: {
                texto: "Aguanieve",
                icono: crearUrlIconoAnimado("sleet.svg"),
                iconoEstatico: "bi bi-cloud-sleet-fill"
            },

            80: {
                texto: "Chubascos",
                icono: crearUrlIconoAnimado("partly-cloudy-day-rain.svg"),
                iconoEstatico: "bi bi-cloud-rain-fill"
            },
            81: {
                texto: "Chubascos mod.",
                icono: crearUrlIconoAnimado("overcast-day-rain.svg"),
                iconoEstatico: "bi bi-cloud-rain-fill"
            },
            82: {
                texto: "Chubascos f.",
                icono: crearUrlIconoAnimado("extreme-day-rain.svg"),
                iconoEstatico: "bi bi-cloud-rain-heavy-fill"
            },

            85: {
                texto: "Chubascos nieve",
                icono: crearUrlIconoAnimado("partly-cloudy-day-snow.svg"),
                iconoEstatico: "bi bi-snow"
            },
            86: {
                texto: "Nieve fuerte",
                icono: crearUrlIconoAnimado("extreme-snow.svg"),
                iconoEstatico: "bi bi-snow2"
            },

            95: {
                texto: "Tormenta",
                icono: crearUrlIconoAnimado("thunderstorms-day-rain.svg"),
                iconoEstatico: "bi bi-cloud-lightning-rain-fill"
            },
            96: {
                texto: "Tormenta c/granizo",
                icono: crearUrlIconoAnimado("thunderstorms-day-extreme-rain.svg"),
                iconoEstatico: "bi bi-cloud-lightning-rain-fill"
            },
            99: {
                texto: "Tormenta severa",
                icono: crearUrlIconoAnimado("extreme-thunderstorms-day-rain.svg"),
                iconoEstatico: "bi bi-cloud-lightning-rain-fill"
            }
        };

        return mapa[codigo] || {
            texto: "Desconocido",
            icono: crearUrlIconoAnimado("not-available.svg"),
            iconoEstatico: "bi bi-cloud-fill"
        };
    }

    function obtenerDiaSemana(fechaString) {
        const dias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
        const fecha = new Date(fechaString + 'T00:00:00');
        return dias[fecha.getDay()];
    }

    function gradosADireccion(grados) {
        if (grados === undefined || grados === null) return "";
        const sectores = ["N", "NE", "E", "SE", "S", "SO", "O", "NO", "N"];
        const indice = Math.round((grados % 360) / 45);
        return sectores[indice];
    }

    function interpretarUV(uv) {
        if (uv <= 2) return "Bajo";
        if (uv <= 5) return "Moderado";
        if (uv <= 7) return "Alto";
        if (uv <= 10) return "Muy Alto";
        return "Extremo";
    }

    async function obtenerClima(lat, lon, nombreCiudad) {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code,visibility,surface_pressure,cloud_cover,dew_point_2m&hourly=relative_humidity_2m,dew_point_2m,surface_pressure,cloud_cover,visibility&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,apparent_temperature_max,apparent_temperature_min,wind_speed_10m_max,wind_direction_10m_dominant,wind_gusts_10m_max,sunrise,sunset&timezone=auto`;

        try {
            const resp = await fetch(url);
            const data = await resp.json();
            renderizarClima(data, nombreCiudad);
        } catch (error) {
            console.error("Error obteniendo clima:", error);
            widgets.forEach(widget => {
                widget.innerHTML = `<div class="p-3 text-center texto-tema-oscuro w-100">Error al cargar datos.</div>`;
            });
        }
    }

    function renderizarClima(data, nombreCiudad) {
        const actual = data.current;
        const diario = data.daily;
        const horario = data.hourly; 
        const climaActual = interpretarClima(actual.weather_code);
        
        const visibilidadKm = actual.visibility ? (actual.visibility / 1000).toFixed(1) : "N/D";
        const dirViento = gradosADireccion(actual.wind_direction_10m);
        const uvMax = diario.uv_index_max[0] ? diario.uv_index_max[0].toFixed(1) : 0;
        const uvTexto = interpretarUV(uvMax);
        const horaActual = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

        let html = `
            <div class="d-flex flex-column h-100 w-100 texto-tema-oscuro">
                
                <div class="flex-shrink-0">
                    <div class="d-flex flex-column align-items-center justify-content-center px-1 mt-2 mb-2 text-center">
                        <h4 class="fw-bold mb-1 text-wrap lh-sm" title="Ubicación actual del pronóstico">${nombreCiudad}</h4>
                        <small class="fw-bold text-nowrap reloj-clima texto-tema-suave" style="font-size: 0.85rem;" title="Hora local actualizada">${horaActual}</small>
                    </div>
                    
                    <div class="d-flex justify-content-center align-items-center mb-2 w-100" title="Temperatura actual">
                        <div class="fw-bold m-0 text-end pe-2" style="font-size: 4.5rem; letter-spacing: -3px; line-height: 1;">${Math.round(actual.temperature_2m)}°</div>
                        <div class="text-start ps-2">
                            <img
                                src="${climaActual.icono}"
                                alt="${climaActual.texto}"
                                title="Condición actual: ${climaActual.texto}"
                                class="icono-clima-principal"
                                data-icon-type="principal"
                                data-fallback-icon="${climaActual.iconoEstatico}"
                                onerror="reemplazarIconoClima(this)"
                            >
                        </div>
                    </div>
                    
                    <p class="text-center m-0 fw-bold mb-3 text-uppercase" style="font-size: 1rem; letter-spacing: 1.5px;">${climaActual.texto}</p>

                    <div class="row g-2 text-center px-1 py-3 mx-0 rounded shadow-sm border" style="font-size: 11.5px; background: rgba(255,255,255,0.4); backdrop-filter: blur(8px); border-color: rgba(255,255,255,0.5) !important;">
                        <div class="col-6 text-truncate" title="Sensación térmica percibida por el cuerpo humano">🌡️ Sens.: <b class="texto-tema-oscuro">${Math.round(actual.apparent_temperature)}°</b></div>
                        <div class="col-6 text-truncate" title="Temperatura del Punto de Rocío">💧 Rocío: <b class="texto-tema-oscuro">${Math.round(actual.dew_point_2m)}°C</b></div>
                        <div class="col-6 text-truncate" title="Porcentaje de humedad relativa en el aire">🌫️ Humed.: <b class="texto-tema-oscuro">${actual.relative_humidity_2m}%</b></div>
                        <div class="col-6 text-truncate" title="Presión atmosférica a nivel de superficie">🔽 Presión: <b class="texto-tema-oscuro">${actual.surface_pressure}mb</b></div>
                        <div class="col-6 text-truncate" title="Dirección y velocidad promedio del viento">🌬️ Viento: <b class="texto-tema-oscuro">${dirViento} ${Math.round(actual.wind_speed_10m)}km/h</b></div>
                        <div class="col-6 text-truncate" title="Velocidad máxima de ráfagas de viento">💨 Ráfagas: <b class="texto-tema-oscuro">${Math.round(actual.wind_gusts_10m)}km/h</b></div>
                        <div class="col-6 text-truncate" title="Porcentaje de cobertura de nubes en el cielo">☁️ Nubes: <b class="texto-tema-oscuro">${actual.cloud_cover}%</b></div>
                        <div class="col-6 text-truncate" title="Visibilidad horizontal estimada">👁️ Visib.: <b class="texto-tema-oscuro">${visibilidadKm}km</b></div>
                        <div class="col-12 mt-2 pt-2 border-top" style="border-color: rgba(0,0,0,0.1) !important;" title="Índice Ultravioleta máximo estimado para hoy">
                            ☀️ Índice UV Máx: <b class="texto-tema-oscuro">${uvMax} (${uvTexto})</b>
                        </div>
                    </div>

                    <hr class="my-3 mx-1" style="border-color: rgba(0,0,0,0.15); opacity: 1;">
                    <h6 class="mb-2 fw-bold px-1 text-center" style="font-size: 1rem;">Pronóstico extendido</h6>
                </div>
                
                <div class="px-1 flex-grow-1 overflow-auto clima-scroll-invisible" style="min-height: 0;">
        `;

        for (let i = 0; i < 7; i++) {
            const nombreDia = i === 0 ? 'Hoy' : obtenerDiaSemana(diario.time[i]);
            const climaDia = interpretarClima(diario.weather_code[i]);
            const probLluvia = diario.precipitation_probability_max[i] || 0;
            const index12PM = (i * 24) + 12;

            const sensMax = Math.round(diario.apparent_temperature_max[i]);
            const sensMin = Math.round(diario.apparent_temperature_min[i]);
            const vientoMax = Math.round(diario.wind_speed_10m_max[i]);
            const rafagasMax = Math.round(diario.wind_gusts_10m_max[i]);
            const vientoDir = gradosADireccion(diario.wind_direction_10m_dominant[i]);
            const uvDia = diario.uv_index_max[i] ? diario.uv_index_max[i].toFixed(1) : 0;
            
            const humedadDia = horario.relative_humidity_2m[index12PM] || "--";
            const rocioDia = horario.dew_point_2m[index12PM] !== undefined ? Math.round(horario.dew_point_2m[index12PM]) : "--";
            const presionDia = horario.surface_pressure[index12PM] !== undefined ? Math.round(horario.surface_pressure[index12PM]) : "--";
            const nubesDia = horario.cloud_cover[index12PM] !== undefined ? horario.cloud_cover[index12PM] : "--";
            const visibDia = horario.visibility[index12PM] !== undefined ? (horario.visibility[index12PM] / 1000).toFixed(1) : "--";
            
            const lluviaHtml = probLluvia > 10 ? `<small class="texto-tema-oscuro fw-bold ms-1" style="font-size: 11px;" title="Probabilidad de precipitación: ${probLluvia}%">${probLluvia}%</small>` : '';

            html += `
                <div class="border-bottom" style="border-color: rgba(0,0,0,0.06) !important;">
                    <div class="d-flex justify-content-between align-items-center dia-item-hover p-2" style="cursor: pointer;" title="Haz clic para ver detalles de este día">
                        <span class="texto-tema-oscuro" style="width: 40px; font-weight: 700; font-size: 14px;">${nombreDia}</span>
                        
                        <div class="d-flex flex-column align-items-center justify-content-center" style="width: 100px;">
                            <span class="text-uppercase fw-bold text-center w-100 texto-tema-suave" style="font-size: 9px; margin-bottom: 2px; line-height: 1.1;">${climaDia.texto}</span>
                            <div class="d-flex align-items-center justify-content-center">
                                <img
                                    src="${climaDia.icono}"
                                    alt="${climaDia.texto}"
                                    title="${climaDia.texto}"
                                    class="icono-clima-secundario"
                                    data-icon-type="secundario"
                                    data-fallback-icon="${climaDia.iconoEstatico}"
                                    onerror="reemplazarIconoClima(this)"
                                >
                                ${lluviaHtml}
                            </div>
                        </div>
                        
                        <span class="d-flex align-items-center justify-content-end" style="width: 75px;" title="Temperatura Máxima y Mínima">
                            <span class="fw-bold texto-tema-oscuro" style="font-size: 16px;">${Math.round(diario.temperature_2m_max[i])}°</span> 
                            <span class="texto-tema-suave ms-2" style="font-size: 14px;">${Math.round(diario.temperature_2m_min[i])}°</span>
                            <i class="bi bi-chevron-down ms-2 texto-tema-suave chevron-rotar" style="font-size: 11px;"></i>
                        </span>
                    </div>
                    
                    <div class="dia-detalles d-none rounded p-2 mb-2 shadow-sm text-center mt-1" style="font-size: 11px; background: rgba(255,255,255,0.5); backdrop-filter: blur(4px);">
                        <div class="row g-1 texto-tema-oscuro">
                            <div class="col-6" title="Sensación térmica percibida por el cuerpo humano">🌡️ Sens.: <b>${sensMin}°/${sensMax}°</b></div>
                            <div class="col-6" title="Porcentaje de humedad relativa en el aire">🌫️ Humed.: <b>${humedadDia}%</b></div>
                            <div class="col-6" title="Dirección y velocidad promedio del viento">🌬️ Viento: <b>${vientoDir} ${vientoMax}km/h</b></div>
                            <div class="col-6" title="Velocidad máxima de ráfagas de viento">💨 Ráfagas: <b>${rafagasMax}km/h</b></div>
                            <div class="col-6" title="Índice Ultravioleta máximo estimado">☀️ UV: <b>${uvDia}</b></div>
                            <div class="col-6" title="Porcentaje de cobertura de nubes en el cielo">☁️ Nubes: <b>${nubesDia}%</b></div>
                            <div class="col-6" title="Temperatura del Punto de Rocío">💧 Rocío: <b>${rocioDia}°C</b></div>
                            <div class="col-6" title="Presión atmosférica a nivel de superficie">🔽 Presión: <b>${presionDia}mb</b></div>
                            <div class="col-12 mt-1" title="Visibilidad horizontal estimada">👁️ Visibilidad: <b>${visibDia} km</b></div>
                        </div>
                    </div>
                </div>
            `;
        }

        html += `
                </div>
                
                <div class="flex-shrink-0 pt-3 pb-2 w-100 border-top mt-2" style="border-color: rgba(0,0,0,0.1) !important;">
                    <div class="position-relative">
                        <input class="form-control form-control-sm input-clima-focus w-100 text-center fw-bold texto-tema-oscuro" placeholder="🔍 Buscar ciudad..." style="background: rgba(255,255,255,0.6); border: 1px solid rgba(0,0,0,0.15); border-radius: 8px; transition: all 0.2s;" title="Escribe el nombre de una ciudad para ver su clima">
                        <ul class="list-group position-absolute w-100 shadow-lg lista-ciudades-ul border-0 text-start texto-tema-oscuro" style="bottom: 100%; margin-bottom: 5px; z-index: 1050; max-height: 180px; overflow-y: auto;"></ul>
                    </div>
                </div>
            </div>
        `;

        widgets.forEach(widget => {
            widget.classList.add("h-100", "w-100"); 
            widget.innerHTML = html;
            configurarBuscadorParaWidget(widget);
            configurarDesplegables(widget);
        });
    }

    function configurarDesplegables(widget) {
        const diasItems = widget.querySelectorAll('.dia-item-hover');
        
        diasItems.forEach(item => {
            item.addEventListener('click', () => {
                const detallesActual = item.nextElementSibling;
                const iconoActual = item.querySelector('.chevron-rotar');
                const estabaOculto = detallesActual.classList.contains('d-none');
                
                widget.querySelectorAll('.dia-detalles').forEach(det => det.classList.add('d-none'));
                widget.querySelectorAll('.chevron-rotar').forEach(ic => ic.style.transform = 'rotate(0deg)');
                
                if (estabaOculto) {
                    detallesActual.classList.remove('d-none');
                    if (iconoActual) iconoActual.style.transform = 'rotate(180deg)';
                    setTimeout(() => {
                        item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }, 150);
                }
            });
        });
    }

    function configurarBuscadorParaWidget(widget) {
        const input = widget.querySelector(".input-clima-focus");
        const lista = widget.querySelector(".lista-ciudades-ul");
        let timeout = null;

        input.addEventListener("input", () => {
            clearTimeout(timeout);
            const texto = input.value.trim();
            lista.innerHTML = "";
            
            if (texto.length < 3) return;

            timeout = setTimeout(async () => {
                const url = `https://geocoding-api.open-meteo.com/v1/search?name=${texto}&count=5&language=es&format=json`;
                try {
                    const resp = await fetch(url);
                    const data = await resp.json();
                    
                    if (data.results) {
                        data.results.forEach(ciudad => {
                            const item = document.createElement("li");
                            item.classList.add("list-group-item", "list-group-item-action", "texto-tema-oscuro");
                            item.style.cursor = "pointer";
                            item.style.fontSize = "13px";
                            item.style.fontWeight = "600";
                            item.innerHTML = `<strong>${ciudad.name}</strong>, <small class="texto-tema-suave">${ciudad.admin1 || ''} (${ciudad.country})</small>`;
                            
                            item.addEventListener("click", () => {
                                localStorage.setItem("clima_lat", ciudad.latitude);
                                localStorage.setItem("clima_lon", ciudad.longitude);
                                localStorage.setItem("clima_nombre", ciudad.name);
                                obtenerClima(ciudad.latitude, ciudad.longitude, ciudad.name);
                            });
                            lista.appendChild(item);
                        });
                    }
                } catch (e) {
                    console.error("Error buscando ciudad:", e);
                }
            }, 500);
        });
    }

    async function obtenerNombrePorCoords(lat, lon) {
        try {
            const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=es`;
            const resp = await fetch(url);
            const data = await resp.json();
            return data.city || data.locality || "Ubicación Local";
        } catch (error) {
            return "Ubicación Local"; 
        }
    }

    const latGuardada = localStorage.getItem("clima_lat");
    const lonGuardada = localStorage.getItem("clima_lon");
    const nombreGuardado = localStorage.getItem("clima_nombre");

    const usarFallback = () => obtenerClima(-32.6978, -62.1069, "Marcos Juárez");

    if (latGuardada && lonGuardada && nombreGuardado) {
        obtenerClima(latGuardada, lonGuardada, nombreGuardado);
    } else if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            async pos => {
                const lat = pos.coords.latitude;
                const lon = pos.coords.longitude;
                const nombreCiudad = await obtenerNombrePorCoords(lat, lon);
                obtenerClima(lat, lon, nombreCiudad);
            },
            usarFallback, 
            { timeout: 8000 }
        );
    } else {
        usarFallback();
    }

    setInterval(() => {
        const relojes = document.querySelectorAll('.reloj-clima');
        if (relojes.length > 0) {
            const horaActualizada = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
            relojes.forEach(reloj => {
                reloj.textContent = horaActualizada;
            });
        }
    }, 10000); 
});