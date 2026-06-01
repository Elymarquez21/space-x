/* ══════════════════════════════════════════════════════════════════════
   SpaceX Flight Control Center — Lógica principal
   Archivo: js/control-vuelos.js
   Proyecto de Desempeño · SENA Formación Complementaria 3406211
   ══════════════════════════════════════════════════════════════════════ */

'use strict';

/* ─────────────────────────────────────────────────────────────────────
   SECCIÓN 1 — ALMACÉN DE DATOS
   Declara las estructuras de datos que usará toda la aplicación.
   ───────────────────────────────────────────────────────────────────── */

// Array principal que almacena todos los objetos lanzamiento registrados.
const lanzamientos = [];

// Contador interno para generar IDs únicos secuenciales (SX-2026-001, etc.).
let contadorId = 1;

// Variable que guarda el filtro activo actualmente ('todos' por defecto).
let filtroActivo = 'todos';


/* ─────────────────────────────────────────────────────────────────────
   SECCIÓN 2 — REFERENCIAS AL DOM
   Obtén y almacena aquí todas las referencias a elementos del HTML
   que usarás más de una vez, usando sus IDs.
   ───────────────────────────────────────────────────────────────────── */

// Topbar
const relojPrincipal      = document.getElementById('reloj-principal');
const contadorLanzamientos = document.getElementById('contador-lanzamientos');

// Formulario y sus campos
const formLanzamiento      = document.getElementById('form-lanzamiento');
const inputNombreSerie     = document.getElementById('input-nombre-serie');
const selectTipoCohete     = document.getElementById('select-tipo-cohete');
const inputFechaLanzamiento = document.getElementById('input-fecha-lanzamiento');
const inputObjetivoMision  = document.getElementById('input-objetivo-mision');
const inputIdEdicion       = document.getElementById('input-id-edicion');
const btnRegistrar         = document.getElementById('btn-registrar');
const btnCancelarEdicion   = document.getElementById('btn-cancelar-edicion');

// Panel de estadísticas
const statPendientes  = document.getElementById('stat-pendientes');
const statLanzados    = document.getElementById('stat-lanzados');
const statCancelados  = document.getElementById('stat-cancelados');
const statTotal       = document.getElementById('stat-total');

// Panel principal
const grupoFiltros     = document.getElementById('grupo-filtros');
const contadorVisibles = document.getElementById('contador-visibles');
const gridLanzamientos = document.getElementById('grid-lanzamientos');
const estadoVacio      = document.getElementById('estado-vacio');


/* ─────────────────────────────────────────────────────────────────────
   SECCIÓN 3 — RELOJ UTC EN TIEMPO REAL
   Implementa la función que actualiza el reloj y el intervalo que
   la llama cada segundo.
   ───────────────────────────────────────────────────────────────────── */

// Función que lee la hora UTC actual y la muestra en el elemento del reloj.
const actualizarReloj = () => {
  const ahora   = new Date();
  const horas   = String(ahora.getUTCHours()).padStart(2, '0');
  const minutos = String(ahora.getUTCMinutes()).padStart(2, '0');
  const segundos = String(ahora.getUTCSeconds()).padStart(2, '0');
  relojPrincipal.textContent = `${horas}:${minutos}:${segundos}Z`;
};

// Llama a la función inmediatamente y luego la repite cada 1000 ms.
actualizarReloj();
setInterval(actualizarReloj, 1000);


/* ─────────────────────────────────────────────────────────────────────
   SECCIÓN 4 — GENERADOR DE ID ÚNICO
   Implementa la función que devuelve un ID con el formato SX-YYYY-NNN.
   ───────────────────────────────────────────────────────────────────── */

// Genera un ID único con el formato "SX-YYYY-NNN" usando el año actual
// y el contador interno, luego incrementa el contador.
const generarId = () => {
  const anio      = new Date().getFullYear();
  const secuencia = String(contadorId).padStart(3, '0');
  contadorId++;
  return `SX-${anio}-${secuencia}`;
};


/* ─────────────────────────────────────────────────────────────────────
   SECCIÓN 5 — RENDERIZADO DE TARJETAS
   Implementa las funciones encargadas de construir el HTML de cada
   tarjeta y de actualizar el grid completo.
   ───────────────────────────────────────────────────────────────────── */

