/* ==========================================================================
   TEMÍSTOCLES · indicadores.js
   Módulo "Indicadores de desempeño" (fase 3).

   El plantel captura cifras absolutas; el sistema deriva los porcentajes.
   Definiciones aplicadas:

   · Aprobación        alumnos que acreditan el 100% de las asignaturas
                       cursadas en el periodo, sobre los inscritos.
                       Además se mide la aprobación de cada asignatura.
   · Promoción         alumnos que reúnen los requisitos para inscribirse
                       al semestre inmediato superior, sobre los inscritos.
   · Eficiencia term.  egresados de una generación en el tiempo
                       reglamentario, sobre su nuevo ingreso a 1.º.
   · Abandono          alumnos que no se matriculan en el periodo inmediato
                       superior sin ser egresados ni portados. Es el
                       abandono AL SISTEMA EDUCATIVO.
   · Portabilidad      alumnos que salen del plantel con trámite oficial
                       de portabilidad/equivalencia. Es abandono DE LA
                       ESCUELA, no del sistema educativo: contextualiza al
                       anterior sin confundirse con él.
   · Crecimiento       variación de la matrícula total contra el periodo
                       comparable del ciclo anterior. Puede ser negativo.
   ========================================================================== */

(function () {
  'use strict';

  var T = window.Temistocles;
  var indicador = null;
  var programarGuardado = null;
  var vistaGrafica = 'institucional';   /* 'institucional' | 'turno' */

  /* Series que se pueden graficar en "Evolución histórica". Las de tipo
     'porcentaje' comparten escala 0–100; 'conteo' (la matrícula) usa su
     propia escala, porque no es un porcentaje. */
  var SERIES_DISPONIBLES = [
    { clave: 'aprobacion',   rotulo: 'Aprobación',              tipo: 'porcentaje' },
    { clave: 'promocion',    rotulo: 'Promoción',               tipo: 'porcentaje' },
    { clave: 'abandono',     rotulo: 'Abandono escolar',        tipo: 'porcentaje' },
    { clave: 'portabilidad', rotulo: 'Abandono por portabilidad', tipo: 'porcentaje' },
    { clave: 'matricula',    rotulo: 'Matrícula',               tipo: 'conteo' }
  ];
  var seriesSeleccionadas = ['aprobacion', 'promocion', 'abandono'];

  /* Cifras que el plantel captura por turno y semestre. */
  var CAMPOS_TURNO = [
    { llave: 'acreditaronTodas', rotulo: 'Acreditaron todo', ayuda: 'Alumnos que aprobaron el 100% de sus asignaturas' },
    { llave: 'promovidos',       rotulo: 'Promovidos',       ayuda: 'Alumnos en condición de inscribirse al semestre inmediato superior' },
    { llave: 'abandonos',       rotulo: 'Abandonos',       ayuda: 'No se matricularon en el periodo siguiente, sin ser egresados ni portados. Abandono al sistema educativo.' },
    { llave: 'portabilidades',  rotulo: 'Portabilidades',  ayuda: 'Bajas con trámite oficial de portabilidad o equivalencia: continúan sus estudios en otro plantel' }
  ];

  function guardar() {
    T.guardar();
    if (indicador) indicador.guardado();
  }
  function alEditar() {
    if (indicador) indicador.guardando();
    if (!programarGuardado) programarGuardado = window.TemisUI.debounce(guardar, 550);
    programarGuardado();
  }
  function alEditarAhora() {
    if (indicador) indicador.guardando();
    guardar();
  }

  /* ---------------------------------------------------------------------
     Acceso a los datos del periodo
     --------------------------------------------------------------------- */
  function bloquePeriodo(periodo) {
    var b = T.porPeriodo('indicadores', periodo);
    if (!b.turnos) b.turnos = {};
    if (!b.aprobacion) b.aprobacion = {};
    return b;
  }

  function registroTurno(bloque, turno, semestre) {
    if (!bloque.turnos[turno]) bloque.turnos[turno] = {};
    if (!bloque.turnos[turno][semestre]) bloque.turnos[turno][semestre] = {};
    return bloque.turnos[turno][semestre];
  }

  function registroAsignatura(bloque, semestre, asignatura) {
    if (!bloque.aprobacion[semestre]) bloque.aprobacion[semestre] = {};
    if (!bloque.aprobacion[semestre][asignatura]) bloque.aprobacion[semestre][asignatura] = {};
    return bloque.aprobacion[semestre][asignatura];
  }

  function matriculaDe(periodo, turno, semestre) {
    var m = T.porPeriodo('matricula', periodo);
    return (m[turno] && Number(m[turno][semestre])) || 0;
  }

  function turnosActivos() {
    var p = T.datos().plantel;
    return T.TURNOS.filter(function (t) { return p.turnos.indexOf(t) !== -1; });
  }

  /* ---------------------------------------------------------------------
     Cálculo de indicadores
     --------------------------------------------------------------------- */
  function pct(parte, total) {
    if (!total) return null;
    return (parte / total) * 100;
  }

  /* Totales de un periodo, para un turno o para todo el plantel. */
  function totales(periodo, turno) {
    var bloque = bloquePeriodo(periodo);
    var turnos = turno ? [turno] : turnosActivos();
    var semestres = T.semestresDe(periodo);
    var acum = { matricula: 0, acreditaronTodas: 0, promovidos: 0, abandonos: 0, portabilidades: 0 };

    for (var i = 0; i < turnos.length; i++) {
      for (var j = 0; j < semestres.length; j++) {
        var reg = (bloque.turnos[turnos[i]] && bloque.turnos[turnos[i]][semestres[j]]) || {};
        acum.matricula += matriculaDe(periodo, turnos[i], semestres[j]);
        acum.acreditaronTodas += Number(reg.acreditaronTodas) || 0;
        acum.promovidos += Number(reg.promovidos) || 0;
        acum.abandonos += Number(reg.abandonos) || 0;
        acum.portabilidades += Number(reg.portabilidades) || 0;
      }
    }
    return acum;
  }

  function indicadoresDe(periodo, turno) {
    var t = totales(periodo, turno);
    return {
      matricula: t.matricula,
      aprobacion: pct(t.acreditaronTodas, t.matricula),
      promocion: pct(t.promovidos, t.matricula),
      abandono: pct(t.abandonos, t.matricula),
      /* Abandono DE LA ESCUELA (no del sistema educativo): contextualiza
         al abandono oficial distinguiendo cuánta salida del plantel se
         explica por portabilidad, sin que el alumno deje de estudiar. */
      portabilidad: pct(t.portabilidades, t.matricula),
      crecimiento: crecimientoDe(periodo, turno)
    };
  }

  /* Crecimiento contra el periodo comparable del ciclo anterior: mismo
     semestre, un año antes. No requiere captura adicional. */
  function crecimientoDe(periodo, turno) {
    var anterior = T.periodoComparableAnterior(periodo);
    if (!anterior) return null;
    var previa = totales(anterior, turno).matricula;
    if (!previa) return null;
    var actual = totales(periodo, turno).matricula;
    return ((actual - previa) / previa) * 100;
  }

  /* Eficiencia terminal: por generación. El valor proyectado temporal es
     exclusivo de los planteles de nueva creación (CBTis 289 y los CEB):
     son los únicos que aún no tienen ninguna generación que haya
     recorrido los seis semestres. Un plantel consolidado sin generación
     capturada simplemente no tiene dato — no se le ofrece "proyectar". */
  function eficienciaTerminal() {
    var e = T.datos().eficiencia || {};
    var gens = e.generaciones || [];
    var conDatos = gens.filter(function (g) { return Number(g.ingreso) > 0; });

    if (conDatos.length) {
      var ultima = conDatos[conDatos.length - 1];
      return { valor: pct(Number(ultima.egresados) || 0, Number(ultima.ingreso)), proyectado: false, generacion: ultima.etiqueta };
    }

    if (T.sesion().plantel.nuevaCreacion) {
      return { valor: (e.proyectado === null || e.proyectado === undefined || e.proyectado === '') ? null : Number(e.proyectado), proyectado: true };
    }

    return { valor: null, proyectado: false, sinDatos: true };
  }

  function fmt(valor, decimales) {
    if (valor === null || valor === undefined || isNaN(valor)) return '—';
    return valor.toFixed(decimales === undefined ? 1 : decimales) + '%';
  }

  /* Valor de una serie graficable en un periodo/turno. La matrícula es un
     conteo (viene de totales(), no de indicadoresDe()); el resto son los
     porcentajes ya calculados. */
  function valorSerie(clave, periodo, turno) {
    if (clave === 'matricula') return totales(periodo, turno).matricula || 0;
    return indicadoresDe(periodo, turno)[clave];
  }

  /* ---------------------------------------------------------------------
     Plantilla
     --------------------------------------------------------------------- */
  function plantilla() {
    var turnos = turnosActivos();
    if (!turnos.length) {
      return (
        '<div class="modulo"><section class="tarjeta">' +
          '<p class="nota-suave">Antes de capturar indicadores, selecciona los turnos del plantel y su matrícula en <strong>Datos generales del plantel</strong>. La matrícula es el denominador de todos los indicadores.</p>' +
        '</section></div>'
      );
    }

    return (
      '<div class="modulo">' +
        tarjetaResumen() +
        tarjetaCaptura(turnos) +
        tarjetaAprobacion() +
        tarjetaEficiencia() +
        tarjetaGraficas() +
      '</div>'
    );
  }

  /* --- Tablero de indicadores calculados --- */
  function tarjetaResumen() {
    var ind = indicadoresDe(T.periodo(), null);
    var ef = eficienciaTerminal();

    var tarjetas = [
      { rotulo: 'Aprobación',   valor: fmt(ind.aprobacion),  nota: 'Acreditaron el 100% de sus asignaturas' },
      { rotulo: 'Promoción',    valor: fmt(ind.promocion),   nota: 'En condición de pasar al semestre superior' },
      { rotulo: 'Abandono escolar', valor: fmt(ind.abandono), nota: 'Sin egreso ni portabilidad. Abandono al sistema educativo.' },
      { rotulo: 'Abandono por portabilidad', valor: fmt(ind.portabilidad), nota: 'Dejan el plantel con trámite oficial; siguen estudiando en otro. Abandono de la escuela, no del sistema educativo.' },
      { rotulo: 'Eficiencia terminal', valor: fmt(ef.valor),
        nota: ef.proyectado ? 'Valor proyectado temporal' : (ef.sinDatos ? 'Aún sin generación registrada' : 'Generación ' + T.esc(ef.generacion || '')),
        proyectado: ef.proyectado },
      { rotulo: 'Crecimiento de matrícula', valor: fmt(ind.crecimiento),
        nota: T.periodoComparableAnterior(T.periodo())
          ? 'Contra ' + T.periodoComparableAnterior(T.periodo())
          : 'Sin periodo comparable anterior',
        signo: true, valorCrudo: ind.crecimiento }
    ];

    var html = '';
    for (var i = 0; i < tarjetas.length; i++) {
      var t = tarjetas[i];
      var clase = 'indicador';
      if (t.proyectado) clase += ' indicador--proyectado';
      if (t.signo && t.valorCrudo !== null && t.valorCrudo < 0) clase += ' indicador--negativo';
      var valor = (t.signo && t.valorCrudo !== null && t.valorCrudo > 0) ? '+' + t.valor : t.valor;
      html +=
        '<div class="' + clase + '">' +
          '<p class="indicador__rotulo">' + T.esc(t.rotulo) + '</p>' +
          '<p class="indicador__valor">' + valor + '</p>' +
          '<p class="indicador__nota">' + t.nota + '</p>' +
        '</div>';
    }

    return (
      '<section class="tarjeta">' +
        '<div class="seccion__cabeza">' +
          '<h3 class="seccion__titulo">Indicadores del periodo</h3>' +
          '<span class="pill pill--ciclo">Periodo ' + T.esc(T.periodo()) + '</span>' +
        '</div>' +
        '<p class="seccion__ayuda">Calculados a partir de las cifras capturadas abajo y de la matrícula registrada en datos generales.</p>' +
        '<div class="indicadores">' + html + '</div>' +
      '</section>'
    );
  }

  /* --- Captura por turno y semestre --- */
  function tarjetaCaptura(turnos) {
    var bloque = bloquePeriodo(T.periodo());
    var semestres = T.semestresDe();
    var tablas = '';

    for (var i = 0; i < turnos.length; i++) {
      var turno = turnos[i];
      var filas = '';
      for (var j = 0; j < semestres.length; j++) {
        var sem = semestres[j];
        var reg = registroTurno(bloque, turno, sem);
        var matricula = matriculaDe(T.periodo(), turno, sem);
        var celdas = '<td class="celda-matricula">' + matricula + '</td>';
        for (var k = 0; k < CAMPOS_TURNO.length; k++) {
          celdas += '<td><input type="number" min="0" inputmode="numeric" data-t="' + T.esc(turno) +
            '" data-s="' + sem + '" data-c="' + CAMPOS_TURNO[k].llave + '" value="' + (reg[CAMPOS_TURNO[k].llave] || 0) + '"></td>';
        }
        if (sem === 6) {
          celdas += '<td><input type="number" min="0" inputmode="numeric" data-t="' + T.esc(turno) +
            '" data-s="6" data-c="egresados" value="' + (reg.egresados || 0) + '"></td>';
        } else {
          celdas += '<td class="celda-vacia">—</td>';
        }
        filas += '<tr><td>' + sem + '.º sem.</td>' + celdas + '</tr>';
      }

      var encabezados = '<th>Semestre</th><th>Matrícula</th>';
      for (var c = 0; c < CAMPOS_TURNO.length; c++) {
        encabezados += '<th title="' + T.esc(CAMPOS_TURNO[c].ayuda) + '">' + T.esc(CAMPOS_TURNO[c].rotulo) + '</th>';
      }
      encabezados += '<th title="Concluyeron el plan de estudios">Egresados</th>';

      tablas +=
        '<div class="grupo-turno">' +
          '<h4 class="grupo-turno__titulo">Turno ' + T.esc(turno) + '</h4>' +
          '<div class="tabla-mod-envoltura"><table class="tabla-mod tabla-mod--densa"><thead><tr>' + encabezados + '</tr></thead><tbody>' + filas + '</tbody></table></div>' +
        '</div>';
    }

    return (
      '<section class="tarjeta">' +
        '<div class="seccion__cabeza">' +
          '<h3 class="seccion__titulo">Captura por turno y semestre</h3>' +
          '<span class="pill pill--ciclo">Periodo ' + T.esc(T.periodo()) + '</span>' +
        '</div>' +
        '<p class="seccion__ayuda">Cifras absolutas, no porcentajes. La matrícula se toma de datos generales y sirve de denominador.</p>' +
        tablas +
      '</section>'
    );
  }

  /* --- Aprobación por asignatura y semestre --- */
  function tarjetaAprobacion() {
    var bloque = bloquePeriodo(T.periodo());
    var semestres = T.semestresDe();
    var asignaturas = T.ASIGNATURAS_MCCB;
    var carreras = T.carrerasActivas();
    var tablas = '';

    for (var j = 0; j < semestres.length; j++) {
      var sem = semestres[j];
      var filas = '';
      var notaMalla = '';

      filas += filasAsignaturas(bloque, sem, asignaturas, null);
      /* Conforme a la malla curricular vigente, las carreras técnicas se
         imparten de 2.º a 6.º semestre: en 1.º no hay materias de carrera
         que evaluar. */
      if (carreras.length && sem !== 1) {
        filas += '<tr class="fila-grupo"><td colspan="4">Carreras técnicas</td></tr>';
        filas += filasAsignaturas(bloque, sem, carreras, 'carrera');
      } else if (carreras.length && sem === 1) {
        notaMalla = '<p class="nota-malla">Las carreras técnicas inician en 2.º semestre; conforme a la malla curricular vigente, no se evalúan en 1.º.</p>';
      }

      tablas +=
        '<div class="grupo-turno">' +
          '<h4 class="grupo-turno__titulo">' + sem + '.º semestre</h4>' +
          notaMalla +
          '<div class="tabla-mod-envoltura"><table class="tabla-mod tabla-mod--densa">' +
            '<thead><tr><th>Asignatura</th><th>Inscritos</th><th>Aprobados</th><th>Aprobación</th></tr></thead>' +
            '<tbody>' + filas + '</tbody></table></div>' +
        '</div>';
    }

    var avisoCarreras = '';
    if (T.tieneCarrerasTecnicas(T.datos().plantel.subsistema) && !carreras.length) {
      avisoCarreras = '<p class="nota-suave">Este plantel imparte carreras técnicas, pero aún no ha registrado ninguna. Captúralas en <strong>Datos generales del plantel</strong> para medir su aprobación aquí.</p>';
    }

    return (
      '<section class="tarjeta">' +
        '<div class="seccion__cabeza">' +
          '<h3 class="seccion__titulo">Aprobación por asignatura</h3>' +
          '<span class="pill pill--ciclo">Periodo ' + T.esc(T.periodo()) + '</span>' +
        '</div>' +
        '<p class="seccion__ayuda">Detalle por asignatura y semestre. Es el insumo más fino para el árbol de problemas: muestra en qué asignatura se concentra la reprobación.</p>' +
        avisoCarreras +
        tablas +
      '</section>'
    );
  }

  function filasAsignaturas(bloque, sem, lista, tipo) {
    var filas = '';
    for (var i = 0; i < lista.length; i++) {
      var asig = lista[i];
      var reg = registroAsignatura(bloque, sem, asig);
      var inscritos = Number(reg.inscritos) || 0;
      var aprobados = Number(reg.aprobados) || 0;
      var porcentaje = pct(aprobados, inscritos);
      var alerta = (porcentaje !== null && porcentaje < 70) ? ' class="valor-alerta"' : '';

      filas +=
        '<tr' + (tipo === 'carrera' ? ' class="fila-carrera"' : '') + '>' +
          '<td>' + T.esc(asig) + '</td>' +
          '<td><input type="number" min="0" inputmode="numeric" data-asig="' + T.esc(asig) + '" data-s="' + sem + '" data-c="inscritos" value="' + inscritos + '"></td>' +
          '<td><input type="number" min="0" inputmode="numeric" data-asig="' + T.esc(asig) + '" data-s="' + sem + '" data-c="aprobados" value="' + aprobados + '"></td>' +
          '<td' + alerta + '>' + fmt(porcentaje) + '</td>' +
        '</tr>';
    }
    return filas;
  }

  /* --- Eficiencia terminal --- */
  function tarjetaEficiencia() {
    var d = T.datos();
    if (!d.eficiencia) d.eficiencia = { generaciones: [], proyectado: null, notaProyeccion: '' };
    var e = d.eficiencia;
    var esNuevo = !!(T.sesion().plantel.nuevaCreacion);

    var aviso = esNuevo
      ? '<p class="nota-suave nota-suave--dorada">Este plantel tiene apenas un año de operación: ninguna generación ha recorrido los seis semestres, por lo que su eficiencia terminal <strong>no puede calcularse todavía</strong>. Registra un valor proyectado de carácter temporal; se sustituirá por el cálculo real cuando la primera generación concluya.</p>'
      : '<p class="seccion__ayuda">Se calcula por generación: egresados en el tiempo reglamentario sobre el nuevo ingreso a primer semestre de esa misma generación.</p>';

    var campoProyectado = esNuevo
      ? '<div class="campo-mod" style="max-width:320px;margin-bottom:18px">' +
          '<label for="ef-proyectado">Valor proyectado temporal (%)</label>' +
          '<input type="number" min="0" max="100" step="0.1" id="ef-proyectado" value="' +
            (e.proyectado === null || e.proyectado === undefined ? '' : e.proyectado) + '" placeholder="p. ej. 65">' +
        '</div>'
      : '';

    var filas = '';
    for (var i = 0; i < e.generaciones.length; i++) {
      var g = e.generaciones[i];
      var porcentaje = pct(Number(g.egresados) || 0, Number(g.ingreso) || 0);
      filas +=
        '<tr>' +
          '<td><input type="text" data-gen="' + i + '" data-c="etiqueta" value="' + T.esc(g.etiqueta || '') + '" placeholder="2023-2026"></td>' +
          '<td><input type="number" min="0" inputmode="numeric" data-gen="' + i + '" data-c="ingreso" value="' + (g.ingreso || 0) + '"></td>' +
          '<td><input type="number" min="0" inputmode="numeric" data-gen="' + i + '" data-c="egresados" value="' + (g.egresados || 0) + '"></td>' +
          '<td>' + fmt(porcentaje) + '</td>' +
          '<td><button type="button" class="btn-quitar" data-quitar-gen="' + i + '" aria-label="Quitar generación">✕</button></td>' +
        '</tr>';
    }

    var tabla = e.generaciones.length
      ? '<div class="tabla-mod-envoltura"><table class="tabla-mod tabla-mod--densa">' +
          '<thead><tr><th>Generación</th><th>Nuevo ingreso a 1.º</th><th>Egresados</th><th>Eficiencia</th><th></th></tr></thead>' +
          '<tbody>' + filas + '</tbody></table></div>'
      : '<p class="seccion__ayuda">Aún no hay generaciones registradas.</p>';

    return (
      '<section class="tarjeta">' +
        '<h3 class="seccion__titulo">Eficiencia terminal</h3>' +
        aviso +
        campoProyectado +
        tabla +
        '<div style="margin-top:14px"><button type="button" class="btn btn--linea btn--sm" id="btn-agregar-gen">Agregar generación</button></div>' +
      '</section>'
    );
  }

  /* --- Gráficas de evolución histórica --- */
  function tarjetaGraficas() {
    var periodos = T.IDS_PERIODOS.filter(function (p) {
      return totales(p, null).matricula > 0;
    });

    if (periodos.length < 2) {
      return (
        '<section class="tarjeta">' +
          '<h3 class="seccion__titulo">Evolución histórica</h3>' +
          '<div class="vacio">' +
            '<p class="vacio__titulo">Aún no hay suficientes periodos para ver tendencia</p>' +
            '<p class="vacio__texto">Se necesita la captura de al menos dos periodos lectivos. Por ahora hay ' +
              periodos.length + '. Conforme el plantel capture nuevos periodos, aquí aparecerá la evolución de cada indicador.</p>' +
          '</div>' +
        '</section>'
      );
    }

    var checklist = '';
    for (var s = 0; s < SERIES_DISPONIBLES.length; s++) {
      var serie = SERIES_DISPONIBLES[s];
      var marcado = seriesSeleccionadas.indexOf(serie.clave) !== -1;
      checklist +=
        '<label class="opcion-check opcion-check--mini' + (marcado ? ' marcado' : '') + '">' +
          '<input type="checkbox" data-serie="' + serie.clave + '"' + (marcado ? ' checked' : '') + '>' +
          '<span>' + T.esc(serie.rotulo) + '</span>' +
        '</label>';
    }

    var graficas = '';
    for (var i = 0; i < seriesSeleccionadas.length; i++) {
      var def = SERIES_DISPONIBLES.filter(function (s) { return s.clave === seriesSeleccionadas[i]; })[0];
      if (def) graficas += grafica(def, periodos);
    }
    if (!seriesSeleccionadas.length) {
      graficas = '<p class="nota-suave">Selecciona al menos un indicador de la lista para graficarlo.</p>';
    }

    return (
      '<section class="tarjeta">' +
        '<div class="seccion__cabeza">' +
          '<h3 class="seccion__titulo">Evolución histórica</h3>' +
          '<div class="alternador">' +
            '<button type="button" class="alternador__btn' + (vistaGrafica === 'institucional' ? ' activo' : '') + '" data-vista="institucional">Promedio institucional</button>' +
            '<button type="button" class="alternador__btn' + (vistaGrafica === 'turno' ? ' activo' : '') + '" data-vista="turno">Por turno</button>' +
          '</div>' +
        '</div>' +
        '<p class="seccion__ayuda">Elige qué graficar. La matrícula muestra su fluctuación por turno y a lo largo de los ciclos escolares junto con los indicadores.</p>' +
        '<div class="opciones-check">' + checklist + '</div>' +
        '<div class="graficas">' + graficas + '</div>' +
      '</section>'
    );
  }

  /* Gráfica de líneas en SVG: sin dependencias externas, imprimible.
     Las series 'porcentaje' comparten escala fija 0–100; 'conteo' (la
     matrícula) calcula su propio máximo, porque no es un porcentaje. */
  function grafica(def, periodos) {
    var lineas = [];
    if (vistaGrafica === 'turno') {
      var turnos = turnosActivos();
      var colores = ['#1E5B4F', '#A57F2C'];
      for (var i = 0; i < turnos.length; i++) {
        lineas.push({ nombre: turnos[i], color: colores[i % colores.length],
          puntos: periodos.map(function (p) { return valorSerie(def.clave, p, turnos[i]); }) });
      }
    } else {
      lineas.push({ nombre: 'Institucional', color: '#611232',
        puntos: periodos.map(function (p) { return valorSerie(def.clave, p, null); }) });
    }

    var esConteo = def.tipo === 'conteo';
    var maxEscala = 100;
    if (esConteo) {
      var maxDato = 0;
      for (var li = 0; li < lineas.length; li++) {
        for (var pi = 0; pi < lineas[li].puntos.length; pi++) {
          maxDato = Math.max(maxDato, lineas[li].puntos[pi] || 0);
        }
      }
      maxEscala = maxDato > 0 ? Math.ceil(maxDato / 50) * 50 : 10;
    }

    /* El margen derecho deja sitio a la etiqueta del último periodo, que
       va centrada bajo su punto y no debe salirse del lienzo. */
    var W = 560, H = 190, mx = 42, md = 44, my = 22;
    var ancho = W - mx - md, alto = H - my - 30;
    var paso = periodos.length > 1 ? ancho / (periodos.length - 1) : 0;

    function x(i) { return mx + paso * i; }
    function y(v) { return my + alto - (Math.max(0, Math.min(maxEscala, v)) / maxEscala) * alto; }

    var rejilla = '';
    var pasoRejilla = maxEscala / 4;
    for (var g = 0; g <= maxEscala + 0.001; g += pasoRejilla) {
      rejilla += '<line x1="' + mx + '" y1="' + y(g) + '" x2="' + (W - md) + '" y2="' + y(g) + '" stroke="#E2E0DA" stroke-width="1"/>' +
                 '<text x="' + (mx - 8) + '" y="' + (y(g) + 4) + '" text-anchor="end" font-size="10" fill="#8B958F">' + Math.round(g) + '</text>';
    }

    var etiquetasX = '';
    for (var e = 0; e < periodos.length; e++) {
      etiquetasX += '<text x="' + x(e) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="9.5" fill="#5E6B67">' + T.esc(periodos[e]) + '</text>';
    }

    var sufijo = esConteo ? '' : '%';
    var trazos = '';
    for (var l = 0; l < lineas.length; l++) {
      var ln = lineas[l];
      var d = '', puntos = '';
      var primero = true;
      for (var k = 0; k < ln.puntos.length; k++) {
        var v = ln.puntos[k];
        if (v === null || v === undefined || isNaN(v)) continue;
        d += (primero ? 'M' : 'L') + x(k) + ' ' + y(v);
        primero = false;
        puntos += '<circle cx="' + x(k) + '" cy="' + y(v) + '" r="3.5" fill="' + ln.color + '"/>' +
                  '<title>' + T.esc(ln.nombre) + ' · ' + T.esc(periodos[k]) + ': ' + (esConteo ? v : v.toFixed(1)) + sufijo + '</title>';
      }
      if (d) trazos += '<path d="' + d + '" fill="none" stroke="' + ln.color + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>' + puntos;
    }

    var leyenda = '';
    for (var m = 0; m < lineas.length; m++) {
      leyenda += '<span class="leyenda__item"><i style="background:' + lineas[m].color + '"></i>' + T.esc(lineas[m].nombre) + '</span>';
    }

    return (
      '<figure class="grafica">' +
        '<figcaption>' + T.esc(def.rotulo) + '</figcaption>' +
        '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Evolución de ' + T.esc(def.rotulo) + '">' +
          rejilla + etiquetasX + trazos +
        '</svg>' +
        '<div class="leyenda">' + leyenda + '</div>' +
      '</figure>'
    );
  }

  /* ---------------------------------------------------------------------
     Vinculación
     --------------------------------------------------------------------- */
  function vincular(host) {
    var bloque = bloquePeriodo(T.periodo());

    /* Captura por turno y semestre. */
    host.querySelectorAll('[data-t]').forEach(function (el) {
      el.addEventListener('input', function () {
        var reg = registroTurno(bloque, el.getAttribute('data-t'), el.getAttribute('data-s'));
        reg[el.getAttribute('data-c')] = Math.max(0, Number(el.value) || 0);
        alEditar();
        refrescarResumen(host);
      });
    });

    /* Aprobación por asignatura. */
    host.querySelectorAll('[data-asig]').forEach(function (el) {
      el.addEventListener('input', function () {
        var reg = registroAsignatura(bloque, el.getAttribute('data-s'), el.getAttribute('data-asig'));
        reg[el.getAttribute('data-c')] = Math.max(0, Number(el.value) || 0);
        alEditar();
        refrescarCeldaAprobacion(el, reg);
      });
    });

    /* Eficiencia terminal. */
    var proyectado = host.querySelector('#ef-proyectado');
    if (proyectado) proyectado.addEventListener('input', function () {
      var d = T.datos();
      d.eficiencia.proyectado = proyectado.value === '' ? null : Math.max(0, Math.min(100, Number(proyectado.value) || 0));
      alEditar();
      refrescarResumen(host);
    });

    host.querySelectorAll('[data-gen]').forEach(function (el) {
      el.addEventListener('input', function () {
        var g = T.datos().eficiencia.generaciones[Number(el.getAttribute('data-gen'))];
        var campo = el.getAttribute('data-c');
        g[campo] = campo === 'etiqueta' ? el.value : Math.max(0, Number(el.value) || 0);
        alEditar();
      });
    });

    var btnGen = host.querySelector('#btn-agregar-gen');
    if (btnGen) btnGen.addEventListener('click', function () {
      T.datos().eficiencia.generaciones.push({ etiqueta: '', ingreso: 0, egresados: 0 });
      alEditarAhora();
      rerenderizar(host);
    });

    host.querySelectorAll('[data-quitar-gen]').forEach(function (el) {
      el.addEventListener('click', function () {
        T.datos().eficiencia.generaciones.splice(Number(el.getAttribute('data-quitar-gen')), 1);
        alEditarAhora();
        rerenderizar(host);
      });
    });

    /* Alternancia de las gráficas. */
    host.querySelectorAll('[data-vista]').forEach(function (el) {
      el.addEventListener('click', function () {
        vistaGrafica = el.getAttribute('data-vista');
        rerenderizar(host);
      });
    });

    /* Selección de qué indicadores graficar. */
    host.querySelectorAll('[data-serie]').forEach(function (el) {
      el.addEventListener('change', function () {
        var clave = el.getAttribute('data-serie');
        var pos = seriesSeleccionadas.indexOf(clave);
        if (el.checked && pos === -1) seriesSeleccionadas.push(clave);
        if (!el.checked && pos !== -1) seriesSeleccionadas.splice(pos, 1);
        rerenderizar(host);
      });
    });
  }

  /* Recalcula el tablero sin reconstruir el formulario, para no perder el
     foco mientras se escribe. */
  function refrescarResumen(host) {
    var actual = host.querySelector('.indicadores');
    if (!actual) return;
    var provisional = document.createElement('div');
    provisional.innerHTML = tarjetaResumen();
    actual.innerHTML = provisional.querySelector('.indicadores').innerHTML;
  }

  function refrescarCeldaAprobacion(el, reg) {
    var celda = el.closest('tr').lastElementChild;
    var valor = pct(Number(reg.aprobados) || 0, Number(reg.inscritos) || 0);
    celda.textContent = fmt(valor);
    celda.className = (valor !== null && valor < 70) ? 'valor-alerta' : '';
  }

  function rerenderizar(host) {
    host.innerHTML = plantilla();
    vincular(host);
  }

  /* ---------------------------------------------------------------------
     Registro del módulo
     --------------------------------------------------------------------- */
  T.registrarModulo({
    id: 'indicadores',
    orden: 2,
    paso: 'II',
    etiqueta: 'Indicadores',
    titulo: 'Indicadores de desempeño',
    subtitulo: 'Captura de cifras absolutas por periodo lectivo; el sistema calcula los indicadores.',
    icono: 'M3 3v18h18M7 15l4-5 3 3 5-7',
    fase: 3,

    render: function (host) {
      indicador = window.TemisUI.indicadorGuardado();
      host.innerHTML = plantilla();
      vincular(host);
    }
  });
})();
