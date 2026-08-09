/* ==========================================================================
   TEMÍSTOCLES · estado.js
   Estado global compartido entre módulos, catálogos institucionales y
   persistencia. En las fases 1–6 la persistencia es localStorage; en la
   fase 7 este mismo módulo enruta hacia Google Sheets + Apps Script sin
   que los módulos de interfaz tengan que cambiar.
   ========================================================================== */

window.Temistocles = (function () {
  'use strict';

  var VERSION = '1.2.0-fase3';
  var LLAVE_SESION = 'temistocles:sesion';
  /* v3: la unidad de captura pasó de ciclo escolar a periodo lectivo
     —cada ciclo tiene dos—, y la matrícula se indexa por semestre. */
  var PREFIJO_DATOS = 'temistocles:v3:';

  /* ---------------------------------------------------------------------
     Catálogo de planteles supervisados
     --------------------------------------------------------------------- */
  var SUBSISTEMAS = ['DGETI', 'DGETAyCM', 'DGB'];

  /* nuevaCreacion: planteles con apenas un año de operación. Todavía no
     tienen una generación que haya recorrido los seis semestres, así que
     su eficiencia terminal se registra como valor proyectado temporal. */
  var PLANTELES = [
    { usuario: 'cbtis29',   nombre: 'CBTis 29',           cct: '15DCT0161W',  subsistema: 'DGETI' },
    { usuario: 'cbtis133',  nombre: 'CBTis 133',          cct: '15DCT0001I',  subsistema: 'DGETI' },
    { usuario: 'cbtis180',  nombre: 'CBTis 180',          cct: '15DCT0213L',  subsistema: 'DGETI' },
    { usuario: 'cbtis203',  nombre: 'CBTis 203',          cct: '15DCT0215J',  subsistema: 'DGETI' },
    { usuario: 'cetis36',   nombre: 'CETis 36',           cct: '15DCT0004F',  subsistema: 'DGETI' },
    { usuario: 'cetis95',   nombre: 'CETis 95',           cct: '15DCT0010Q',  subsistema: 'DGETI' },
    { usuario: 'cbtis289',  nombre: 'CBTis 289',          cct: '15DCT0017J',  subsistema: 'DGETI',    nuevaCreacion: true },
    { usuario: 'cbta128',   nombre: 'CBTA 128',           cct: '15DTA0097N',  subsistema: 'DGETAyCM' },
    { usuario: 'ceb-ecatepec',        nombre: 'CEB Ecatepec',        cct: '15DBP00007R', subsistema: 'DGB', nuevaCreacion: true },
    { usuario: 'ceb-tecamac',         nombre: 'CEB Tecámac',         cct: '15DBP00012C', subsistema: 'DGB', nuevaCreacion: true },
    { usuario: 'ceb-nicolas-romero',  nombre: 'CEB Nicolás Romero',  cct: '15DBP00011D', subsistema: 'DGB', nuevaCreacion: true }
  ];

  /* Subsistemas que imparten carreras técnicas como parte del currículum
     profesional. La DGB no las imparte: sólo el componente de formación
     fundamental del Marco Curricular Común. */
  function tieneCarrerasTecnicas(subsistema) {
    return subsistema === 'DGETI' || subsistema === 'DGETAyCM';
  }

  /* Componente de formación fundamental del Marco Curricular Común de
     Bachillerato (federal). Común a los tres subsistemas. */
  var ASIGNATURAS_MCCB = [
    'Lengua y comunicación',
    'Pensamiento matemático',
    'Inglés',
    'Ciencias Naturales',
    'Cultura Digital',
    'Humanidades',
    'Ciencias Sociales',
    'Conciencia Histórica'
  ];

  /* Cuenta(s) de supervisión: acceden con las mismas credenciales de
     demostración, pero no representan un plantel. En esta fase la sesión
     de supervisor aterriza igual que la de un plantel; la vista
     comparativa de los once planteles queda fuera de alcance de la v1. */
  var SUPERVISORES = [
    { usuario: 'eliseo.anaya', nombre: 'Eliseo Anaya Dorantes', cargo: 'Supervisor SEMS en el Estado de México', cargoCorto: 'Supervisor SEMS', subsistema: 'Supervisión SEMS', cct: '' }
  ];

  /* Ciclos escolares soportados. La estructura admite ciclos futuros:
     basta agregarlos aquí y el resto del sistema los reconoce. */
  var CICLOS = ['2025-2026', '2026-2027'];

  /* Cada ciclo escolar se compone de dos periodos lectivos:
       (1) semestre non → 1.º, 3.º y 5.º
       (2) semestre par → 2.º, 4.º y 6.º
     El periodo lectivo, no el ciclo, es la unidad de captura de toda la
     herramienta: es lo que permite comparar un semestre contra el
     inmediato superior y calcular promoción y abandono. */
  var PERIODOS = (function () {
    var lista = [];
    for (var i = 0; i < CICLOS.length; i++) {
      lista.push({ id: CICLOS[i] + ' (1)', ciclo: CICLOS[i], parte: 1 });
      lista.push({ id: CICLOS[i] + ' (2)', ciclo: CICLOS[i], parte: 2 });
    }
    return lista;
  })();

  var IDS_PERIODOS = PERIODOS.map(function (p) { return p.id; });

  /* Periodo de captura corriente. Se actualiza al avanzar el calendario
     escolar; el resto del sistema no depende de este valor. */
  var PERIODO_PREDETERMINADO = '2026-2027 (1)';

  var TURNOS = ['Matutino', 'Vespertino'];

  /* Catálogo cerrado de infraestructura escolar (módulo de fase 2). */
  var INFRAESTRUCTURA = [
    'Aulas',
    'Laboratorios de cómputo',
    'Laboratorios de ciencias naturales',
    'Talleres',
    'Salas audiovisuales',
    'Sanitarios para estudiantes',
    'Sanitarios para personal',
    'Espacios deportivos',
    'Espacios para venta de alimentos',
    'Oficinas',
    'Auditorios',
    'Bibliotecas'
  ];

  var CONDICIONES = ['Óptima', 'Aceptable', 'Requiere mantenimiento', 'Fuera de servicio'];

  /* Credenciales de demostración (fases 1–6). En la fase 7 la
     autenticación se resuelve contra Google Sheets y esta lista
     deja de utilizarse. */
  var PASS_DEMO = 'demo2026';

  /* ---------------------------------------------------------------------
     Estructura de datos del plantel
     --------------------------------------------------------------------- */
  function estadoInicial(plantel) {
    return {
      version: VERSION,
      plantel: {
        subsistema: plantel ? plantel.subsistema : '',
        cct: plantel ? plantel.cct : '',
        nombre: plantel ? plantel.nombre : '',
        entidad: 'Estado de México',
        municipio: '',
        domicilio: '',
        turnos: [],
        /* Carreras técnicas activas del plantel (DGETI y DGETAyCM). Son
           oferta educativa, no dato de periodo: se capturan una vez y el
           módulo de indicadores las recupera para medir su aprobación. */
        carreras: [],
        director: '',
        supervisor: ''
      },
      /* --- Información con historial por ciclo escolar ---
         Toda sección que evolucione año con año se indexa primero por
         ciclo. Así, en ciclos posteriores el plantel sólo captura el
         nuevo ciclo y conserva los anteriores como referencia. */
      matricula: {},          /* periodo → turno → { semestre: alumnos }     */
      personal: {},           /* periodo → turno → { docentes, adm., dir. }  */
      infraestructura: {},    /* periodo → tipo → { cantidad, condicion }    */
      indicadores: {},        /* periodo → { turnos, aprobacion }            */
      /* La eficiencia terminal sigue a una generación por seis semestres,
         así que no pertenece a un periodo: se guarda aparte. */
      eficiencia: { generaciones: [], proyectado: null, notaProyeccion: '' },
      indicadores: {},        /* ciclo → turno → datos crudos                */
      arbolProblemas: null,   /* { central, causas[], efectos[] }            */
      arbolObjetivos: null,   /* { central, medios[], fines[] }              */
      estrategias: null,      /* { proyecto, filas[] }                       */
      actualizado: null
    };
  }

  /* ---------------------------------------------------------------------
     Núcleo
     --------------------------------------------------------------------- */
  var sesion = null;   /* { usuario, plantel, desde }  */
  var datos = null;    /* estado del plantel en sesión */
  var modulos = [];
  var suscriptores = [];

  /* Periodo lectivo de trabajo. Es contexto de sesión, no dato del
     plantel: determina sobre qué periodo escriben y leen los módulos. */
  var periodoActivo = PERIODO_PREDETERMINADO;

  function buscarPlantel(usuario) {
    var u = String(usuario || '').trim().toLowerCase();
    for (var i = 0; i < PLANTELES.length; i++) {
      if (PLANTELES[i].usuario === u) return PLANTELES[i];
    }
    return null;
  }

  function buscarSupervisor(usuario) {
    var u = String(usuario || '').trim().toLowerCase();
    for (var i = 0; i < SUPERVISORES.length; i++) {
      if (SUPERVISORES[i].usuario === u) return SUPERVISORES[i];
    }
    return null;
  }

  function conRol(identidad, rol) {
    var copia = {};
    for (var k in identidad) if (Object.prototype.hasOwnProperty.call(identidad, k)) copia[k] = identidad[k];
    copia.rol = rol;
    return copia;
  }

  function buscarIdentidad(usuario) {
    var plantel = buscarPlantel(usuario);
    if (plantel) return conRol(plantel, 'plantel');
    var supervisor = buscarSupervisor(usuario);
    if (supervisor) return conRol(supervisor, 'supervisor');
    return null;
  }

  /* --- Almacenamiento (fase 1–6: localStorage) --- */
  function leerJSON(llave) {
    try { return JSON.parse(localStorage.getItem(llave)); }
    catch (e) { return null; }
  }
  function escribirJSON(llave, valor) {
    try { localStorage.setItem(llave, JSON.stringify(valor)); return true; }
    catch (e) { console.warn('Temístocles: no se pudo guardar', e); return false; }
  }

  function llaveDatos(usuario) { return PREFIJO_DATOS + usuario; }

  /* --- Sesión --- */
  function iniciarSesion(usuario, contrasena) {
    var identidad = buscarIdentidad(usuario);
    if (!identidad) return { ok: false, error: 'El usuario no corresponde a ningún plantel ni cuenta de supervisión.' };
    if (String(contrasena) !== PASS_DEMO) return { ok: false, error: 'Contraseña incorrecta.' };

    sesion = { usuario: identidad.usuario, plantel: identidad, desde: new Date().toISOString() };
    periodoActivo = PERIODO_PREDETERMINADO;
    guardarSesion();
    cargarDatos();
    return { ok: true, plantel: identidad };
  }

  function restaurarSesion() {
    var guardada = leerJSON(LLAVE_SESION);
    if (!guardada || !guardada.usuario) return false;
    var identidad = buscarIdentidad(guardada.usuario);
    if (!identidad) { localStorage.removeItem(LLAVE_SESION); return false; }
    sesion = { usuario: identidad.usuario, plantel: identidad, desde: guardada.desde };
    if (IDS_PERIODOS.indexOf(guardada.periodo) !== -1) periodoActivo = guardada.periodo;
    cargarDatos();
    return true;
  }

  function guardarSesion() {
    if (!sesion) return;
    escribirJSON(LLAVE_SESION, { usuario: sesion.usuario, desde: sesion.desde, periodo: periodoActivo });
  }

  /* --- Periodo lectivo de trabajo --- */
  function periodo() { return periodoActivo; }

  function fijarPeriodo(nuevo) {
    if (IDS_PERIODOS.indexOf(nuevo) === -1 || nuevo === periodoActivo) return false;
    periodoActivo = nuevo;
    guardarSesion();
    notificar('periodo', { periodo: periodoActivo });
    return true;
  }

  function infoPeriodo(id) {
    var buscado = id || periodoActivo;
    for (var i = 0; i < PERIODOS.length; i++) if (PERIODOS[i].id === buscado) return PERIODOS[i];
    return null;
  }

  /* Semestres que se cursan en un periodo: nones en el primero, pares en
     el segundo. Es la razón de ser del periodo lectivo como unidad. */
  function semestresDe(id) {
    var info = infoPeriodo(id);
    if (!info) return [];
    return info.parte === 1 ? [1, 3, 5] : [2, 4, 6];
  }

  /* Periodo inmediato superior: aquel al que debería inscribirse quien
     cursa el actual. Base del cálculo de promoción y abandono. */
  function periodoSiguiente(id) {
    var pos = IDS_PERIODOS.indexOf(id || periodoActivo);
    return (pos === -1 || pos === IDS_PERIODOS.length - 1) ? null : IDS_PERIODOS[pos + 1];
  }

  /* Periodo comparable del ciclo anterior: mismo semestre, un año antes.
     Es la comparación válida para el crecimiento de matrícula. */
  function periodoComparableAnterior(id) {
    var info = infoPeriodo(id);
    if (!info) return null;
    var pos = CICLOS.indexOf(info.ciclo);
    if (pos <= 0) return null;
    return CICLOS[pos - 1] + ' (' + info.parte + ')';
  }

  /* Devuelve el sub-objeto de una sección para un periodo dado, creándolo
     si hace falta. Es la única vía por la que los módulos deben leer y
     escribir información con historial. */
  function porPeriodo(seccion, periodoPedido) {
    if (!datos) return null;
    var c = periodoPedido || periodoActivo;
    if (!datos[seccion] || typeof datos[seccion] !== 'object') datos[seccion] = {};
    if (!datos[seccion][c] || typeof datos[seccion][c] !== 'object') datos[seccion][c] = {};
    return datos[seccion][c];
  }

  /* Periodos que ya tienen información capturada en una sección. Sirve
     para construir históricos y decidir si hay tendencia que graficar. */
  function periodosCapturados(seccion) {
    if (!datos || !datos[seccion]) return [];
    return IDS_PERIODOS.filter(function (c) {
      var reg = datos[seccion][c];
      return reg && Object.keys(reg).length > 0;
    });
  }

  /* Carreras técnicas activas, si el subsistema del plantel las imparte. */
  function carrerasActivas() {
    if (!datos || !sesion) return [];
    if (!tieneCarrerasTecnicas(sesion.plantel.subsistema)) return [];
    return datos.plantel.carreras || [];
  }

  /* Asignaturas evaluables del plantel: el tronco común más sus carreras. */
  function asignaturasDelPlantel() {
    return ASIGNATURAS_MCCB.concat(carrerasActivas());
  }

  function cerrarSesion() {
    localStorage.removeItem(LLAVE_SESION);
    sesion = null;
    datos = null;
  }

  /* --- Datos, aislados por plantel --- */
  function cargarDatos() {
    if (!sesion) { datos = null; return null; }
    var guardado = leerJSON(llaveDatos(sesion.usuario));
    datos = guardado && typeof guardado === 'object'
      ? fusionar(estadoInicial(sesion.plantel), guardado)
      : estadoInicial(sesion.plantel);

    /* La identidad institucional manda siempre desde el catálogo: si ahí
       cambia el subsistema o la CCT, ninguna copia guardada la contradice. */
    datos.plantel.nombre = sesion.plantel.nombre;
    datos.plantel.cct = sesion.plantel.cct;
    datos.plantel.subsistema = sesion.plantel.subsistema;

    return datos;
  }

  /* Fusión superficial que conserva llaves nuevas al evolucionar el esquema. */
  function fusionar(base, guardado) {
    var salida = {};
    var llave;
    for (llave in base) if (Object.prototype.hasOwnProperty.call(base, llave)) salida[llave] = base[llave];
    for (llave in guardado) if (Object.prototype.hasOwnProperty.call(guardado, llave)) {
      var v = guardado[llave];
      if (v && typeof v === 'object' && !Array.isArray(v) && base[llave] && typeof base[llave] === 'object' && !Array.isArray(base[llave])) {
        salida[llave] = fusionar(base[llave], v);
      } else if (v !== undefined && v !== null) {
        salida[llave] = v;
      }
    }
    return salida;
  }

  function guardar() {
    if (!sesion || !datos) return false;
    datos.actualizado = new Date().toISOString();
    var ok = escribirJSON(llaveDatos(sesion.usuario), datos);
    notificar('guardado', { ok: ok });
    return ok;
  }

  /* --- Suscripción a cambios (para módulos que dependen entre sí) --- */
  function suscribir(fn) { suscriptores.push(fn); }
  function notificar(evento, carga) {
    for (var i = 0; i < suscriptores.length; i++) {
      try { suscriptores[i](evento, carga); } catch (e) { console.error(e); }
    }
  }

  /* --- Registro de módulos: cada archivo js/<modulo>.js se registra aquí --- */
  function registrarModulo(def) {
    modulos.push(def);
    modulos.sort(function (a, b) { return (a.orden || 0) - (b.orden || 0); });
  }
  function listaModulos() { return modulos.slice(); }
  function moduloPorId(id) {
    for (var i = 0; i < modulos.length; i++) if (modulos[i].id === id) return modulos[i];
    return null;
  }

  /* ---------------------------------------------------------------------
     Utilidades compartidas
     --------------------------------------------------------------------- */
  function esc(texto) {
    return String(texto == null ? '' : texto)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var temporizadorAviso = null;
  function aviso(mensaje, tipo) {
    var caja = document.getElementById('aviso');
    if (!caja) return;
    caja.textContent = mensaje;
    caja.className = 'aviso visible' + (tipo === 'error' ? ' aviso--error' : '');
    caja.hidden = false;
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(function () {
      caja.classList.remove('visible');
      setTimeout(function () { caja.hidden = true; }, 220);
    }, 2600);
  }

  /* ---------------------------------------------------------------------
     API pública
     --------------------------------------------------------------------- */
  return {
    VERSION: VERSION,
    PLANTELES: PLANTELES,
    SUPERVISORES: SUPERVISORES,
    SUBSISTEMAS: SUBSISTEMAS,
    CICLOS: CICLOS,
    PERIODOS: PERIODOS,
    IDS_PERIODOS: IDS_PERIODOS,
    ASIGNATURAS_MCCB: ASIGNATURAS_MCCB,
    TURNOS: TURNOS,
    INFRAESTRUCTURA: INFRAESTRUCTURA,
    CONDICIONES: CONDICIONES,
    PASS_DEMO: PASS_DEMO,

    buscarPlantel: buscarPlantel,
    buscarSupervisor: buscarSupervisor,
    iniciarSesion: iniciarSesion,
    restaurarSesion: restaurarSesion,
    cerrarSesion: cerrarSesion,
    sesion: function () { return sesion; },
    datos: function () { return datos; },
    guardar: guardar,
    suscribir: suscribir,

    periodo: periodo,
    fijarPeriodo: fijarPeriodo,
    infoPeriodo: infoPeriodo,
    semestresDe: semestresDe,
    periodoSiguiente: periodoSiguiente,
    periodoComparableAnterior: periodoComparableAnterior,
    porPeriodo: porPeriodo,
    periodosCapturados: periodosCapturados,

    tieneCarrerasTecnicas: tieneCarrerasTecnicas,
    carrerasActivas: carrerasActivas,
    asignaturasDelPlantel: asignaturasDelPlantel,

    registrarModulo: registrarModulo,
    modulos: listaModulos,
    moduloPorId: moduloPorId,

    esc: esc,
    aviso: aviso
  };
})();
