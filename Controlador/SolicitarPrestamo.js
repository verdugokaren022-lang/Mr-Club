const TASA_MENSUAL_DEFECTO = 1.5;

document.addEventListener("DOMContentLoaded", () => {
    const inputValor = document.getElementById("valorSolicitado");
    const inputCuotas = document.getElementById("cuotasSolicitadas");
    const form = document.getElementById("formSolicitarPrestamo");

    if (inputValor) inputValor.addEventListener("input", actualizarSimulacion);
    if (inputCuotas) inputCuotas.addEventListener("input", actualizarSimulacion);
    if (form) form.addEventListener("submit", enviarSolicitud);

    actualizarSimulacion();
    cargarMisSolicitudes();
});

function formatoCOP(valor) {
    return Number(valor || 0).toLocaleString("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0
    });
}

function mostrarAlerta(texto, tipo = "ok") {
    const el = document.getElementById("mensajeSolicitud");
    if (!el) return;
    el.className = tipo === "ok" ? "alerta-ok" : "alerta-err";
    el.textContent = texto;
}

function actualizarSimulacion() {
    const monto = Number(document.getElementById("valorSolicitado")?.value || 0);
    const meses = Math.trunc(Number(document.getElementById("cuotasSolicitadas")?.value || 0));
    const tasa = TASA_MENSUAL_DEFECTO / 100;

    let cuota = 0;
    let total = 0;

    if (monto > 0 && meses > 0) {
        if (tasa === 0) {
            cuota = monto / meses;
        } else {
            const factor = Math.pow(1 + tasa, meses);
            cuota = (monto * tasa * factor) / (factor - 1);
        }
        cuota = Math.round(cuota);
        total = Math.round(cuota * meses);
    }

    const interesTotal = Math.max(total - monto, 0);

    document.getElementById("simCuota").textContent = formatoCOP(cuota);
    document.getElementById("simInteres").textContent = formatoCOP(interesTotal);
    document.getElementById("simTotal").textContent = formatoCOP(total);
}

async function leerJson(respuesta) {
    const texto = await respuesta.text();
    try {
        return JSON.parse(texto);
    } catch {
        throw new Error(`Respuesta inválida del servidor (${respuesta.status}): ${texto.slice(0, 120)}`);
    }
}

async function cargarMisSolicitudes() {
    const tbody = document.getElementById("tablaMisSolicitudes");
    if (!tbody) return;

    try {
        const resp = await fetch("../Modelo/gestionarSolicitudes.php?accion=mis_solicitudes", {
            credentials: "same-origin"
        });

        if (resp.status === 401) {
            window.location.href = "Login.html";
            return;
        }

        const data = await leerJson(resp);
        if (!resp.ok || !data.success) {
            throw new Error(data.mensaje || "No se pudieron cargar tus solicitudes");
        }

        const lista = data.solicitudes || data.misSolicitudes || [];
        tbody.innerHTML = lista.length
            ? lista.map((s) => `
                <tr>
                    <td>${s.fechaSolicitud ?? s.fecha_solicitud ?? s.fecha ?? "-"}</td>
                    <td>${formatoCOP(s.valorSolicitado ?? s.valor_solicitado ?? s.valorPrestamo ?? 0)}</td>
                    <td>${s.numeroCuotas ?? s.numero_cuotas ?? "-"}</td>
                    <td>${s.estado ?? "Pendiente"}</td>
                </tr>
            `).join("")
            : '<tr><td colspan="4">Aún no has enviado solicitudes de préstamo.</td></tr>';
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="4">${err.message}</td></tr>`;
    }
}

async function enviarSolicitud(evento) {
    evento.preventDefault();

    const valorSolicitado = Number(document.getElementById("valorSolicitado")?.value || 0);
    const numeroCuotas = Number(document.getElementById("cuotasSolicitadas")?.value || 0);

    if (!Number.isFinite(valorSolicitado) || valorSolicitado <= 0 || valorSolicitado > 80000000) {
        mostrarAlerta("Ingresa un valor entre $1 y $80.000.000.", "err");
        return;
    }
    if (!Number.isInteger(numeroCuotas) || numeroCuotas < 1 || numeroCuotas > 360) {
        mostrarAlerta("Ingresa un número de cuotas válido.", "err");
        return;
    }

    const boton = evento.submitter || evento.target.querySelector("button[type='submit']");
    if (boton) boton.disabled = true;

    try {
        const resp = await fetch("../Modelo/gestionarSolicitudes.php", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                valorSolicitado,
                numeroCuotas,
                tasaInteres: TASA_MENSUAL_DEFECTO
            })
        });

        if (resp.status === 401) {
            window.location.href = "Login.html";
            return;
        }

        const data = await leerJson(resp);
        if (!resp.ok || !data.success) {
            throw new Error(data.mensaje || "No se pudo registrar la solicitud");
        }

        mostrarAlerta(data.mensaje || "Solicitud enviada correctamente.", "ok");
        evento.target.reset();
        actualizarSimulacion();
        await cargarMisSolicitudes();
    } catch (err) {
        mostrarAlerta(err.message, "err");
    } finally {
        if (boton) boton.disabled = false;
    }
}