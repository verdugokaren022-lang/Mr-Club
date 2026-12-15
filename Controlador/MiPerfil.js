const formPerfil = document.getElementById("formPerfil");
const mensaje = document.getElementById("mensaje");
const btnRestablecer = document.getElementById("btnRestablecer");

function mostrarMensaje(texto, tipo = "success") {
    if (!mensaje) return;
    mensaje.className = `alert-${tipo}`;
    mensaje.textContent = texto;
}

async function solicitarApi(metodo, datos = null) {
    const opciones = {
        method: metodo,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
    };

    if (datos) {
        opciones.body = JSON.stringify(datos);
    }

    const respuesta = await fetch("../Modelo/gestionarPerfil.php", opciones);

    if (respuesta.status === 401) {
        window.location.href = "Login.html";
        throw new Error("Sesión no iniciada");
    }

    const textoRespuesta = await respuesta.text();
    let resultado;

    try {
        resultado = JSON.parse(textoRespuesta);
    } catch {
        throw new Error(`Respuesta inválida del servidor (${respuesta.status}): ${textoRespuesta.slice(0, 120)}`);
    }

    if (!respuesta.ok || !resultado.success) {
        throw new Error(resultado.mensaje || "Error en la solicitud");
    }

    return resultado;
}

async function cargarPerfil() {
    try {
        const resultado = await solicitarApi("GET");
        const perfil = resultado.perfil;

        document.getElementById("documento").value = perfil.documento ?? "";
        document.getElementById("nombres").value = perfil.nombres ?? "";
        document.getElementById("apellidos").value = perfil.apellidos ?? "";
        document.getElementById("email").value = perfil.email ?? "";

        const avatar = document.getElementById("avatarInicial");
        if (avatar && perfil.nombres) {
            avatar.textContent = perfil.nombres.trim().charAt(0).toUpperCase();
        }

        const nombreCompleto = `${perfil.nombres ?? ""} ${perfil.apellidos ?? ""}`.trim();
        const resumenNombre = document.getElementById("resumenNombre");
        const resumenEmail = document.getElementById("resumenEmail");
        const resumenDocumento = document.getElementById("resumenDocumento");

        if (resumenNombre) resumenNombre.textContent = nombreCompleto || "Asociado";
        if (resumenEmail) resumenEmail.textContent = perfil.email ?? "";
        if (resumenDocumento) resumenDocumento.textContent = perfil.documento ?? "-";
    } catch (error) {
        mostrarMensaje(error.message, "danger");
    }
}

if (btnRestablecer) {
    btnRestablecer.addEventListener("click", () => {
        if (mensaje) mensaje.textContent = "";
        cargarPerfil();
    });
}

if (formPerfil) {
    formPerfil.addEventListener("submit", async (evento) => {
        evento.preventDefault();

        const datos = {
            nombres: document.getElementById("nombres").value.trim(),
            apellidos: document.getElementById("apellidos").value.trim(),
            email: document.getElementById("email").value.trim(),
        };

        try {
            const resultado = await solicitarApi("PUT", datos);
            mostrarMensaje(resultado.mensaje, "success");
            await cargarPerfil();
        } catch (error) {
            mostrarMensaje(error.message, "danger");
        }
    });
}

document.addEventListener("DOMContentLoaded", cargarPerfil);