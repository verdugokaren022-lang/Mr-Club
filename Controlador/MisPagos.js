document.addEventListener("DOMContentLoaded", () => {
    const fechaInput = document.getElementById("fechaPago");
    if (fechaInput && !fechaInput.value) {
        fechaInput.value = new Date().toISOString().slice(0, 10);
    }

    const formPago = document.getElementById("formPago");
    if (formPago) {
        formPago.addEventListener("submit", guardarPago);
        formPago.addEventListener("reset", () => {
            limpiarMensaje();
            if (fechaInput) {
                setTimeout(() => {
                    fechaInput.value = new Date().toISOString().slice(0, 10);
                }, 0);
            }
        });
    }

    cargarMisPagos();
});

function mostrarMensajePago(texto, tipo = "ok") {
    const el = document.getElementById("mensajePagos");
    if (!el) return;
    el.className = tipo === "ok" ? "alerta-ok" : "alerta-err";
    el.textContent = texto;
}

function limpiarMensaje() {
    const el = document.getElementById("mensajePagos");
    if (!el) return;
    el.className = "";
    el.textContent = "";
}

function formatearPesos(valor) {
    return Number(valor || 0).toLocaleString("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0
    });
}

async function leerJsonSeguro(respuesta) {
    const texto = await respuesta.text();
    try {
        return JSON.parse(texto);
    } catch {
        throw new Error(`Respuesta inválida del servidor (${respuesta.status}): ${texto.slice(0, 120)}`);
    }
}

function poblarSelectPrestamos(prestamos) {
    const select = document.getElementById("codigoPrestamo");
    if (!select) return;

    const valorAnterior = select.value;
    select.innerHTML = '<option value="">Selecciona uno de tus préstamos...</option>';

    prestamos.forEach((pr) => {
        const opt = document.createElement("option");
        opt.value = pr.idPrestamo;
        opt.textContent = `#${pr.idPrestamo} — ${formatearPesos(pr.valorPrestamo)} (${pr.numeroCuotas} cuotas)`;
        select.appendChild(opt);
    });

    if (valorAnterior && prestamos.some((p) => String(p.idPrestamo) === String(valorAnterior))) {
        select.value = valorAnterior;
    }
}

async function cargarMisPagos() {
    try {
        const respuesta = await fetch("../Modelo/gestionarPagos.php", {
            credentials: "same-origin"
        });

        if (respuesta.status === 401) {
            window.location.href = "Login.html";
            return;
        }

        const data = await leerJsonSeguro(respuesta);
        if (!respuesta.ok || !data.success) {
            throw new Error(data.mensaje || "No se pudieron cargar tus pagos");
        }

        const prestamos = data.prestamos || [];
        const pagos = data.pagos || [];

        poblarSelectPrestamos(prestamos);

        const totalPagado = pagos.reduce((acc, item) => {
            const monto = item.valorCuota ?? item.valorPago ?? item.monto ?? 0;
            return acc + Number(monto);
        }, 0);

        const elTotal = document.getElementById("totalPagado");
        if (elTotal) {
            elTotal.textContent = formatearPesos(totalPagado);
        }

        const tbodyPrestamos = document.getElementById("tablaMisPrestamos");
        if (tbodyPrestamos) {
            tbodyPrestamos.innerHTML = prestamos.length
                ? prestamos.map((pr) => `
                    <tr>
                        <td>#${pr.idPrestamo}</td>
                        <td>${formatearPesos(pr.valorPrestamo)}</td>
                        <td>${pr.tasaInteres}%</td>
                        <td>${pr.numeroCuotas}</td>
                        <td>${pr.fechaPrestamo}</td>
                    </tr>
                `).join("")
                : '<tr><td colspan="5">No tienes préstamos registrados.</td></tr>';
        }

        const tbodyPagos = document.getElementById("tablaMisPagos");
        if (tbodyPagos) {
            tbodyPagos.innerHTML = pagos.length
                ? pagos.map((pg) => {
                    const monto = pg.valorCuota ?? pg.valorPago ?? pg.monto ?? 0;
                    const fecha = pg.fechaPago ?? pg.fecha_pago ?? pg.fecha ?? "-";
                    return `
                        <tr>
                            <td>#${pg.idPrestamo ?? "-"}</td>
                            <td>${formatearPesos(monto)}</td>
                            <td>${fecha}</td>
                        </tr>
                    `;
                }).join("")
                : '<tr><td colspan="3">No hay pagos registrados aún.</td></tr>';
        }
    } catch (error) {
        console.error("Error en MisPagos.js:", error);
        mostrarMensajePago(error.message, "err");
    }
}

async function guardarPago(evento) {
    evento.preventDefault();
    limpiarMensaje();

    const idPrestamo = Number(document.getElementById("codigoPrestamo")?.value || 0);
    const valorCuota = Number(document.getElementById("valorCuota")?.value || 0);
    const fechaPago = document.getElementById("fechaPago")?.value || "";

    if (!idPrestamo || idPrestamo < 1) {
        mostrarMensajePago("Selecciona el préstamo al que deseas abonar.", "err");
        return;
    }
    if (!Number.isFinite(valorCuota) || valorCuota <= 0) {
        mostrarMensajePago("Ingresa un valor de cuota mayor a 0.", "err");
        return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaPago)) {
        mostrarMensajePago("Selecciona una fecha de pago válida.", "err");
        return;
    }

    const boton = evento.submitter || evento.target.querySelector("button[type='submit']");
    if (boton) boton.disabled = true;

    try {
        const respuesta = await fetch("../Modelo/gestionarPagos.php", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idPrestamo, valorCuota, fechaPago })
        });

        if (respuesta.status === 401) {
            window.location.href = "Login.html";
            return;
        }

        const data = await leerJsonSeguro(respuesta);
        if (!respuesta.ok || !data.success) {
            throw new Error(data.mensaje || "No se pudo registrar el pago");
        }

        mostrarMensajePago(data.mensaje || "Pago registrado correctamente.", "ok");
        document.getElementById("valorCuota").value = "";
        await cargarMisPagos();
    } catch (error) {
        mostrarMensajePago(error.message, "err");
    } finally {
        if (boton) boton.disabled = false;
    }
}