// Recibe un objeto lanzamiento y devuelve el string HTML de la tarjeta.
const crearHTMLTarjeta = (lanzamiento) => {
  const { id, nombre, tipo, fecha, objetivo, estado } = lanzamiento;

  // Formatea la fecha para mostrarla en la tarjeta (legible para el usuario).
  const fechaFormateada = fecha
    ? new Date(fecha).toLocaleString('es-CO', {
        year:   'numeric', month:  '2-digit', day:    '2-digit',
        hour:   '2-digit', minute: '2-digit', hour12: false
      })
    : 'SIN FECHA';

  // Mapea el valor del tipo al texto que se mostrará en la tarjeta.
  const tiposTexto = {
    'falcon':       'FALCON 9',
    'falcon-heavy': 'FALCON HEAVY',
    'starship':     'STARSHIP'
  };
  const tipoTexto = tiposTexto[tipo] || tipo.toUpperCase();

  return `
    <article class="organism-launch-card organism-launch-card--${estado}"
             data-id="${id}"
             data-tipo="${tipo}"
             data-estado="${estado}">
      <div class="molecule-card-header">
        <span class="molecule-card-header__id atom-mono">${id}</span>
        <span class="atom-badge atom-badge--${estado}">${estado.toUpperCase()}</span>
      </div>
      <div class="molecule-card-body">
        <div class="molecule-card-body__name">${nombre}</div>
        <div class="molecule-card-body__type">${tipoTexto}</div>
        <div class="molecule-card-body__objective">${objetivo}</div>
        <div class="molecule-card-body__date atom-mono">${fechaFormateada}</div>
      </div>
      <div class="molecule-card-footer">
        <button class="atom-btn atom-btn--secondary atom-btn--sm"
                data-action="editar"
                data-id="${id}">EDITAR</button>
        ${estado === 'pendiente' ? `<button class="atom-btn atom-btn--primary atom-btn--sm"
                data-action="lanzar"
                data-id="${id}">LANZAR</button>` : ''}
        <button class="atom-btn atom-btn--danger atom-btn--sm"
                data-action="cancelar"
                data-id="${id}">CANCELAR</button>
      </div>
    </article>
  `;
};

// Filtra el array según filtroActivo, reconstruye el grid y actualiza
// el contador de registros visibles.
const renderizarGrid = () => {
  // Filtra los lanzamientos según el filtro activo.
  const visibles = filtroActivo === 'todos'
    ? lanzamientos
    : lanzamientos.filter(l => l.estado === filtroActivo);

  // Muestra u oculta el estado vacío.
  estadoVacio.style.display = visibles.length === 0 ? 'flex' : 'none';

  // Elimina las tarjetas existentes (mantiene el estado vacío en el DOM).
  const tarjetasExistentes = gridLanzamientos.querySelectorAll('.organism-launch-card');
  tarjetasExistentes.forEach(t => t.remove());

  // Inserta una tarjeta por cada lanzamiento visible.
  visibles.forEach(lanzamiento => {
    gridLanzamientos.insertAdjacentHTML('beforeend', crearHTMLTarjeta(lanzamiento));
  });

  // Actualiza el contador de registros visibles en la barra de filtros.
  contadorVisibles.textContent = `${visibles.length} REGISTRO${visibles.length !== 1 ? 'S' : ''}`;
};


/* ─────────────────────────────────────────────────────────────────────
   SECCIÓN 6 — ACTUALIZACIÓN DE ESTADÍSTICAS Y CONTADORES
   Implementa la función que recorre el almacén y actualiza todos los
   contadores de la interfaz (topbar + panel de estadísticas).
   ───────────────────────────────────────────────────────────────────── */

// Calcula los totales por estado y actualiza los elementos del DOM.
const actualizarEstadisticas = () => {
  const pendientes = lanzamientos.filter(l => l.estado === 'pendiente').length;
  const lanzados   = lanzamientos.filter(l => l.estado === 'lanzado').length;
  const cancelados = lanzamientos.filter(l => l.estado === 'cancelado').length;
  const total      = lanzamientos.length;

  statPendientes.textContent         = pendientes;
  statLanzados.textContent           = lanzados;
  statCancelados.textContent         = cancelados;
  statTotal.textContent              = total;
  contadorLanzamientos.textContent   = total;
};


