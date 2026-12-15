let esAdministrador = false;
let actividades = [];
let totalInscritosGlobal = 0;
let accionesConfiguradas = false;

const listaActividades = document.getElementById("listaActividades");
const formularioActividad = document.getElementById("formActividad");
const elementoModal = document.getElementById("modalActividad");
const modalActividad = new bootstrap.Modal(elementoModal);
const elementoModalInscritos = document.getElementById("modalInscritos");
const modalInscritos = new bootstrap.Modal(elementoModalInscritos);
const listaInscritosModal = document.getElementById("listaInscritosModal");

const filtroActividad = document.getElementById("filtroActividad");
const filtroRecaudo = document.getElementById("filtroRecaudo");
const limpiarFiltroActividad = document.getElementById("limpiarFiltroActividad");
const totalActividadesEl = document.getElementById("totalActividades");
const totalInscritosEl = document.getElementById("totalInscritos");
const tituloTarjetaInscritosEl = document.getElementById("tituloTarjetaInscritos");
const sumaRecaudadoEl = document.getElementById("sumaRecaudado");

async function solicitarApi(metodo, datos, query = "") {
  const opciones = {
    method: metodo,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
  };

  if (datos) {
    opciones.body = JSON.stringify(datos);
  }

  const respuesta = await fetch(`../Modelo/gestionarActividades.php${query}`, opciones);

  if (respuesta.status === 401) {
    window.location.href = "Login.html";
    throw new Error("Sesión no iniciada");
  }

  const texto = await respuesta.text();
  let resultado;
  try {
    resultado = JSON.parse(texto);
  } catch {
    const limpio = texto.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    throw new Error(limpio || "Respuesta no válida del servidor");
  }

  if (!respuesta.ok || !resultado.success) {
    throw new Error(resultado.message || "Error en la solicitud");
  }

  return resultado;
}

