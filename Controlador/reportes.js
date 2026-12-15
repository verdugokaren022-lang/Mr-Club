document.addEventListener("DOMContentLoaded", () => {
    const selectReporte = document.getElementById("selectReporte");
    const fechaInicio = document.getElementById("fechaInicio");
    const fechaFin = document.getElementById("fechaFin");
    const btnGenerarReporte = document.getElementById("btnGenerarReporte");
    const btnImprimirReporte = document.getElementById("btnImprimirReporte");
    const cuerpoResumen = document.getElementById("cuerpoResumen");
    const cuerpoDetalle = document.getElementById("cuerpoDetalle");

    function formatoPesos(valor) {
        if (valor === null || valor === undefined) return "N/A";
        return Number(valor).toLocaleString("es-CO", {
            style: "currency",
            currency: "COP",
            maximumFractionDigits: 0
        });
    }

    function actualizarEncabezadosDetalle(tipo) {
        const col1 = document.getElementById("col1");
        const col2 = document.getElementById("col2");
        const col3 = document.getElementById("col3");
        const col4 = document.getElementById("col4");
        const col5 = document.getElementById("col5");

        if (tipo === "participacion") {
            col1.textContent = "Actividad";
            col2.textContent = "Fecha";
            col3.textContent = "Municipio";
            col4.textContent = "Inscritos";
            col5.textContent = "Recaudado ($)";
        } else if (tipo === "asociados") {
            col1.textContent = "Asociado";
            col2.textContent = "Documento";
            col3.textContent = "Ciudad";
            col4.textContent = "Rol";
            col5.textContent = "Monto ($)";
        } else {
            col1.textContent = "Asociado";
            col2.textContent = "Fecha Préstamo";
            col3.textContent = "Plazo / Tasa";
            col4.textContent = "Código";
            col5.textContent = "Monto ($)";
        }
    }

    async function cargarReportes() {
        const tipo = selectReporte?.value || "saldos";
        const params = new URLSearchParams({ tipo });
        if (fechaInicio?.value) params.set("fechaInicio", fechaInicio.value);
        if (fechaFin?.value) params.set("fechaFin", fechaFin.value);

        try {
            const resp = await fetch(`../Modelo/reportes.php?${params.toString()}`, {
                credentials: "same-origin"
            });
            if (resp.status === 401) {
                window.location.href = "Login.html";
                return;
            }
            const data = await resp.json();
            if (!resp.ok || !data.success) {
                throw new Error(data.message || "No se pudieron cargar los reportes");
            }

            cuerpoResumen.innerHTML = (data.resumen || []).map((item) => {
                const claseBadge = item.badge === "warning"
                    ? "badge-warning"
                    : item.badge === "info"
                    ? "badge-info"
                    : "badge-success";
                return `
                    <tr>
                        <td><strong>${item.concepto}</strong></td>
                        <td>${item.registros}</td>
                        <td>${formatoPesos(item.monto)}</td>
                        <td><span class="badge ${claseBadge}">${item.estado}</span></td>
                    </tr>
                `;
            }).join("");

            actualizarEncabezadosDetalle(tipo);
            const filasDetalle = data.detalle || [];
            if (filasDetalle.length === 0) {
                cuerpoDetalle.innerHTML = `
                    <tr>
                        <td colspan="5" style="text-align:center;color:#6c5b7b;padding:18px;">
                            No hay registros para mostrar en este reporte.
                        </td>
                    </tr>
                `;
            } else {
                cuerpoDetalle.innerHTML = filasDetalle.map((d) => `
                    <tr>
                        <td>${d.titulo ?? ""}</td>
                        <td>${d.fecha ?? ""}</td>
                        <td>${d.extra1 ?? ""}</td>
                        <td>${d.extra2 ?? ""}</td>
                        <td>${tipo === "asociados" ? "N/A" : formatoPesos(d.monto)}</td>
                    </tr>
                `).join("");
            }
        } catch (err) {
            alert("Error en reportes: " + err.message);
        }
    }

    btnGenerarReporte?.addEventListener("click", cargarReportes);
    selectReporte?.addEventListener("change", cargarReportes);
    btnImprimirReporte?.addEventListener("click", () => window.print());

    cargarReportes();
});