/* ─────────────────────────────────────────────────────────────────────
   SECCIÓN 7 — LÓGICA DEL FORMULARIO (REGISTRAR / EDITAR)
   Implementa el manejador del evento submit del formulario.
   Debe funcionar tanto para registrar un nuevo lanzamiento como para
   guardar los cambios de uno existente (modo edición).
   ───────────────────────────────────────────────────────────────────── */

// Función de validación: devuelve true si todos los campos tienen valor.
const formularioEsValido = () => {
  return (
    inputNombreSerie.value.trim()      !== '' &&
    selectTipoCohete.value             !== '' &&
    inputFechaLanzamiento.value        !== '' &&
    inputObjetivoMision.value.trim()   !== ''
  );
};

// Limpia todos los campos del formulario y sale del modo edición.
const limpiarFormulario = () => {
  inputNombreSerie.value      = '';
  selectTipoCohete.value      = '';
  inputFechaLanzamiento.value = '';
  inputObjetivoMision.value   = '';
  inputIdEdicion.value        = '';

  // Restaura el texto del botón y oculta el botón de cancelar edición.
  btnRegistrar.innerHTML           = '&#9654;&nbsp;REGISTRAR LANZAMIENTO';
  btnCancelarEdicion.style.display = 'none';
};

// Manejador del evento submit del formulario.
formLanzamiento.addEventListener('submit', (evento) => {
  evento.preventDefault();

  // Valida que todos los campos estén completos antes de continuar.
  if (!formularioEsValido()) {
    alert('⚠️ Completa todos los campos antes de registrar el lanzamiento.');
    return;
  }

  try {
    const idEdicion = inputIdEdicion.value;

    if (idEdicion) {
      // ── MODO EDICIÓN: actualiza el lanzamiento existente ──
      const indice = lanzamientos.findIndex(l => l.id === idEdicion);

      if (indice !== -1) {
        lanzamientos[indice].nombre   = inputNombreSerie.value.trim().toUpperCase();
        lanzamientos[indice].tipo     = selectTipoCohete.value;
        lanzamientos[indice].fecha    = inputFechaLanzamiento.value;
        lanzamientos[indice].objetivo = inputObjetivoMision.value.trim();
      }
    } else {
      // ── MODO REGISTRO: crea un objeto nuevo y lo agrega al almacén ──
      const nuevoLanzamiento = {
        id:       generarId(),
        nombre:   inputNombreSerie.value.trim().toUpperCase(),
        tipo:     selectTipoCohete.value,
        fecha:    inputFechaLanzamiento.value,
        objetivo: inputObjetivoMision.value.trim(),
        estado:   'pendiente'
      };

      lanzamientos.push(nuevoLanzamiento);
    }

    // Limpia el formulario, actualiza estadísticas y re-renderiza el grid.
    limpiarFormulario();
    actualizarEstadisticas();
    renderizarGrid();

  } catch (error) {
    console.error('Error al procesar el formulario:', error);
    alert('❌ Ocurrió un error al guardar el lanzamiento. Revisa la consola.');
  }
});


/* ─────────────────────────────────────────────────────────────────────
   SECCIÓN 8 — ACCIONES DE LAS TARJETAS (EDITAR / CANCELAR)
   Implementa la delegación de eventos en el grid para capturar los
   clics en los botones EDITAR y CANCELAR de cada tarjeta.
   ───────────────────────────────────────────────────────────────────── */

// Carga los datos de un lanzamiento en el formulario para editarlo.
const activarModoEdicion = (id) => {
  const lanzamiento = lanzamientos.find(l => l.id === id);

  if (!lanzamiento) return;

  inputNombreSerie.value      = lanzamiento.nombre;
  selectTipoCohete.value      = lanzamiento.tipo;
  inputFechaLanzamiento.value = lanzamiento.fecha;
  inputObjetivoMision.value   = lanzamiento.objetivo;
  inputIdEdicion.value        = lanzamiento.id;

  // Actualiza el texto del botón y muestra el botón de cancelar edición.
  btnRegistrar.innerHTML           = '&#9998;&nbsp;GUARDAR CAMBIOS';
  btnCancelarEdicion.style.display = 'block';

  // Desplaza la vista al formulario para que el usuario lo vea.
  formLanzamiento.scrollIntoView({ behavior: 'smooth' });
};

