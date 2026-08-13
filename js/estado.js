/* ==========================================================================
   TEMÍSTOCLES · estado.js
   Estado global compartido entre módulos, catálogos institucionales y
   persistencia. En las fases 1–6 la persistencia es localStorage; en la
   fase 7 este mismo módulo enruta hacia Google Sheets + Apps Script sin
   que los módulos de interfaz tengan que cambiar.
   ========================================================================== */

window.Temistocles = (function () {
  'use strict';

  var VERSION = '1.10.0-fase6c';
  var LLAVE_SESION = 'temistocles:sesion';
  /* v7: eficiencia perdió "proyectado"/"notaProyeccion" (valor escrito a
     mano) y sumó "seguimiento" (ajustes de generaciones en curso,
     auto-detectadas desde la matrícula). */
  var PREFIJO_DATOS = 'temistocles:v7:';

  /* ---------------------------------------------------------------------
     Catálogo de planteles supervisados
     --------------------------------------------------------------------- */
  var SUBSISTEMAS = ['DGETI', 'DGETAyCM', 'DGB'];

  /* Cada plantel declara a qué supervisión pertenece. Hoy sólo sirve para
     saber de quién es cada cuenta; la vista comparativa por supervisión
     sigue fuera de alcance de la v1. */
  var PLANTELES = [
    { usuario: 'cbtis29',             nombre: 'CBTis 29',              cct: '15DCT0161W',  subsistema: 'DGETI',      supervisor: 'eliseo.anaya' },
    { usuario: 'cbtis203',            nombre: 'CBTis 203',             cct: '15DCT0215J',  subsistema: 'DGETI',      supervisor: 'eliseo.anaya' },
    { usuario: 'cbtis133',            nombre: 'CBTis 133',             cct: '15DCT0001I',  subsistema: 'DGETI',      supervisor: 'eliseo.anaya' },
    { usuario: 'cbtis180',            nombre: 'CBTis 180',             cct: '15DCT0213L',  subsistema: 'DGETI',      supervisor: 'eliseo.anaya' },
    { usuario: 'cetis36',             nombre: 'CETis 36',              cct: '15DCT0004F',  subsistema: 'DGETI',      supervisor: 'eliseo.anaya' },
    { usuario: 'cetis95',             nombre: 'CETis 95',              cct: '15DCT0010Q',  subsistema: 'DGETI',      supervisor: 'eliseo.anaya' },
    { usuario: 'cbtis289',            nombre: 'CBTis 289',             cct: '15DCT0017J',  subsistema: 'DGETI',      supervisor: 'eliseo.anaya' },
    { usuario: 'cbta128',             nombre: 'CBTA 128',              cct: '15DTA0097N',  subsistema: 'DGETAyCM',   supervisor: 'eliseo.anaya' },
    { usuario: 'ceb-ecatepec',        nombre: 'CEB Ecatepec',          cct: '15DBP00007R', subsistema: 'DGB',        supervisor: 'eliseo.anaya' },
    { usuario: 'ceb-tecamac',         nombre: 'CEB Tecámac',           cct: '15DBP00012C', subsistema: 'DGB',        supervisor: 'eliseo.anaya' },
    { usuario: 'ceb-nicolas-romero',  nombre: 'CEB Nicolás Romero',    cct: '15DBP00011D', subsistema: 'DGB',        supervisor: 'eliseo.anaya' },

    /* Supervisión de Alberto Morales Hernández. */
    { usuario: 'cetis23',             nombre: 'CETis 23',              cct: '15DCT0002H',  subsistema: 'DGETI',      supervisor: 'alberto.morales' },
    { usuario: 'cetis141',            nombre: 'CETis 141',             cct: '15DCT0217H',  subsistema: 'DGETI',      supervisor: 'alberto.morales' },
    { usuario: 'cetis97',             nombre: 'CETis 97',              cct: '15DCT0012O',  subsistema: 'DGETI',      supervisor: 'alberto.morales' },
    { usuario: 'cetis94',             nombre: 'CETis 94',              cct: '15DCT0009A',  subsistema: 'DGETI',      supervisor: 'alberto.morales' },
    { usuario: 'cetis165',            nombre: 'CETis 165',             cct: '15DCT0165S',  subsistema: 'DGETI',      supervisor: 'alberto.morales' },
    { usuario: 'cetis118',            nombre: 'CETis 118',             cct: '15DCT0013N',  subsistema: 'DGETI',      supervisor: 'alberto.morales' },
    { usuario: 'cbtis295',            nombre: 'CBTis 295',             cct: '15DCT0374A',  subsistema: 'DGETI',      supervisor: 'alberto.morales' },
    { usuario: 'cbta180',             nombre: 'CBTA 180',              cct: '15DTA0180B',  subsistema: 'DGETAyCM',   supervisor: 'alberto.morales' },
    { usuario: 'cbta300',             nombre: 'CBTA 300',              cct: '15DTA0300I',  subsistema: 'DGETAyCM',   supervisor: 'alberto.morales' },
    { usuario: 'bted-texcoco',        nombre: 'BTED Texcoco',          cct: '15DTE0002R',  subsistema: 'DGB',        supervisor: 'alberto.morales' }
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
    { usuario: 'eliseo.anaya',    nombre: 'Eliseo Anaya Dorantes',    cargo: 'Supervisor SEMS en el Estado de México', cargoCorto: 'Supervisor SEMS', subsistema: 'Supervisión SEMS', cct: '' },
    { usuario: 'alberto.morales', nombre: 'Alberto Morales Hernández', cargo: 'Supervisor SEMS en el Estado de México', cargoCorto: 'Supervisor SEMS', subsistema: 'Supervisión SEMS', cct: '' }
  ];

  /* Ciclos escolares soportados. La estructura admite ciclos futuros:
     basta agregarlos aquí y el resto del sistema los reconoce. */
  /* Hasta 2030-2031: el seguimiento de generaciones en curso necesita ver
     seis semestres —tres ciclos— más allá del ingreso de cada una, y la
     generación "2028-2031" (la última del nombramiento actual del
     supervisor) concluye ahí. */
  var CICLOS = ['2025-2026', '2026-2027', '2027-2028', '2028-2029', '2029-2030', '2030-2031'];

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

  /* Catálogo cerrado de infraestructura escolar (módulo de fase 2).
     "Edificios" va primero a propósito: es el continente de todo lo demás.
     Se excluyen las oficinas para centrar el inventario en los espacios
     que usan los estudiantes prioritariamente. */
  var INFRAESTRUCTURA = [
    'Edificios',
    'Aulas',
    'Laboratorios de cómputo',
    'Laboratorios de ciencias naturales',
    'Talleres',
    'Salas audiovisuales',
    'Sanitarios para estudiantes',
    'Sanitarios para personal',
    'Espacios deportivos',
    'Espacios para venta de alimentos',
    'Auditorios',
    'Bibliotecas'
  ];

  var CONDICIONES = ['Óptima', 'Aceptable', 'Requiere mantenimiento', 'Fuera de servicio'];
  var CONDICIONES_EQUIPAMIENTO = ['Óptima', 'Aceptable', 'Requiere mejora', 'Fuera de servicio'];

  /* Cada espacio se evalúa en dos dimensiones independientes: el estado
     físico de la construcción y el estado de su equipamiento (mobiliario,
     aparatos), porque un espacio puede estar bien conservado y mal
     equipado, o viceversa. Cada una tiene su propia escala: "requiere
     mantenimiento" describe una construcción; "requiere mejora" describe
     mejor un mobiliario o aparato. */
  var DIMENSIONES_INFRAESTRUCTURA = [
    { llave: 'estadoFisico', rotulo: 'Estado físico', opciones: CONDICIONES },
    { llave: 'equipamiento', rotulo: 'Equipamiento', opciones: CONDICIONES_EQUIPAMIENTO }
  ];

  /* Equipo de cómputo con acceso a internet (módulo de fase 2). */
  var CATEGORIAS_EQUIPO = [
    { llave: 'estudiantes', rotulo: 'Equipos para estudiantes' },
    { llave: 'docentes',    rotulo: 'Equipos para docentes' }
  ];

  var FUNCIONALIDAD_EQUIPO = ['Sin fallas', 'Fallas menores', 'Fallas frecuentes', 'Fuera de servicio'];
  var CONECTIVIDAD_EQUIPO = ['Óptima', 'Aceptable', 'Requiere mantenimiento', 'Sin conexión'];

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
      /* --- Información con historial por periodo lectivo ---
         Toda sección que evolucione periodo a periodo se indexa primero
         por él. Así, en periodos posteriores el plantel sólo captura el
         nuevo periodo y conserva los anteriores como referencia. Al
         capturar un periodo (2), porPeriodo() lo hereda del (1) del mismo
         ciclo la primera vez que se toca (ver heredarSiAplica). */
      matricula: {},          /* periodo → turno → { semestre: alumnos }        */
      /* No toda la matrícula de un turno cursa la misma carrera técnica:
         este desglose es el denominador correcto de la aprobación por
         carrera, en vez de la matrícula total del turno. No aplica en
         1.º semestre (las carreras inician en 2.º). */
      matriculaCarreras: {},  /* periodo → turno → carrera → { semestre: alumnos } */
      personal: {},           /* periodo → turno → { docentes, administrativos } */
      infraestructura: {},    /* periodo → tipo → { cantidad, estadoFisico, equipamiento } */
      equipoComputo: {},      /* periodo → categoría → { cantidad, funcionalidad, conectividad } */
      indicadores: {},        /* periodo → { turnos, aprobacion }               */
      /* La eficiencia terminal sigue a una generación por seis semestres,
         así que no pertenece a un periodo: se guarda aparte.
           generaciones: concluidas, capturadas a mano —historial oficial,
             incluida la anterior al uso de esta herramienta—.
           seguimiento: ajustes opcionales de las generaciones EN CURSO,
             llave = periodo de ingreso a 1.º. Todo lo demás de una
             generación en curso se deriva de la matrícula ya capturada;
             no se declara ni se guarda por separado. */
      eficiencia: { generaciones: [], seguimiento: {} },
      /* El árbol no se indexa por periodo: es un ejercicio de diagnóstico
         que el plantel trabaja y refina en el tiempo, no una cifra que se
         reporte cada semestre. Su simetría —tantos efectos como causas, y
         tantos sub-efectos en el Efecto N como sub-causas tenga la Causa
         N— la garantiza el módulo por construcción, y de ella dependen el
         árbol de objetivos y la matriz de estrategias.
           causas[i]  = { texto, subs: [texto] }
           efectos[i] = { texto, subs: [texto] }   (misma longitud) */
      arbolProblemas: { central: '', causas: [], efectos: [] },
      /* Espejo en positivo del árbol de problemas, con su misma estructura
         de ramas: causas → medios, efectos → fines. No se genera solo: el
         plantel lo pide explícitamente, para no sobrescribir redacciones
         ya trabajadas.
           medios[i] = { texto, subs: [texto] }
           fines[i]  = { texto, subs: [texto] }   (misma longitud) */
      arbolObjetivos: { central: '', medios: [], fines: [] },
      /* Matriz de estrategias. `filas` se indexa por la CLAVE de la rama
         —"2.1" para el sub-medio 1 de la rama 2, "2" para una rama sin
         sub-niveles—, no por posición: así, cuando el árbol de objetivos
         cambia, lo heredado se actualiza solo y lo capturado sobrevive.
         Ésa es la diferencia con la fase 5, donde regenerar sí sustituye
         los textos: aquí las columnas de captura son trabajo propio que
         no se puede reconstruir.
           filas[clave] = { lineaAccion, indicador, indicadorLibre, unidad,
                            lineaBase, lineaBasePeriodo, meta, responsable,
                            evidencia, fechaInicio, fechaVerificacion,
                            cumplimiento, valorAlcanzado,
                            fechaVerificacionReal, observaciones } */
      estrategias: { proyecto: '', filas: {} },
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

  /* --- Sesión ---
     Entrar es asíncrono porque puede implicar una consulta a Google. La
     respuesta llega por `listo(resultado)` en lugar de por retorno, y ésa
     es la única diferencia visible para quien la llama.

     Sin conexión configurada (`config.js` con `api` vacía) todo se resuelve
     igual que en las fases 1–6, contra el catálogo y la contraseña de
     demostración: así la herramienta se puede seguir mostrando y enseñando
     sin servidor. */
  function iniciarSesion(usuario, contrasena, listo) {
    listo = listo || function () {};
    var identidad = buscarIdentidad(usuario);
    if (!identidad) {
      listo({ ok: false, error: 'El usuario no corresponde a ningún plantel ni cuenta de supervisión.' });
      return;
    }

    if (!nubeActiva()) {
      if (String(contrasena) !== PASS_DEMO) { listo({ ok: false, error: 'Contraseña incorrecta.' }); return; }
      abrirSesion(identidad, '');
      cargarDatos();
      listo({ ok: true, plantel: identidad, local: true });
      return;
    }

    window.TemisNube.entrar(identidad.usuario, contrasena, function (r) {
      if (!r.ok) { listo({ ok: false, error: r.error || 'No se pudo entrar.', red: !!r.red }); return; }
      abrirSesion(identidad, r.token);
      /* Se muestra de inmediato la copia local para que nadie espere a la
         red, y enseguida se pide la versión de Google. */
      cargarDatos();
      listo({ ok: true, plantel: identidad });
      sincronizarDesdeNube();
    });
  }

  function abrirSesion(identidad, token) {
    sesion = { usuario: identidad.usuario, plantel: identidad, token: token || '', desde: new Date().toISOString() };
    periodoActivo = PERIODO_PREDETERMINADO;
    guardarSesion();
  }

  function restaurarSesion() {
    var guardada = leerJSON(LLAVE_SESION);
    if (!guardada || !guardada.usuario) return false;
    var identidad = buscarIdentidad(guardada.usuario);
    if (!identidad) { localStorage.removeItem(LLAVE_SESION); return false; }
    /* Sin token no hay sesión válida contra Google: se obliga a entrar de
       nuevo en vez de dejar a alguien capturando sobre una copia que nunca
       se va a poder enviar. */
    if (nubeActiva() && !guardada.token) { localStorage.removeItem(LLAVE_SESION); return false; }

    sesion = { usuario: identidad.usuario, plantel: identidad, token: guardada.token || '', desde: guardada.desde };
    if (IDS_PERIODOS.indexOf(guardada.periodo) !== -1) periodoActivo = guardada.periodo;
    cargarDatos();
    if (nubeActiva()) sincronizarDesdeNube();
    return true;
  }

  function guardarSesion() {
    if (!sesion) return;
    escribirJSON(LLAVE_SESION, {
      usuario: sesion.usuario, desde: sesion.desde,
      periodo: periodoActivo, token: sesion.token || ''
    });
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

  /* Periodo (1) del mismo ciclo: la matrícula de inicio. El abandono
     escolar se calcula contra esta referencia estable, nunca contra la
     matrícula del periodo que se esté viendo — dividir entre una
     matrícula que ya perdió a quienes se busca contar infla el resultado. */
  function periodoInicioCiclo(id) {
    var info = infoPeriodo(id);
    return info ? info.ciclo + ' (1)' : (id || periodoActivo);
  }

  /* Secciones cuya captura conviene heredar del periodo (1) al (2) del
     mismo ciclo: son inventarios/plantillas que cambian poco de un
     semestre al otro (matrícula, matrícula por carrera, personal,
     infraestructura, equipo de cómputo), a diferencia de los indicadores,
     que son el resultado del semestre y no deben arrastrarse. */
  var SECCIONES_CON_HERENCIA = ['matricula', 'matriculaCarreras', 'personal', 'infraestructura', 'equipoComputo'];

  /* "matricula" y "matriculaCarreras" tienen los semestres como último
     nivel —{ semestre: valor }— y por tanto deben desplazarse un semestre
     al heredar, no copiarse tal cual: los semestres de un periodo (2)
     —2.º, 4.º, 6.º— no son los de su hermano (1) —1.º, 3.º, 5.º—, así que
     copiar la cifra la dejaría invisible, en una columna que ya no existe.
     Desplazarla sí tiene sentido: quienes estaban en 1.º son, en
     principio, quienes ahora cursan 2.º, y esa cifra es el punto de
     partida a ajustar según quién se promovió.

     Desplaza un semestre las llaves de un objeto { semestre: valor }. */
  function desplazarSemestres(porSemestre) {
    var destino = {};
    for (var semNon in porSemestre) {
      if (!Object.prototype.hasOwnProperty.call(porSemestre, semNon)) continue;
      destino[Number(semNon) + 1] = porSemestre[semNon];
    }
    return destino;
  }

  /* Recorre un objeto anidado hasta el penúltimo nivel y desplaza el
     último (los semestres), sin importar cuántos niveles de agrupación
     tenga por encima (turno; o turno → carrera). */
  function desplazarSemestresAnidado(nodo, profundidad) {
    if (profundidad === 0) return desplazarSemestres(nodo);
    var destino = {};
    for (var llave in nodo) {
      if (!Object.prototype.hasOwnProperty.call(nodo, llave)) continue;
      destino[llave] = desplazarSemestresAnidado(nodo[llave], profundidad - 1);
    }
    return destino;
  }

  /* Punto de partida de un periodo (2) recién tocado: una copia de su
     hermano (1) del mismo ciclo, si éste ya tiene información. Sólo se
     ejecuta la primera vez que se crea el sub-objeto de ese periodo — a
     partir de ahí cada periodo se edita de forma independiente. */
  function heredarSiAplica(seccion, periodoId) {
    if (SECCIONES_CON_HERENCIA.indexOf(seccion) === -1) return {};
    var info = infoPeriodo(periodoId);
    if (!info || info.parte !== 2) return {};
    var hermano = info.ciclo + ' (1)';
    var origen = datos[seccion] && datos[seccion][hermano];
    if (!origen || !Object.keys(origen).length) return {};

    if (seccion === 'matricula') return desplazarSemestresAnidado(origen, 1);      /* turno → semestre        */
    if (seccion === 'matriculaCarreras') return desplazarSemestresAnidado(origen, 2); /* turno → carrera → semestre */

    return JSON.parse(JSON.stringify(origen));
  }

  /* Devuelve el sub-objeto de una sección para un periodo dado, creándolo
     —y heredándolo si aplica— si hace falta. Es la única vía por la que
     los módulos deben leer y escribir información con historial. */
  function porPeriodo(seccion, periodoPedido) {
    if (!datos) return null;
    var c = periodoPedido || periodoActivo;
    if (!datos[seccion] || typeof datos[seccion] !== 'object') datos[seccion] = {};
    if (!datos[seccion][c] || typeof datos[seccion][c] !== 'object') datos[seccion][c] = heredarSiAplica(seccion, c);
    return datos[seccion][c];
  }

  /* Para mostrar un aviso de contexto en el módulo: si el periodo activo
     es un (2) y su hermano (1) tiene información capturada, quien mira la
     pantalla debe saber que lo que ve partió de ahí. */
  function periodoHeredable(periodoId) {
    var info = infoPeriodo(periodoId);
    if (!info || info.parte !== 2) return null;
    var hermano = info.ciclo + ' (1)';
    var hayOrigen = SECCIONES_CON_HERENCIA.some(function (seccion) {
      var origen = datos && datos[seccion] && datos[seccion][hermano];
      return origen && Object.keys(origen).length > 0;
    });
    return hayOrigen ? hermano : null;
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
    /* Si queda algo sin enviar se intenta ahora: cerrar sesión no debe ser
       la forma de perder la última captura. La copia local se conserva. */
    clearTimeout(relojEnvio);
    if (nubeActiva() && sesion && datos && hayPendiente()) enviarAhora();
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

    forzarIdentidad();
    return datos;
  }

  /* La identidad institucional manda siempre desde el catálogo: si ahí
     cambia el subsistema o la CCT, ninguna copia guardada —ni local ni
     traída de Google— la contradice. */
  function forzarIdentidad() {
    if (!sesion || !datos) return;
    datos.plantel.nombre = sesion.plantel.nombre;
    datos.plantel.cct = sesion.plantel.cct;
    datos.plantel.subsistema = sesion.plantel.subsistema;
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

  /* ---------------------------------------------------------------------
     Sincronización con Google (fase 7)

     El navegador es la copia de trabajo y Google es el respaldo. Se
     escribe SIEMPRE primero en el navegador —capturar nunca depende de la
     red— y después se envía. Si el envío falla, el trabajo no se pierde:
     queda marcado como pendiente y se reintenta al volver la conexión, al
     siguiente cambio o al volver a entrar.

     Consecuencia deliberada de esa marca: mientras haya algo pendiente NO
     se trae la copia de Google, porque sobrescribiría trabajo más reciente
     que aún no se ha podido enviar.
     --------------------------------------------------------------------- */
  /* Un envío real a Apps Script tarda 4–5 s. Con una espera menor se
     encimarían envíos sin necesidad; con 3 s la captura sigue sintiéndose
     inmediata y se manda la mitad de veces. */
  var ESPERA_ENVIO_MS = 3000;
  /* Reintento tras un fallo, con espera creciente: si el servidor está caído
     no tiene sentido insistir cada quince segundos indefinidamente. */
  var REINTENTOS_MS = [15000, 30000, 60000];
  var intentosFallidos = 0;
  var relojEnvio = null;
  var enviando = false;
  /* Hubo cambios mientras un envío estaba en vuelo. Sin esto se quedaban sin
     mandar hasta el cambio siguiente —y con envíos de varios segundos y
     alguien escribiendo, eso pasa todo el tiempo. */
  var sucio = false;

  function nubeActiva() { return !!(window.TemisNube && window.TemisNube.activa()); }
  function llavePendiente(usuario) { return PREFIJO_DATOS + usuario + ':pendiente'; }
  function hayPendiente() { return !!(sesion && localStorage.getItem(llavePendiente(sesion.usuario))); }

  function marcarPendiente(usuario, si) {
    if (!usuario) return;
    try {
      if (si) localStorage.setItem(llavePendiente(usuario), '1');
      else localStorage.removeItem(llavePendiente(usuario));
    } catch (e) { /* almacenamiento lleno: el aviso de sincronía ya lo dirá */ }
  }

  function avisarSincronia(estado, mensaje) {
    notificar('sincronia', { estado: estado, mensaje: mensaje });
  }

  function programarEnvio() {
    if (!nubeActiva() || !sesion) return;
    marcarPendiente(sesion.usuario, true);
    sucio = true;
    avisarSincronia('pendiente', 'Cambios sin enviar');
    clearTimeout(relojEnvio);
    relojEnvio = setTimeout(enviarAhora, ESPERA_ENVIO_MS);
  }

  /* Se toma copia de la sesión y de los datos al arrancar el envío: puede
     terminar después de cerrar sesión, y entonces `sesion` ya es nula. Sin
     esto, la marca de pendiente nunca se limpiaría al salir. */
  function enviarAhora() {
    if (!nubeActiva() || !sesion || !datos || enviando) return;
    var s = sesion, d = datos;
    enviando = true;
    /* Lo que se manda a partir de aquí ya es el estado actual: cualquier
       cambio posterior vuelve a marcarlo. */
    sucio = false;
    avisarSincronia('enviando', 'Enviando a Google…');

    window.TemisNube.enviar(s, d, function (r) {
      enviando = false;
      if (r.ok) {
        /* Llegaron cambios mientras esto viajaba: van en un segundo envío,
           y la marca de pendiente sigue puesta hasta que ése confirme. */
        intentosFallidos = 0;
        if (sucio && sesion && sesion.usuario === s.usuario) { enviarAhora(); return; }
        marcarPendiente(s.usuario, false);
        avisarSincronia('listo', 'Guardado en Google');
        return;
      }
      if (r.autenticacion) {
        avisarSincronia('sesion', 'La sesión caducó: vuelve a entrar');
        return;
      }
      /* El trabajo sigue completo en este navegador; lo único que falló fue
         el envío. Se distingue el corte de red del error del servidor: decir
         «sin conexión» cuando la red está intacta manda a buscar el problema
         al lugar equivocado. */
      reintentar(r.red
        ? 'Sin conexión — guardado en este equipo'
        : 'No se pudo guardar en Google — se reintenta solo');
    });
  }

  function reintentar(mensaje) {
    var espera = REINTENTOS_MS[Math.min(intentosFallidos, REINTENTOS_MS.length - 1)];
    intentosFallidos++;
    avisarSincronia('sinred', mensaje);
    clearTimeout(relojEnvio);
    relojEnvio = setTimeout(enviarAhora, espera);
  }

  /* Trae la copia de Google al entrar. Si hay trabajo local sin enviar,
     manda ése en lugar de traer: lo de aquí es más nuevo. */
  function sincronizarDesdeNube() {
    if (!nubeActiva() || !sesion) return;
    if (hayPendiente()) { enviarAhora(); return; }

    avisarSincronia('enviando', 'Consultando a Google…');
    window.TemisNube.traer(sesion, function (r) {
      if (!r.ok) {
        if (r.autenticacion) { avisarSincronia('sesion', 'La sesión caducó: vuelve a entrar'); return; }
        /* No se pudo traer la copia de Google. Se sigue trabajando con la de
           aquí y se reintenta, salvo que ya haya captura sin enviar: en ese
           caso manda el envío, que es lo que protege el trabajo nuevo. */
        avisarSincronia('sinred', r.red
          ? 'Sin conexión — trabajando con la copia de este equipo'
          : 'No se pudo consultar a Google — se reintenta solo');
        clearTimeout(relojEnvio);
        relojEnvio = setTimeout(sincronizarDesdeNube, 20000);
        return;
      }
      if (r.datos && typeof r.datos === 'object') {
        datos = fusionar(estadoInicial(sesion.plantel), r.datos);
        datos.version = VERSION;
        forzarIdentidad();
        escribirJSON(llaveDatos(sesion.usuario), datos);
      }
      avisarSincronia('listo', 'Guardado en Google');
      notificar('datos', { origen: 'nube' });
    });
  }

  /* Reintento al recuperar la conexión: es el caso más común en plantel. */
  window.addEventListener('online', function () {
    if (nubeActiva() && sesion && hayPendiente()) enviarAhora();
  });

  function guardar() {
    if (!sesion || !datos) return false;
    datos.actualizado = new Date().toISOString();
    var ok = escribirJSON(llaveDatos(sesion.usuario), datos);
    notificar('guardado', { ok: ok });
    programarEnvio();
    return ok;
  }

  /* Sustituye por completo la información del plantel en sesión. Lo usa
     la restauración desde un archivo de respaldo (fase 6). Pasa por
     `fusionar` contra el estado inicial para que un respaldo de una
     versión anterior recupere las llaves que aún no existían cuando se
     exportó, en vez de dejar el módulo sin ellas. La identidad del
     plantel se conserva de la sesión: quien restaura sigue siendo quien
     inició sesión, aunque el archivo diga otra cosa. */
  function reemplazarDatos(nuevos) {
    if (!sesion || !nuevos || typeof nuevos !== 'object') return false;
    datos = fusionar(estadoInicial(sesion.plantel), nuevos);
    datos.version = VERSION;
    datos.plantel.nombre = sesion.plantel.nombre;
    datos.plantel.cct = sesion.plantel.cct;
    datos.plantel.subsistema = sesion.plantel.subsistema;
    return guardar();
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
    CONDICIONES_EQUIPAMIENTO: CONDICIONES_EQUIPAMIENTO,
    DIMENSIONES_INFRAESTRUCTURA: DIMENSIONES_INFRAESTRUCTURA,
    CATEGORIAS_EQUIPO: CATEGORIAS_EQUIPO,
    FUNCIONALIDAD_EQUIPO: FUNCIONALIDAD_EQUIPO,
    CONECTIVIDAD_EQUIPO: CONECTIVIDAD_EQUIPO,
    PASS_DEMO: PASS_DEMO,

    buscarPlantel: buscarPlantel,
    buscarSupervisor: buscarSupervisor,
    iniciarSesion: iniciarSesion,
    restaurarSesion: restaurarSesion,
    cerrarSesion: cerrarSesion,
    sesion: function () { return sesion; },
    datos: function () { return datos; },
    reemplazarDatos: reemplazarDatos,
    guardar: guardar,
    nubeActiva: nubeActiva,
    hayPendiente: hayPendiente,
    sincronizar: sincronizarDesdeNube,
    suscribir: suscribir,

    periodo: periodo,
    fijarPeriodo: fijarPeriodo,
    infoPeriodo: infoPeriodo,
    semestresDe: semestresDe,
    periodoSiguiente: periodoSiguiente,
    periodoComparableAnterior: periodoComparableAnterior,
    periodoInicioCiclo: periodoInicioCiclo,
    porPeriodo: porPeriodo,
    periodosCapturados: periodosCapturados,
    periodoHeredable: periodoHeredable,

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