function actualizarResumen() {
  if (totalActividadesEl) {
    totalActividadesEl.textContent = String(actividades.length);
  }
  if (tituloTarjetaInscritosEl) {
    tituloTarjetaInscritosEl.textContent = esAdministrador ? "INSCRITOS" : "MIS INSCRIPCIONES";
  }
  if (totalInscritosEl) {
    if (esAdministrador) {
      totalInscritosEl.textContent = String(totalInscritosGlobal);
    } else {
      const mias = actividades.filter((a) => Number(a.suscrito) === 1).length;
      totalInscritosEl.textContent = String(mias);
    }
  }
  if (sumaRecaudadoEl) {
    const total = actividades.reduce((acc, item) => {
      const monto = Number(item.totalRecaudado);
      return acc + (Number.isFinite(monto) && item.totalRecaudado !== null ? monto : 0);
    }, 0);
    sumaRecaudadoEl.textContent = total.toLocaleString("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    });
  }
}

function obtenerActividadesFiltradas() {
  const texto = (filtroActividad?.value || "").trim().toLowerCase();
  const estado = filtroRecaudo?.value || "todas";

  return actividades.filter((act) => {
    const nombre = String(act.nombreActividad || "").toLowerCase();
    const muni = String(act.municipio || "").toLowerCase();
    const coincideTexto = !texto || nombre.includes(texto) || muni.includes(texto);

    const tieneRecaudo = act.totalRecaudado !== null && act.totalRecaudado !== "";
    const coincideEstado =
      estado === "todas" ||
      (estado === "recaudadas" && tieneRecaudo) ||
      (estado === "pendientes" && !tieneRecaudo);

    return coincideTexto && coincideEstado;
  });
}

async function verInscritosActividad(actividad) {
  try {
    const resultado = await solicitarApi("GET", null, `?inscritos=${actividad.idActividad}`);
    const inscritos = resultado.inscritos || [];
    document.getElementById("tituloModalInscritos").textContent =
      `Inscritos — ${actividad.nombreActividad} (${inscritos.length})`;

    listaInscritosModal.replaceChildren();
    if (inscritos.length === 0) {
      const fila = document.createElement("tr");
      const celda = document.createElement("td");
      celda.colSpan = 4;
      celda.className = "text-center py-3 text-muted";
      celda.textContent = "Aún no hay asociados inscritos en esta actividad.";
      fila.append(celda);
      listaInscritosModal.append(fila);
    } else {
      inscritos.forEach((p) => {
        const fila = document.createElement("tr");
        fila.append(
          crearCelda(p.documento ?? "—"),
          crearCelda(`${p.nombres ?? ""} ${p.apellidos ?? ""}`.trim() || "—"),
          crearCelda(p.telefono ?? "—"),
          crearCelda(p.email ?? "—")
        );
        listaInscritosModal.append(fila);
      });
    }
    modalInscritos.show();
  } catch (error) {
    alert(error.message);
  }
}

async function alternarSuscripcion(actividad) {
  try {
    const resultado = await solicitarApi("POST", {
      accion: "suscribir",
      idActividad: actividad.idActividad,
    });
    await cargarActividades();
    alert(resultado.message);
  } catch (error) {
    alert(error.message);
  }
}

function mostrarActividades() {
  listaActividades.replaceChildren();
  const filtradas = obtenerActividadesFiltradas();

  if (filtradas.length === 0) {
    const fila = document.createElement("tr");
    const celda = document.createElement("td");
    celda.colSpan = 6;
    celda.className = "text-center py-4 text-muted";
    celda.textContent = "No hay actividades disponibles.";
    fila.append(celda);
    listaActividades.append(fila);
    return;
  }

  filtradas.forEach((actividad) => {
    const fila = document.createElement("tr");
    const recaudoTexto =
      actividad.totalRecaudado === null || actividad.totalRecaudado === ""
        ? "Pendiente"
        : Number(actividad.totalRecaudado).toLocaleString("es-CO", {
            style: "currency",
            currency: "COP",
            maximumFractionDigits: 0,
          });

    const celdaInscritos = document.createElement("td");
    celdaInscritos.className = "text-center";
    const cant = Number(actividad.totalInscritos ?? 0);

    if (esAdministrador) {
      const btnVer = document.createElement("button");
      btnVer.type = "button";
      btnVer.className = "btn btn-sm badge-inscritos rounded-pill px-3";
      btnVer.innerHTML = `<i class="bi bi-people-fill me-1"></i> ${cant}`;
      btnVer.title = "Ver asociados inscritos";
      btnVer.addEventListener("click", () => verInscritosActividad(actividad));
      celdaInscritos.append(btnVer);
    } else {
      const spanCant = document.createElement("span");
      spanCant.className = "badge badge-inscritos rounded-pill px-3 py-2";
      spanCant.textContent = `${cant} inscritos`;
      celdaInscritos.append(spanCant);
    }

    fila.append(
      crearCelda(actividad.nombreActividad),
      crearCelda(actividad.fechaEvento),
      crearCelda(actividad.municipio),
      celdaInscritos,
      crearCelda(recaudoTexto)
    );

    const acciones = document.createElement("td");
    acciones.className = "text-nowrap text-center";

    if (esAdministrador) {
      const botonEditar = document.createElement("button");
      botonEditar.type = "button";
      botonEditar.className = "btn btn-sm btn-outline-primary me-2";
      botonEditar.innerHTML = '<i class="bi bi-pencil-square"></i>';
      botonEditar.addEventListener("click", () => abrirEdicion(actividad));

      const botonEliminar = document.createElement("button");
      botonEliminar.type = "button";
      botonEliminar.className = "btn btn-sm btn-outline-danger";
      botonEliminar.innerHTML = '<i class="bi bi-trash"></i>';
      botonEliminar.addEventListener("click", () => eliminarActividad(actividad));

      acciones.append(botonEditar, botonEliminar);
    } else {
      const estaSuscrito = Number(actividad.suscrito) === 1;
      const botonSuscribir = document.createElement("button");
      botonSuscribir.type = "button";
      botonSuscribir.className = estaSuscrito
        ? "btn btn-sm btn-success"
        : "btn btn-sm btn-fucsia";
      botonSuscribir.innerHTML = estaSuscrito
        ? '<i class="bi bi-check-circle me-1"></i> Inscrito'
        : '<i class="bi bi-plus-circle me-1"></i> Inscribirme';
      botonSuscribir.addEventListener("click", () => alternarSuscripcion(actividad));
      acciones.append(botonSuscribir);
    }

    fila.append(acciones);
    listaActividades.append(fila);
  });
}

async function cargarActividades() {
  try {
    const resultado = await solicitarApi("GET");

    esAdministrador = String(resultado.rol || "").toLowerCase() === "admin";
    totalInscritosGlobal = Number(resultado.totalInscritos ?? 0);
    configurarAcciones();

    actividades = resultado.actividades || [];
    actualizarResumen();
    mostrarActividades();
  } catch (error) {
    alert("Error al cargar las actividades: " + error.message);
  }
}

function crearCelda(texto) {
  const celda = document.createElement("td");
  celda.textContent = texto;
  return celda;
}

async function eliminarActividad(actividad) {
  const confirmar = window.confirm(`¿Deseas eliminar la actividad "${actividad.nombreActividad}"?`);
  if (!confirmar) {
    return;
  }

  try {
    await solicitarApi("DELETE", { idActividad: actividad.idActividad });
    await cargarActividades();
    alert("actividad eliminada correctamente");
  } catch (error) {
    alert(error.message);
  }
}

function configurarAcciones() {
  if (accionesConfiguradas) {
    return;
  }
  const botonNueva = document.getElementById("nuevaActividad");
  const encabezadoAcciones = document.getElementById("encabezadoAcciones");
  const subtitulo = document.getElementById("subtituloActividades");

  if (esAdministrador) {
    botonNueva.classList.remove("d-none");
  }
  if (encabezadoAcciones) {
    encabezadoAcciones.textContent = esAdministrador ? "Acciones" : "Inscripción";
  }
  if (subtitulo) {
    subtitulo.textContent = esAdministrador
      ? "Consulta las actividades programadas y los asociados inscritos."
      : "Consulta las actividades programadas y gestiona tu inscripción.";
  }
  accionesConfiguradas = true;
}

document.getElementById("nuevaActividad")?.addEventListener("click", () => {
  formularioActividad.reset();
  document.getElementById("idActividad").value = "";
  document.getElementById("tituloModalActividad").textContent = "Nueva actividad";
  document.getElementById("guardarActividad").textContent = "Guardar";
});

function abrirEdicion(actividad) {
  formularioActividad.reset();
  document.getElementById("idActividad").value = actividad.idActividad;
  document.getElementById("nombreActividad").value = actividad.nombreActividad;
  document.getElementById("fechaEvento").value = actividad.fechaEvento;
  document.getElementById("municipio").value = actividad.municipio;
  document.getElementById("totalRecaudado").value = actividad.totalRecaudado ?? "";

  document.getElementById("campoTotalRecaudado").classList.remove("d-none");
  document.getElementById("tituloModalActividad").textContent = "Editar actividad";
  document.getElementById("guardarActividad").textContent = "Guardar cambios";
  modalActividad.show();
}

formularioActividad.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const idActividad = document.getElementById("idActividad").value;

  const datos = {
    nombreActividad: document.getElementById("nombreActividad").value.trim(),
    fechaEvento: document.getElementById("fechaEvento").value,
    municipio: document.getElementById("municipio").value.trim(),
  };

  if (idActividad) {
    datos.idActividad = Number(idActividad);
    const total = document.getElementById("totalRecaudado").value;
    datos.totalRecaudado = total === "" ? null : Number(total);
  }

  try {
    await solicitarApi(idActividad ? "PUT" : "POST", datos);
    modalActividad.hide();
    alert("actualizada correctamente");
    cargarActividades();
  } catch (error) {
    alert(error.message);
  }
});

filtroActividad?.addEventListener("input", mostrarActividades);
filtroRecaudo?.addEventListener("change", mostrarActividades);
limpiarFiltroActividad?.addEventListener("click", () => {
  if (filtroActividad) filtroActividad.value = "";
  if (filtroRecaudo) filtroRecaudo.value = "todas";
  mostrarActividades();
});

cargarActividades();