// Cambia el estado de un lanzamiento a 'cancelado' (solo desde 'pendiente').
const cancelarLanzamiento = (id) => {
  const lanzamiento = lanzamientos.find(l => l.id === id);

  if (!lanzamiento) return;

  if (lanzamiento.estado === 'pendiente') {
    lanzamiento.estado = 'cancelado';
    actualizarEstadisticas();
    renderizarGrid();
  } else {
    alert(`⚠️ Solo se pueden cancelar lanzamientos en estado PENDIENTE.\nEste lanzamiento está: ${lanzamiento.estado.toUpperCase()}.`);
  }
};

// Cambia el estado de un lanzamiento a 'lanzado' (solo desde 'pendiente').
const lanzarLanzamiento = (id) => {
  const lanzamiento = lanzamientos.find(l => l.id === id);

  if (!lanzamiento) return;

  if (lanzamiento.estado === 'pendiente') {
    lanzamiento.estado = 'lanzado';
    actualizarEstadisticas();
    renderizarGrid();
  } else {
    alert(`⚠️ Solo se pueden lanzar misiones en estado PENDIENTE.\nEste lanzamiento está: ${lanzamiento.estado.toUpperCase()}.`);
  }
};

// Delegación de eventos: escucha todos los clics dentro del grid.
gridLanzamientos.addEventListener('click', (evento) => {
  const boton = evento.target.closest('[data-action]');
  if (!boton) return;

  const accion = boton.dataset.action;
  const id     = boton.dataset.id;

  if (accion === 'editar') {
    activarModoEdicion(id);
  } else if (accion === 'lanzar') {
    lanzarLanzamiento(id);
  } else if (accion === 'cancelar') {
    cancelarLanzamiento(id);
  }
});


/* ─────────────────────────────────────────────────────────────────────
   SECCIÓN 9 — FILTRADO DE TARJETAS
   Implementa la delegación de eventos en el grupo de botones de filtro.
   Al hacer clic en un botón, activa el filtro correspondiente y
   actualiza la clase CSS del botón activo.
   ───────────────────────────────────────────────────────────────────── */

// Delegación de eventos en el contenedor de botones de filtro.
grupoFiltros.addEventListener('click', (evento) => {
  const boton = evento.target.closest('[data-filter]');
  if (!boton) return;

  // Actualiza la variable de filtro activo.
  filtroActivo = boton.dataset.filter;

  // Quita la clase activa de todos los botones y la agrega solo al pulsado.
  const botonesFiltr = grupoFiltros.querySelectorAll('[data-filter]');
  botonesFiltr.forEach(b => b.classList.remove('atom-btn--filter-active'));
  boton.classList.add('atom-btn--filter-active');

  // Re-renderiza el grid con el nuevo filtro.
  renderizarGrid();
});


/* ─────────────────────────────────────────────────────────────────────
   SECCIÓN 10 — EFECTOS HOVER EN LAS TARJETAS
   Implementa la delegación de eventos para agregar y quitar la clase
   CSS "is-hovered" en las tarjetas al pasar y retirar el cursor.
   ───────────────────────────────────────────────────────────────────── */

// Agrega la clase is-hovered al entrar el cursor sobre una tarjeta.
gridLanzamientos.addEventListener('mouseover', (evento) => {
  const tarjeta = evento.target.closest('.organism-launch-card');
  if (tarjeta) {
    tarjeta.classList.add('is-hovered');
  }
});

// Quita la clase is-hovered al salir el cursor de una tarjeta.
gridLanzamientos.addEventListener('mouseout', (evento) => {
  const tarjeta = evento.target.closest('.organism-launch-card');
  if (tarjeta) {
    tarjeta.classList.remove('is-hovered');
  }
});


/* ─────────────────────────────────────────────────────────────────────
   INICIALIZACIÓN
   Configura el estado inicial de la interfaz al cargar la página.
   ───────────────────────────────────────────────────────────────────── */

// Oculta el botón de cancelar edición al inicio (solo visible en modo edición).
btnCancelarEdicion.style.display = 'none';

// Evento del botón cancelar edición: limpia el formulario y sale del modo edición.
btnCancelarEdicion.addEventListener('click', limpiarFormulario);

// Renderiza el grid y estadísticas por primera vez (vacíos al inicio).
actualizarEstadisticas();
renderizarGrid();