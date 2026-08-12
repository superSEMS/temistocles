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
   · Eficiencia term.  egresados de una generación CONCLUIDA en el tiempo
                       reglamentario, sobre su nuevo ingreso a 1.º —dato
                       oficial, se captura a mano en "Generaciones
                       concluidas"—. Aparte, "Generación en curso" sigue
                       en automático a cada generación que aún no llega a
                       6.º semestre, con una retención proyectada —no es
                       este indicador, es una señal de tendencia mientras
                       se espera el dato oficial—.
   · Abandono          "abandonos" de un periodo —que YA incluye tanto
                       abandono real como portabilidad; portabilidades es
                       un subconjunto, no se suma aparte—, contra la
                       MATRÍCULA DE INICIO del ciclo —la del semestre non
                       (1)—, nunca contra la matrícula del periodo que se
                       esté viendo: dividir entre una matrícula que ya
                       perdió a quienes se cuenta infla el resultado. Al
                       cerrar el semestre par (2) esto ya muestra el
                       abandono del ciclo completo.
   · Portabilidad      proporción del abandono anterior que se explica por
                       portabilidad (trámite oficial) y no por abandono
                       real de los estudios: portabilidades sobre
                       abandonos, no sobre matrícula.
   · Crecimiento       variación de la matrícula total contra el periodo
                       comparable del ciclo anterior. Puede ser negativo.
   · Percepción est.   14 campos de la encuesta de satisfacción del
                       plantel, del periodo completo —sin desagregar por
                       semestre—. Se captura la MUESTRA (estudiantes
                       encuestados, por turno) y, por cada campo, cuántos
                       de esos estudiantes lo manifestaron —cifras
                       absolutas, igual que el resto del módulo—; el
                       porcentaje se deriva solo, con promedio entre
                       turnos. La muestra también se contrasta contra la
                       matrícula del periodo (cobertura, margen de error
                       con 95% de confianza). Alerta por polaridad: en los
                       campos "negativo" (desagrado, considerar abandonar,
                       dificultad para aprender) un valor ALTO alerta; en
                       los "positivo" (trato, seguridad, utilidad, relación
                       entre asignaturas) un valor BAJO alerta.

   Nota: "Eficiencia terminal" (Generaciones concluidas / Generación en
   curso) está suspendida en la interfaz desde el 10 de agosto de 2026 a
   petición del usuario; el código sigue completo, sólo sin invocar.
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

  /* Paleta de las gráficas. Los tonos institucionales exactos (verde
     oscuro, verde medio, guinda) son demasiado oscuros y poco saturados
     para servir de tinta de datos —se confunden entre sí bajo daltonismo—,
     así que se aclararon dentro de la misma familia de color y se
     validaron con la skill "dataviz" (scripts/validate_palette.js: banda
     de luminosidad, piso de croma, separación CVD y contraste). El azul es
     un cuarto tono deliberadamente ajeno a la paleta institucional, para
     que "abandono por portabilidad" nunca se confunda con "abandono
     escolar" en la misma gráfica. */
  var COLOR_APROBACION = '#2E9973';
  var COLOR_PROMOCION = '#A5762C';
  var COLOR_ABANDONO = '#A13A61';
  var COLOR_PORTABILIDAD = '#2566A0';
  var COLORES_INDICADOR = {
    aprobacion: COLOR_APROBACION,
    promocion: COLOR_PROMOCION,
    abandono: COLOR_ABANDONO,
    portabilidad: COLOR_PORTABILIDAD
  };
  var COLORES_TURNO_MATRICULA = [COLOR_APROBACION, COLOR_PROMOCION];

  /* Caché de la geometría y los datos de cada gráfica renderizada, para
     que la capa de interacción (cruce + tarjeta emergente) no tenga que
     recalcular nada al mover el puntero. */
  var cacheGraficas = {};

  /* Cifras que el plantel captura por turno y semestre. */
  var CAMPOS_TURNO = [
    { llave: 'acreditaronTodas', rotulo: 'Acreditaron todo', ayuda: 'Alumnos que aprobaron el 100% de sus asignaturas' },
    { llave: 'promovidos',       rotulo: 'Promovidos',       ayuda: 'Alumnos en condición de inscribirse al semestre inmediato superior' },
    { llave: 'abandonos',       rotulo: 'Abandonos',       ayuda: 'No se matricularon en el periodo siguiente, sin egresar. Incluye tanto abandono real como portabilidad.' },
    { llave: 'portabilidades',  rotulo: 'Portabilidades',  ayuda: 'De esos abandonos, cuántos salieron con trámite oficial de portabilidad o equivalencia: continúan sus estudios en otro plantel' }
  ];

  /* Percepción estudiantil: porcentajes que ya vienen calculados de la
     encuesta de satisfacción que el plantel procesa cada semestre —aquí
     sólo se captura el resultado, no hay operación que hacer—.
     'polaridad' decide qué extremo enciende la alerta: en los campos
     "negativo" (expresan desagrado, o una situación de por sí indeseable
     como pensar en abandonar o la dificultad para aprender) un valor ALTO
     es la alerta; en los "positivo" (satisfacción, seguridad, utilidad) un
     valor BAJO es la alerta —misma idea que ya usa el resto del módulo con
     el umbral de 70, sólo que aquí puede disparar por arriba o por abajo. */
  var PERCEPCION_CAMPOS = [
    { llave: 'consideroAbandonar', rotulo: 'Estudiantes que han considerado abandonar', polaridad: 'negativo' },
    { llave: 'desagradoEscuela',   rotulo: 'Desagrado por la escuela',                   polaridad: 'negativo' },
    { llave: 'desagradoCarrera',   rotulo: 'Desagrado por la carrera',                   polaridad: 'negativo' },
    { llave: 'desagradoAmbiente',  rotulo: 'Desagrado por el ambiente',                  polaridad: 'negativo' },
    { llave: 'desagradoEnsenanza', rotulo: 'Desagrado por la enseñanza',                 polaridad: 'negativo' },
    { llave: 'tratoCordial',       rotulo: 'Trato cordial de docentes',                  polaridad: 'positivo' },
    { llave: 'seguridadInterior',  rotulo: 'Seguridad interior',                         polaridad: 'positivo' },
    { llave: 'seguridadExterior',  rotulo: 'Seguridad exterior',                         polaridad: 'positivo' },
    { llave: 'desagradoEspacios',  rotulo: 'Desagrado con espacios físicos',             polaridad: 'negativo' },
    { llave: 'desagradoLimpieza',  rotulo: 'Desagrado con limpieza e higiene',           polaridad: 'negativo' },
    { llave: 'desagradoEquipamiento', rotulo: 'Desagrado con equipamiento',              polaridad: 'negativo' },
    { llave: 'utilidadAprendido',  rotulo: 'Utilidad de lo aprendido',                   polaridad: 'positivo' },
    { llave: 'relacionAsignaturas', rotulo: 'Relación entre asignaturas',                polaridad: 'positivo' },
    { llave: 'dificultadAprender', rotulo: 'Dificultad para aprender',                   polaridad: 'negativo' }
  ];
  var UMBRAL_ALERTA_BAJO = 70;   /* campos "positivo": alerta si valor < 70 */
  var UMBRAL_ALERTA_ALTO = 30;   /* campos "negativo": alerta si valor > 30 */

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
    if (!b.percepcion) b.percepcion = {};
    return b;
  }

  function registroTurno(bloque, turno, semestre) {
    if (!bloque.turnos[turno]) bloque.turnos[turno] = {};
    if (!bloque.turnos[turno][semestre]) bloque.turnos[turno][semestre] = {};
    return bloque.turnos[turno][semestre];
  }

  /* La aprobación por asignatura se captura por turno: dos planteles del
     mismo semestre pueden tener resultados muy distintos entre Matutino y
     Vespertino, y esa diferencia es justo lo que este detalle debe mostrar. */
  function registroAsignatura(bloque, semestre, asignatura, turno) {
    if (!bloque.aprobacion[semestre]) bloque.aprobacion[semestre] = {};
    if (!bloque.aprobacion[semestre][asignatura]) bloque.aprobacion[semestre][asignatura] = {};
    if (!bloque.aprobacion[semestre][asignatura][turno]) bloque.aprobacion[semestre][asignatura][turno] = {};
    return bloque.aprobacion[semestre][asignatura][turno];
  }

  /* Percepción estudiantil: un valor por campo y turno, del periodo
     completo —el usuario suprimió la desagregación por semestre (10 de
     agosto de 2026): ese detalle se lo entrega directamente a cada
     plantel en retroalimentación, no lo necesita aquí—. "muestra" es un
     campo más dentro de este mismo objeto (turno → cantidad), no un caso
     especial. */
  function registroPercepcion(bloque, campo) {
    if (!bloque.percepcion[campo]) bloque.percepcion[campo] = {};
    return bloque.percepcion[campo];
  }

  /* Misma lógica de alerta que ya usa el resto del módulo (umbral 70),
     sólo que aquí el lado que dispara depende de la polaridad del campo:
     "negativo" (desagrado, o cualquier situación de por sí indeseable)
     alerta por arriba de 30; "positivo" (satisfacción, seguridad) alerta
     por debajo de 70 —los mismos 70 puntos que usa aprobación—. */
  function esAlertaPercepcion(polaridad, valor) {
    if (valor === null || valor === undefined || isNaN(valor)) return false;
    return polaridad === 'negativo' ? valor > UMBRAL_ALERTA_ALTO : valor < UMBRAL_ALERTA_BAJO;
  }

  /* Margen de error de la muestra, con corrección por población finita —
     fórmula estándar de muestreo, no un cálculo que el usuario haya
     pedido con precisión, sino algo que se ofrece porque puede ser útil
     antes del árbol de problemas—. Asume el escenario más conservador
     (p=0.5, la proporción que más varianza produce) y 95% de confianza
     (z=1.96), porque no sabemos de antemano qué proporción real tiene
     cada pregunta de la encuesta. Si la muestra cubre a toda la
     población (censo completo), el margen es 0. */
  function margenErrorMuestra(muestra, poblacion) {
    if (!muestra || !poblacion || muestra <= 0 || poblacion <= 0) return null;
    if (muestra >= poblacion) return 0;
    var Z = 1.96, P = 0.5;
    var errorBase = Math.sqrt((P * (1 - P)) / muestra);
    var correccionFinita = Math.sqrt((poblacion - muestra) / (poblacion - 1));
    return Z * errorBase * correccionFinita * 100;
  }

  function matriculaDe(periodo, turno, semestre) {
    var m = T.porPeriodo('matricula', periodo);
    return (m[turno] && Number(m[turno][semestre])) || 0;
  }

  /* Inscritos de una carrera técnica: no toda la matrícula del turno
     cursa la misma especialidad, así que —a diferencia de las asignaturas
     del tronco común— su denominador no es matriculaDe(), sino este
     desglose capturado en Datos generales. */
  function matriculaCarreraDe(periodo, turno, carrera, semestre) {
    var m = T.porPeriodo('matriculaCarreras', periodo);
    return (m[turno] && m[turno][carrera] && Number(m[turno][carrera][semestre])) || 0;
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

    /* La matrícula de inicio del ciclo (periodo (1)) es la referencia
       estable del abandono: para el periodo (1) es su propia matrícula;
       para el (2), la de su hermano (1), no la propia —que ya excluye a
       quienes se busca contar. */
    var matriculaInicio = totales(T.periodoInicioCiclo(periodo), turno).matricula;

    return {
      matricula: t.matricula,
      aprobacion: pct(t.acreditaronTodas, t.matricula),
      promocion: pct(t.promovidos, t.matricula),
      /* "Abandonos" ya es el total de quienes no se reinscriben —incluye
         tanto abandono real como portabilidad—, así que es directamente
         el numerador. NO se suma portabilidades aparte: portabilidades es
         un subconjunto de abandonos (cuántos de esos abandonos tuvieron
         trámite oficial), no una categoría adicional; sumarla contaría
         dos veces a los mismos alumnos. */
      abandono: pct(t.abandonos, matriculaInicio),
      /* Proporción del abandono que se explica por portabilidad —trámite
         oficial, sin dejar de estudiar—, no proporción de la matrícula:
         contextualiza al abandono sin ser un indicador aparte. */
      portabilidad: pct(t.portabilidades, t.abandonos),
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

  /* Eficiencia terminal oficial: la última generación CONCLUIDA. Ya no se
     "proyecta" ningún valor aquí —eso ahora vive, aparte y sin
     confundirse con el dato oficial, en "Generación en curso" (ver
     seguimientoGeneracion). Un plantel sin generaciones concluidas
     simplemente no tiene dato todavía. */
  function eficienciaTerminal() {
    var gens = (T.datos().eficiencia && T.datos().eficiencia.generaciones) || [];
    var conDatos = gens.filter(function (g) { return Number(g.ingreso) > 0; });
    if (!conDatos.length) return { valor: null, sinDatos: true };
    var ultima = conDatos[conDatos.length - 1];
    return { valor: pct(Number(ultima.egresados) || 0, Number(ultima.ingreso)), generacion: ultima.etiqueta };
  }

  /* ---------------------------------------------------------------------
     Generaciones en curso: se detectan solas a partir de la matrícula que
     el plantel ya capturó, sin que nadie tenga que declararlas.
     --------------------------------------------------------------------- */

  /* Matrícula institucional de un semestre concreto en un periodo dado
     —no la suma de los tres semestres del periodo, como totales(), sino
     uno solo—. Es la pieza que permite reconstruir el ingreso de una
     generación y su matrícula actual sin volver a capturar nada. */
  function matriculaDeSemestreInstitucional(periodo, semestre) {
    var turnos = turnosActivos();
    var total = 0;
    for (var i = 0; i < turnos.length; i++) total += matriculaDe(periodo, turnos[i], semestre);
    return total;
  }

  /* "2025-2028": el año en que entra, guionado con el año en que le toca
     concluir —cinco periodos después de su ingreso a 1.º—, igual que el
     plantel ya nombra a sus generaciones. */
  function etiquetaGeneracion(periodoIngreso) {
    var info = T.infoPeriodo(periodoIngreso);
    if (!info) return periodoIngreso;
    var anioIngreso = info.ciclo.split('-')[0];
    var idx = T.IDS_PERIODOS.indexOf(periodoIngreso);
    var periodoConclusion = idx === -1 ? null : T.IDS_PERIODOS[idx + 5];
    var anioConclusion = periodoConclusion ? T.infoPeriodo(periodoConclusion).ciclo.split('-')[1] : '?';
    return anioIngreso + '-' + anioConclusion;
  }

  /* Periodos "(1)" —único lugar donde existe 1.er semestre— con ingreso
     ya capturado, hasta el periodo activo, que todavía no tienen una
     generación concluida asociada: son las generaciones en curso. Nadie
     las declara; aparecen solas conforme se captura matrícula de nuevo
     ingreso, y desaparecen de aquí en cuanto se cierran (ver
     data-cerrar-gen). */
  function periodosDeIngresoEnCurso() {
    var concluidos = ((T.datos().eficiencia && T.datos().eficiencia.generaciones) || [])
      .map(function (g) { return g.periodoIngreso; });
    var posActual = T.IDS_PERIODOS.indexOf(T.periodo());
    return T.IDS_PERIODOS.filter(function (id, idx) {
      var info = T.infoPeriodo(id);
      return info.parte === 1 && idx <= posActual &&
        matriculaDeSemestreInstitucional(id, 1) > 0 && concluidos.indexOf(id) === -1;
    });
  }

  /* Estado de una generación en curso, a la fecha del periodo activo. La
     matrícula actual es un proxy —compara semestres, no a los mismos
     alumnos uno por uno—, válido mientras el periodo activo no haya
     rebasado el 6.º semestre de esa generación. */
  function seguimientoGeneracion(periodoIngreso) {
    var eficiencia = T.datos().eficiencia;
    var ajuste = (eficiencia.seguimiento && eficiencia.seguimiento[periodoIngreso]) || {};
    var ingresoAuto = matriculaDeSemestreInstitucional(periodoIngreso, 1);
    var ajustado = ajuste.ingresoManual !== null && ajuste.ingresoManual !== undefined;
    var ingreso = ajustado ? ajuste.ingresoManual : ingresoAuto;

    var posIngreso = T.IDS_PERIODOS.indexOf(periodoIngreso);
    var posActual = T.IDS_PERIODOS.indexOf(T.periodo());
    var transcurridos = posActual - posIngreso;
    var semestre = Math.min(6, Math.max(1, transcurridos + 1));
    var vigente = transcurridos >= 0 && transcurridos <= 5;

    var matriculaActual = vigente ? matriculaDeSemestreInstitucional(T.periodo(), semestre) : null;
    var retencion = (vigente && ingreso) ? pct(matriculaActual, ingreso) : null;

    return {
      periodoIngreso: periodoIngreso,
      etiqueta: etiquetaGeneracion(periodoIngreso),
      ingreso: ingreso,
      ingresoAuto: ingresoAuto,
      ajustado: ajustado,
      semestre: semestre,
      matriculaActual: matriculaActual,
      retencion: retencion,
      listaParaCerrar: transcurridos >= 5
    };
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
        tarjetaRecursos() +
        tarjetaCaptura(turnos) +
        tarjetaAprobacion() +
        tarjetaPercepcion() +
        /* "Generaciones concluidas", "Generación en curso" y el recuadro
           "Eficiencia terminal" están suspendidos a pedido del usuario (10
           de agosto de 2026) mientras reflexiona qué hacer con las
           eficiencias terminales. El código sigue completo más abajo, solo
           sin invocar — igual que "Evolución histórica" (9 de agosto). */
      '</div>'
    );
  }

  /* --- Tablero de indicadores calculados --- */
  function tarjetaResumen() {
    var ind = indicadoresDe(T.periodo(), null);
    /* El recuadro "Eficiencia terminal" está suspendido (10 de agosto de
       2026, ver plantilla()); eficienciaTerminal() se deja intacta y sin
       invocar aquí para cuando se retome. */

    var tarjetas = [
      { rotulo: 'Aprobación',   valor: fmt(ind.aprobacion),  nota: 'Acreditaron el 100% de sus asignaturas' },
      { rotulo: 'Promoción',    valor: fmt(ind.promocion),   nota: 'En condición de pasar al semestre superior' },
      { rotulo: 'Abandono escolar', valor: fmt(ind.abandono), nota: 'No reinscritos, contra la matrícula de inicio del ciclo' },
      { rotulo: 'Abandono por portabilidad', valor: fmt(ind.portabilidad), nota: 'De esos abandonos, cuántos tuvieron trámite oficial y no fueron abandono real' },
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

  /* --- Estudiantes por recurso: aprovechamiento, no desempeño --- */
  function razon(numerador, denominador) {
    if (!denominador) return null;
    return numerador / denominador;
  }
  function fmtRazon(valor) {
    if (valor === null || valor === undefined || isNaN(valor)) return '—';
    return valor.toFixed(1);
  }
  function plural(cantidad, singular, plural2) {
    return cantidad + ' ' + (cantidad === 1 ? singular : plural2);
  }

  /* Recursos del periodo y las proporciones que forman con la matrícula.
     Se extrajo de la tarjeta porque el catálogo de indicadores (fase 6)
     necesita los mismos valores. */
  function razonesRecursos() {
    var matricula = totales(T.periodo(), null).matricula;

    var infra = T.porPeriodo('infraestructura');
    var aulas = (infra.Aulas && Number(infra.Aulas.cantidad)) || 0;

    var equipo = T.porPeriodo('equipoComputo');
    var computadoras = (equipo.estudiantes && Number(equipo.estudiantes.cantidad)) || 0;

    var personal = T.porPeriodo('personal');
    var turnos = turnosActivos();
    var docentes = 0;
    for (var i = 0; i < turnos.length; i++) {
      docentes += (personal[turnos[i]] && Number(personal[turnos[i]].docentes)) || 0;
    }

    return {
      aulas: aulas, computadoras: computadoras, docentes: docentes,
      porAula: razon(matricula, aulas),
      porComputadora: razon(matricula, computadoras),
      porDocente: razon(matricula, docentes)
    };
  }

  function tarjetaRecursos() {
    var r = razonesRecursos();
    var aulas = r.aulas, computadoras = r.computadoras, docentes = r.docentes;

    var tarjetas = [
      { rotulo: 'Estudiantes por aula', valor: r.porAula, nota: plural(aulas, 'aula registrada', 'aulas registradas') },
      { rotulo: 'Estudiantes por computadora', valor: r.porComputadora, nota: plural(computadoras, 'equipo para estudiantes', 'equipos para estudiantes') },
      { rotulo: 'Estudiantes por docente', valor: r.porDocente, nota: plural(docentes, 'docente registrado', 'docentes registrados') }
    ];

    var html = '';
    for (var t = 0; t < tarjetas.length; t++) {
      var tj = tarjetas[t];
      html +=
        '<div class="indicador indicador--razon">' +
          '<p class="indicador__rotulo">' + T.esc(tj.rotulo) + '</p>' +
          '<p class="indicador__valor">' + fmtRazon(tj.valor) + '</p>' +
          '<p class="indicador__nota">' + T.esc(tj.nota) + '</p>' +
        '</div>';
    }

    return (
      '<section class="tarjeta">' +
        '<div class="seccion__cabeza">' +
          '<h3 class="seccion__titulo">Estudiantes por recurso</h3>' +
          '<span class="pill pill--ciclo">Periodo ' + T.esc(T.periodo()) + '</span>' +
        '</div>' +
        '<p class="seccion__ayuda">Alumnos por cada aula, computadora con acceso a internet para estudiantes y docente. Mide el aprovechamiento de los recursos del plantel en la atención a los estudiantes, con la matrícula, la infraestructura, el equipo de cómputo y el personal ya capturados.</p>' +
        '<div class="indicadores">' + html + '</div>' +
      '</section>'
    );
  }

  /* --- Captura por turno y semestre --- */
  function tarjetaCaptura(turnos) {
    var bloque = bloquePeriodo(T.periodo());
    var semestres = T.semestresDe();
    var tablas = '';
    var totalesInstitucionales = { acreditaronTodas: 0, promovidos: 0, abandonos: 0, portabilidades: 0 };

    for (var i = 0; i < turnos.length; i++) {
      var turno = turnos[i];
      var filas = '';
      var subtotalesTurno = { matricula: 0, acreditaronTodas: 0, promovidos: 0, abandonos: 0, portabilidades: 0, egresados: 0 };

      for (var j = 0; j < semestres.length; j++) {
        var sem = semestres[j];
        var reg = registroTurno(bloque, turno, sem);
        var matricula = matriculaDe(T.periodo(), turno, sem);
        subtotalesTurno.matricula += matricula;
        /* Portabilidades es un subconjunto de abandonos: nunca puede
           haber más portabilidades que abandonos en el mismo renglón. */
        var portabilidadInvalida = (Number(reg.portabilidades) || 0) > (Number(reg.abandonos) || 0);
        var celdas = '<td class="celda-matricula">' + matricula + '</td>';
        for (var k = 0; k < CAMPOS_TURNO.length; k++) {
          var llave = CAMPOS_TURNO[k].llave;
          var valor = Number(reg[llave]) || 0;
          subtotalesTurno[llave] += valor;
          var marcaInvalida = (llave === 'portabilidades' && portabilidadInvalida)
            ? ' class="campo-invalido" title="No puede haber más portabilidades que abandonos en el mismo semestre"'
            : '';
          celdas += '<td><input type="number" min="0" inputmode="numeric" data-t="' + T.esc(turno) +
            '" data-s="' + sem + '" data-c="' + llave + '"' + marcaInvalida + ' value="' + valor + '"></td>';
        }
        if (sem === 6) {
          var egresados = Number(reg.egresados) || 0;
          subtotalesTurno.egresados += egresados;
          celdas += '<td><input type="number" min="0" inputmode="numeric" data-t="' + T.esc(turno) +
            '" data-s="6" data-c="egresados" value="' + egresados + '"></td>';
        } else {
          celdas += '<td class="celda-vacia">—</td>';
        }
        filas += '<tr><td>' + sem + '.º sem.</td>' + celdas + '</tr>';
      }

      totalesInstitucionales.acreditaronTodas += subtotalesTurno.acreditaronTodas;
      totalesInstitucionales.promovidos += subtotalesTurno.promovidos;
      totalesInstitucionales.abandonos += subtotalesTurno.abandonos;
      totalesInstitucionales.portabilidades += subtotalesTurno.portabilidades;

      var encabezados = '<th>Semestre</th><th>Matrícula</th>';
      for (var c = 0; c < CAMPOS_TURNO.length; c++) {
        encabezados += '<th title="' + T.esc(CAMPOS_TURNO[c].ayuda) + '">' + T.esc(CAMPOS_TURNO[c].rotulo) + '</th>';
      }
      encabezados += '<th title="Concluyeron el plan de estudios">Egresados</th>';

      var filaSubtotal =
        '<tr class="fila-subtotal">' +
          '<td>Subtotal</td>' +
          '<td class="celda-subtotal" data-subtotal="matricula">' + subtotalesTurno.matricula + '</td>';
      for (var s = 0; s < CAMPOS_TURNO.length; s++) {
        var ll = CAMPOS_TURNO[s].llave;
        filaSubtotal += '<td class="celda-subtotal" data-subtotal="' + ll + '">' + subtotalesTurno[ll] + '</td>';
      }
      filaSubtotal += '<td class="celda-subtotal" data-subtotal="egresados">' + subtotalesTurno.egresados + '</td></tr>';

      tablas +=
        '<div class="grupo-turno">' +
          '<h4 class="grupo-turno__titulo">Turno ' + T.esc(turno) + '</h4>' +
          '<div class="tabla-mod-envoltura"><table class="tabla-mod tabla-mod--densa" data-tabla-captura="' + T.esc(turno) + '">' +
            '<thead><tr>' + encabezados + '</tr></thead><tbody>' + filas + filaSubtotal + '</tbody></table></div>' +
        '</div>';
    }

    return (
      '<section class="tarjeta">' +
        '<div class="seccion__cabeza">' +
          '<h3 class="seccion__titulo">Matrícula por turno y semestre</h3>' +
          '<span class="pill pill--ciclo">Periodo ' + T.esc(T.periodo()) + '</span>' +
        '</div>' +
        '<p class="seccion__ayuda">Cifras absolutas, no porcentajes. La matrícula se toma de datos generales y sirve de denominador. El subtotal de cada turno suma sus semestres; el total del periodo suma ambos turnos. Portabilidades es un subconjunto de Abandonos —cuántos de esos abandonos tuvieron trámite oficial—, no una cifra aparte: nunca puede ser mayor que Abandonos en el mismo semestre.</p>' +
        tablas +
        '<p class="total-general" data-total-captura>' +
          'Total del periodo — Acreditaron todo: <strong data-tc="acreditaronTodas">' + totalesInstitucionales.acreditaronTodas + '</strong>' +
          ' · Promovidos: <strong data-tc="promovidos">' + totalesInstitucionales.promovidos + '</strong>' +
          ' · Abandonos: <strong data-tc="abandonos">' + totalesInstitucionales.abandonos + '</strong>' +
          ' · Portabilidades: <strong data-tc="portabilidades">' + totalesInstitucionales.portabilidades + '</strong>' +
        '</p>' +
      '</section>'
    );
  }

  /* --- Aprobación por asignatura, turno y semestre --- */
  function tarjetaAprobacion() {
    var bloque = bloquePeriodo(T.periodo());
    var semestres = T.semestresDe();
    var asignaturas = T.ASIGNATURAS_MCCB;
    var carreras = T.carrerasActivas();
    var turnos = turnosActivos();
    var dosTurnos = turnos.length === 2;
    var colspanGrupo = 1 + turnos.length * 3 + (dosTurnos ? 1 : 0);
    var tablas = '';

    for (var j = 0; j < semestres.length; j++) {
      var sem = semestres[j];
      var filas = '';
      var notaMalla = '';

      filas += filasAsignaturas(bloque, sem, asignaturas, null, turnos);
      /* Conforme a la malla curricular vigente, las carreras técnicas se
         imparten de 2.º a 6.º semestre: en 1.º no hay materias de carrera
         que evaluar. */
      if (carreras.length && sem !== 1) {
        filas += '<tr class="fila-grupo"><td colspan="' + colspanGrupo + '">Carreras técnicas</td></tr>';
        filas += filasAsignaturas(bloque, sem, carreras, 'carrera', turnos);
      } else if (carreras.length && sem === 1) {
        notaMalla = '<p class="nota-malla">Las carreras técnicas inician en 2.º semestre; conforme a la malla curricular vigente, no se evalúan en 1.º.</p>';
      }

      tablas +=
        '<div class="grupo-turno">' +
          '<h4 class="grupo-turno__titulo">' + sem + '.º semestre</h4>' +
          notaMalla +
          '<div class="tabla-mod-envoltura"><table class="tabla-mod tabla-mod--densa">' +
            '<thead>' + encabezadoAprobacion(turnos, dosTurnos) + '</thead>' +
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
        '<p class="seccion__ayuda">Detalle por asignatura, turno y semestre. Es el insumo más fino para el árbol de problemas: muestra en qué asignatura y turno se concentra la reprobación' + (dosTurnos ? '. La columna Promedio compara el resultado entre ambos turnos' : '') + '. Los inscritos de las asignaturas del tronco común se toman de la matrícula del turno; los de las carreras técnicas, de «Matrícula por carrera técnica» en Datos generales —no toda la matrícula del turno cursa la misma especialidad—. Marca «No aplica» si esa asignatura no corresponde en tu malla curricular.</p>' +
        avisoCarreras +
        tablas +
      '</section>'
    );
  }

  function encabezadoAprobacion(turnos, dosTurnos) {
    var filaSuperior = '<th rowspan="2">Asignatura</th>';
    for (var i = 0; i < turnos.length; i++) filaSuperior += '<th colspan="3">' + T.esc(turnos[i]) + '</th>';
    if (dosTurnos) filaSuperior += '<th rowspan="2">Promedio</th>';

    var filaInferior = '';
    for (var j = 0; j < turnos.length; j++) filaInferior += '<th>Inscritos</th><th>Aprobados</th><th>Aprobación</th>';

    return '<tr>' + filaSuperior + '</tr><tr>' + filaInferior + '</tr>';
  }

  function filasAsignaturas(bloque, sem, lista, tipo, turnos) {
    var dosTurnos = turnos.length === 2;
    var esCarrera = tipo === 'carrera';
    var filas = '';

    for (var i = 0; i < lista.length; i++) {
      var asig = lista[i];
      var celdasTurno = '';
      var porcentajes = [];

      for (var ti = 0; ti < turnos.length; ti++) {
        var turno = turnos[ti];
        var inscritos = esCarrera
          ? matriculaCarreraDe(T.periodo(), turno, asig, sem)
          : matriculaDe(T.periodo(), turno, sem);
        var reg = registroAsignatura(bloque, sem, asig, turno);
        var noAplica = !!reg.noAplica;
        var aprobados = Number(reg.aprobados) || 0;
        var porcentaje = noAplica ? null : pct(aprobados, inscritos);
        porcentajes.push(porcentaje);
        var alerta = (porcentaje !== null && porcentaje < 70) ? ' valor-alerta' : '';

        var celdaAprobados = noAplica
          ? '<span class="valor-na">—</span>'
          : '<input type="number" min="0" inputmode="numeric" data-asig="' + T.esc(asig) + '" data-s="' + sem + '" data-turno="' + T.esc(turno) + '" data-c="aprobados" value="' + aprobados + '">';

        celdasTurno +=
          '<td>' +
            '<select data-asig="' + T.esc(asig) + '" data-s="' + sem + '" data-turno="' + T.esc(turno) + '" data-c="noAplica">' +
              '<option value="no"' + (!noAplica ? ' selected' : '') + '>' + inscritos + ' inscritos</option>' +
              '<option value="si"' + (noAplica ? ' selected' : '') + '>No aplica</option>' +
            '</select>' +
          '</td>' +
          '<td>' + celdaAprobados + '</td>' +
          '<td class="' + (noAplica ? '' : alerta.trim()) + '" data-porcentaje-turno="' + T.esc(turno) + '">' + (noAplica ? '—' : fmt(porcentaje)) + '</td>';
      }

      var celdaPromedio = '';
      if (dosTurnos) {
        var promedio = promediarPorcentajes(porcentajes);
        var alertaProm = (promedio !== null && promedio < 70) ? ' valor-alerta' : '';
        celdaPromedio = '<td class="celda-promedio' + alertaProm + '">' + fmt(promedio) + '</td>';
      }

      var clases = (tipo === 'carrera' ? ' fila-carrera' : '');
      filas += '<tr class="' + clases.trim() + '"><td>' + T.esc(asig) + '</td>' + celdasTurno + celdaPromedio + '</tr>';
    }
    return filas;
  }

  /* Promedio simple entre los turnos que sí aplican para esa asignatura;
     si sólo uno aplica, el promedio es ese único valor. */
  function promediarPorcentajes(porcentajes) {
    var validos = porcentajes.filter(function (v) { return v !== null; });
    if (!validos.length) return null;
    return validos.reduce(function (a, b) { return a + b; }, 0) / validos.length;
  }

  /* --- Percepción estudiantil: resultado de la encuesta de satisfacción
     del periodo completo, por turno —sin desagregar por semestre: ese
     detalle se entrega directamente a cada plantel en retroalimentación,
     no hace falta aquí para el diagnóstico institucional--- */
  function encabezadoPercepcion(turnos, dosTurnos) {
    var filaSuperior = '<th rowspan="2">Indicador</th>';
    for (var i = 0; i < turnos.length; i++) filaSuperior += '<th colspan="2">' + T.esc(turnos[i]) + '</th>';
    if (dosTurnos) filaSuperior += '<th rowspan="2">Promedio</th>';

    var filaInferior = '';
    for (var j = 0; j < turnos.length; j++) filaInferior += '<th>Estudiantes</th><th>%</th>';

    return '<tr>' + filaSuperior + '</tr><tr>' + filaInferior + '</tr>';
  }

  /* Panel "Muestra de la encuesta": visualmente aparte de la tabla de
     indicadores —es el dato que gobierna todos los porcentajes de abajo,
     no un renglón más—. Captura la muestra por turno y expone, ya
     derivados, la muestra total, la matrícula del periodo, la cobertura
     de la muestra sobre esa matrícula y el margen de error estimado. */
  function panelMuestraPercepcion(turnos, muestraReg, matriculaTotal) {
    var muestraTotal = 0;
    var camposCaptura = '';
    for (var i = 0; i < turnos.length; i++) {
      var turno = turnos[i];
      var matriculaTurno = totales(T.periodo(), turno).matricula;
      var valor = Number(muestraReg[turno]) || 0;
      muestraTotal += valor;
      var invalido = (matriculaTurno > 0 && valor > matriculaTurno)
        ? ' class="campo-invalido" title="No puede haber más estudiantes encuestados que la matrícula de ese turno"'
        : '';
      camposCaptura +=
        '<label class="muestra-encuesta__campo">' +
          '<span>Estudiantes encuestados · ' + T.esc(turno) + '</span>' +
          '<input type="number" min="0" inputmode="numeric" data-muestra data-turno="' + T.esc(turno) + '"' + invalido + ' value="' + valor + '">' +
        '</label>';
    }

    var cobertura = matriculaTotal ? pct(muestraTotal, matriculaTotal) : null;
    var margen = margenErrorMuestra(muestraTotal, matriculaTotal);
    var coberturaInvalida = cobertura !== null && cobertura > 100;

    var stats =
      '<div class="muestra-encuesta__stat">' +
        '<span class="muestra-encuesta__valor" data-muestra-total>' + muestraTotal + '</span>' +
        '<span class="muestra-encuesta__rotulo">Muestra total</span>' +
      '</div>' +
      '<div class="muestra-encuesta__stat">' +
        '<span class="muestra-encuesta__valor">' + matriculaTotal + '</span>' +
        '<span class="muestra-encuesta__rotulo">Matrícula del periodo</span>' +
      '</div>' +
      '<div class="muestra-encuesta__stat">' +
        '<span class="muestra-encuesta__valor' + (coberturaInvalida ? ' muestra-encuesta__valor--alerta' : '') + '" data-cobertura>' + fmt(cobertura) + '</span>' +
        '<span class="muestra-encuesta__rotulo">Cobertura de la muestra</span>' +
      '</div>' +
      '<div class="muestra-encuesta__stat">' +
        '<span class="muestra-encuesta__valor" data-margen>' + (margen === null ? '—' : '±' + fmt(margen)) + '</span>' +
        '<span class="muestra-encuesta__rotulo">Margen de error (95% confianza)</span>' +
      '</div>';

    return (
      '<div class="muestra-encuesta">' +
        '<p class="muestra-encuesta__titulo">Muestra de la encuesta</p>' +
        '<p class="muestra-encuesta__ayuda">Estudiantes encuestados este periodo, por turno — es el denominador de los 14 indicadores de abajo. El margen de error asume el escenario más conservador (50/50) para cada pregunta; con una muestra que cubre a toda la matrícula, el margen es 0.</p>' +
        '<div class="muestra-encuesta__grid">' + camposCaptura + '</div>' +
        '<div class="muestra-encuesta__stats">' + stats + '</div>' +
      '</div>'
    );
  }

  function tarjetaPercepcion() {
    var bloque = bloquePeriodo(T.periodo());
    var turnos = turnosActivos();
    var dosTurnos = turnos.length === 2;
    var muestraReg = registroPercepcion(bloque, 'muestra');
    var matriculaTotal = totales(T.periodo(), null).matricula;

    var filas = '';
    for (var i = 0; i < PERCEPCION_CAMPOS.length; i++) {
      var campo = PERCEPCION_CAMPOS[i];
      var reg = registroPercepcion(bloque, campo.llave);
      var celdasTurno = '';
      var porcentajes = [];

      for (var ti = 0; ti < turnos.length; ti++) {
        var turno = turnos[ti];
        var muestraTurno = Number(muestraReg[turno]) || 0;
        var cuenta = Number(reg[turno]) || 0;
        var porcentaje = muestraTurno ? pct(cuenta, muestraTurno) : null;
        porcentajes.push(porcentaje);
        var alerta = esAlertaPercepcion(campo.polaridad, porcentaje) ? ' valor-alerta' : '';
        var invalido = (muestraTurno > 0 && cuenta > muestraTurno)
          ? ' class="campo-invalido" title="No puede haber más estudiantes que el tamaño de la muestra"'
          : '';
        celdasTurno +=
          '<td><input type="number" min="0" inputmode="numeric" data-perc="' + T.esc(campo.llave) +
            '" data-turno="' + T.esc(turno) + '"' + invalido + ' value="' + cuenta + '"></td>' +
          '<td class="' + alerta.trim() + '" data-porcentaje-turno="' + T.esc(turno) + '">' + fmt(porcentaje) + '</td>';
      }

      var celdaPromedio = '';
      if (dosTurnos) {
        var promedio = promediarPorcentajes(porcentajes);
        var alertaProm = esAlertaPercepcion(campo.polaridad, promedio) ? ' valor-alerta' : '';
        celdaPromedio = '<td class="celda-promedio' + alertaProm + '">' + fmt(promedio) + '</td>';
      }

      filas += '<tr data-campo="' + T.esc(campo.llave) + '"><td>' + T.esc(campo.rotulo) + '</td>' + celdasTurno + celdaPromedio + '</tr>';
    }

    var tabla =
      '<div class="tabla-mod-envoltura"><table class="tabla-mod tabla-mod--densa">' +
        '<thead>' + encabezadoPercepcion(turnos, dosTurnos) + '</thead><tbody>' + filas + '</tbody></table></div>';

    return (
      '<section class="tarjeta">' +
        '<div class="seccion__cabeza">' +
          '<h3 class="seccion__titulo">Percepción estudiantil</h3>' +
          '<span class="pill pill--ciclo">Periodo ' + T.esc(T.periodo()) + '</span>' +
        '</div>' +
        '<p class="seccion__ayuda">Resultado de la encuesta de satisfacción aplicada este periodo, sin desagregar por semestre. Por cada indicador, cuántos estudiantes de la muestra lo manifestaron: cifras absolutas, igual que el resto del módulo — el porcentaje se deriva solo' + (dosTurnos ? ', con el promedio entre ambos turnos' : '') + '. En los indicadores de desagrado (y en "considerado abandonar" y "dificultad para aprender") un valor alto enciende la alerta; en el resto —trato, seguridad, utilidad, relación entre asignaturas— la alerta se enciende cuando el valor es bajo.</p>' +
        panelMuestraPercepcion(turnos, muestraReg, matriculaTotal) +
        tabla +
      '</section>'
    );
  }

  /* --- Generaciones concluidas: historial oficial, capturado a mano --- */
  function tarjetaGeneracionesConcluidas() {
    var d = T.datos();
    if (!d.eficiencia) d.eficiencia = { generaciones: [], seguimiento: {} };
    if (!d.eficiencia.generaciones) d.eficiencia.generaciones = [];
    var generaciones = d.eficiencia.generaciones;

    var filas = '';
    for (var i = 0; i < generaciones.length; i++) {
      var g = generaciones[i];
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

    var tabla = generaciones.length
      ? '<div class="tabla-mod-envoltura"><table class="tabla-mod tabla-mod--densa">' +
          '<thead><tr><th>Generación</th><th>Nuevo ingreso a 1.º</th><th>Egresados</th><th>Eficiencia</th><th></th></tr></thead>' +
          '<tbody>' + filas + '</tbody></table></div>'
      : '<p class="nota-suave">Aún no hay generaciones concluidas. Captúralas aquí —incluida la historia anterior al uso de esta herramienta—. Las que arranquen y concluyan mientras el plantel use Temístocles se agregan solas desde «Generación en curso», abajo.</p>';

    return (
      '<section class="tarjeta">' +
        '<h3 class="seccion__titulo">Generaciones concluidas</h3>' +
        '<p class="seccion__ayuda">Eficiencia terminal oficial: egresados en el tiempo reglamentario sobre el nuevo ingreso a 1.º de esa misma generación.</p>' +
        tabla +
        '<div style="margin-top:14px"><button type="button" class="btn btn--linea btn--sm" id="btn-agregar-gen">Agregar generación</button></div>' +
      '</section>'
    );
  }

  /* --- Generación en curso: seguimiento automático, sin captura propia --- */
  function tarjetaGeneracionesEnCurso() {
    var periodos = periodosDeIngresoEnCurso();

    if (!periodos.length) {
      return (
        '<section class="tarjeta">' +
          '<h3 class="seccion__titulo">Generación en curso</h3>' +
          '<p class="nota-suave">En cuanto captures matrícula de 1.er semestre en un periodo non, aquí aparecerá el seguimiento de esa generación —sin que tengas que declararla— hasta que concluya.</p>' +
        '</section>'
      );
    }

    var tarjetas = '';
    for (var i = 0; i < periodos.length; i++) {
      tarjetas += tarjetaUnaGeneracionEnCurso(seguimientoGeneracion(periodos[i]));
    }

    return (
      '<section class="tarjeta">' +
        '<h3 class="seccion__titulo">Generación en curso</h3>' +
        '<p class="seccion__ayuda">Retención proyectada de cada generación que aún no concluye: matrícula del semestre que le toca hoy, entre su ingreso a 1.º. <strong>No es la eficiencia terminal oficial</strong> —es una señal de tendencia, aproximada porque compara semestres y no a los mismos alumnos uno por uno—; se actualiza sola en cada periodo. Cuando una generación llega a 6.º semestre, captura sus egresados para cerrarla: pasa a «Generaciones concluidas» con su eficiencia terminal real.</p>' +
        '<div class="generaciones-en-curso">' + tarjetas + '</div>' +
      '</section>'
    );
  }

  function tarjetaUnaGeneracionEnCurso(s) {
    var notaIngreso = s.ajustado
      ? 'Ajustado a mano · automático: ' + s.ingresoAuto
      : 'Tomado de la matrícula de ' + T.esc(s.periodoIngreso);

    var retencionTexto = fmt(s.retencion);
    var baja = (s.retencion !== null && s.retencion < 70) ? ' generacion-curso--baja' : '';

    var bloqueCierre = s.listaParaCerrar
      ? '<p class="nota-suave nota-suave--dorada">Esta generación ya llegó a 6.º semestre. Captura sus egresados para cerrarla.</p>' +
        '<label class="campo-mod" style="margin-top:8px">' +
          '<span>Egresados (cierra la generación)</span>' +
          '<input type="number" min="0" inputmode="numeric" data-cerrar-gen="' + T.esc(s.periodoIngreso) + '" placeholder="0">' +
        '</label>'
      : '';

    return (
      '<div class="generacion-curso' + baja + '">' +
        '<div class="generacion-curso__cabeza">' +
          '<p class="generacion-curso__titulo">Generación ' + T.esc(s.etiqueta) + '</p>' +
          '<span class="generacion-curso__semestre">' + s.semestre + '.º de 6.º</span>' +
        '</div>' +
        '<label class="campo-mod">' +
          '<span>Ingreso a 1.º</span>' +
          '<input type="number" min="0" inputmode="numeric" data-ingreso-gen="' + T.esc(s.periodoIngreso) + '" value="' + s.ingreso + '">' +
        '</label>' +
        '<p class="generacion-curso__nota">' + notaIngreso + '</p>' +
        '<p class="generacion-curso__retencion">Retención proyectada <strong>' + retencionTexto + '</strong></p>' +
        bloqueCierre +
      '</div>'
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

    var checklistIndicadores = '', checklistMatricula = '';
    for (var s = 0; s < SERIES_DISPONIBLES.length; s++) {
      var serie = SERIES_DISPONIBLES[s];
      var marcado = seriesSeleccionadas.indexOf(serie.clave) !== -1;
      var chip =
        '<label class="opcion-check opcion-check--mini' + (marcado ? ' marcado' : '') + '">' +
          '<input type="checkbox" data-serie="' + serie.clave + '"' + (marcado ? ' checked' : '') + '>' +
          '<span>' + T.esc(serie.rotulo) + '</span>' +
        '</label>';
      if (serie.clave === 'matricula') checklistMatricula = chip; else checklistIndicadores += chip;
    }

    var lineasPct = construirLineas(seriesSeleccionadas.filter(function (c) { return c !== 'matricula'; }), periodos);
    var lineasConteo = seriesSeleccionadas.indexOf('matricula') !== -1 ? construirLineasMatricula(periodos) : [];

    var cuerpo = '';
    if (lineasPct.length) cuerpo += construirGrafica('pct', 'Indicadores (%)', lineasPct, periodos, 'porcentaje');
    if (lineasConteo.length) cuerpo += construirGrafica('matricula', 'Matrícula', lineasConteo, periodos, 'conteo');
    if (!lineasPct.length && !lineasConteo.length) {
      cuerpo = '<p class="nota-suave">Selecciona al menos un indicador de la lista para graficarlo.</p>';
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
        '<p class="seccion__ayuda">Los indicadores comparten una sola gráfica, para poder relacionar sus fluctuaciones. La matrícula se muestra aparte: es un conteo, no un porcentaje, y mezclarla en el mismo eje distorsionaría ambas lecturas.</p>' +
        '<p class="grafica-grupo__rotulo">Indicadores</p>' +
        '<div class="opciones-check">' + checklistIndicadores + '</div>' +
        '<p class="grafica-grupo__rotulo">Matrícula</p>' +
        '<div class="opciones-check">' + checklistMatricula + '</div>' +
        '<div class="graficas-combinadas">' + cuerpo + '</div>' +
      '</section>'
    );
  }

  /* Arma las líneas del gráfico combinado de indicadores (%): un color por
     indicador (identidad), y cuando la vista es "por turno", el turno se
     codifica con el trazo (sólido/discontinuo) en vez de un segundo color,
     para no rebasar el presupuesto de cuatro tintas categóricas. */
  function construirLineas(claves, periodos) {
    var lineas = [];
    for (var i = 0; i < claves.length; i++) {
      var clave = claves[i];
      var def = SERIES_DISPONIBLES.filter(function (s) { return s.clave === clave; })[0];
      if (!def) continue;
      var color = COLORES_INDICADOR[clave];

      if (vistaGrafica === 'turno') {
        var turnos = turnosActivos();
        for (var j = 0; j < turnos.length; j++) {
          lineas.push({
            id: clave + '-' + turnos[j],
            nombre: def.rotulo + ' · ' + turnos[j],
            color: color,
            dash: j === 0 ? 'none' : '5,4',
            puntos: periodos.map(function (p) { return valorSerie(clave, p, turnos[j]); })
          });
        }
      } else {
        lineas.push({
          id: clave,
          nombre: def.rotulo,
          color: color,
          dash: 'none',
          puntos: periodos.map(function (p) { return valorSerie(clave, p, null); })
        });
      }
    }
    return lineas;
  }

  /* La matrícula es la única serie de su gráfica, así que el turno sí
     puede llevar color propio (verde/dorado), sin exceder el presupuesto. */
  function construirLineasMatricula(periodos) {
    if (vistaGrafica === 'turno') {
      var turnos = turnosActivos();
      return turnos.map(function (t, idx) {
        return {
          id: 'matricula-' + t,
          nombre: 'Matrícula · ' + t,
          color: COLORES_TURNO_MATRICULA[idx % COLORES_TURNO_MATRICULA.length],
          dash: 'none',
          puntos: periodos.map(function (p) { return valorSerie('matricula', p, t); })
        };
      });
    }
    return [{
      id: 'matricula',
      nombre: 'Matrícula institucional',
      color: COLOR_APROBACION,
      dash: 'none',
      puntos: periodos.map(function (p) { return valorSerie('matricula', p, null); })
    }];
  }

  /* Gráfica de líneas en SVG, sin dependencias externas, imprimible.
     Construye una gráfica combinada (varias líneas comparten un eje) más
     su capa de interacción (cruce + tarjeta emergente) y su vista de
     tabla — nunca la única forma de leer el valor. */
  function construirGrafica(idBase, titulo, lineas, periodos, tipo) {
    var esConteo = tipo === 'conteo';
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

    var W = 620, H = 220, mx = 46, md = 16, my = 14, bandaX = 30;
    var alto = H - my - bandaX, ancho = W - mx - md;
    var paso = periodos.length > 1 ? ancho / (periodos.length - 1) : 0;

    function x(i) { return mx + paso * i; }
    function y(v) { return my + alto - (Math.max(0, Math.min(maxEscala, v)) / maxEscala) * alto; }

    var rejilla = '';
    var pasoRejilla = maxEscala / 4;
    for (var g = 0; g <= maxEscala + 0.001; g += pasoRejilla) {
      rejilla += '<line class="grafica-rejilla" x1="' + mx + '" y1="' + y(g) + '" x2="' + (W - md) + '" y2="' + y(g) + '"/>' +
                 '<text class="grafica-eje-y" x="' + (mx - 8) + '" y="' + (y(g) + 3.5) + '" text-anchor="end">' + Math.round(g) + (esConteo ? '' : '%') + '</text>';
    }

    var etiquetasX = '';
    for (var e = 0; e < periodos.length; e++) {
      etiquetasX += '<text class="grafica-eje-x" x="' + x(e) + '" y="' + (H - 10) + '" text-anchor="middle">' + T.esc(periodos[e]) + '</text>';
    }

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
        puntos += '<circle class="grafica-punto" cx="' + x(k) + '" cy="' + y(v) + '" r="3.2" fill="' + ln.color + '" stroke="#fff" stroke-width="1.5"/>';
      }
      if (d) {
        trazos += '<path class="grafica-linea" d="' + d + '" stroke="' + ln.color + '" stroke-dasharray="' + ln.dash + '"/>' + puntos;
      }
    }

    var idSvg = 'svg-' + idBase;
    cacheGraficas[idBase] = {
      periodos: periodos, lineas: lineas, esConteo: esConteo,
      geom: { mx: mx, my: my, alto: alto, paso: paso }
    };

    var conTurno = lineas.some(function (l) { return l.dash && l.dash !== 'none'; });
    var leyenda = conTurno ? '<span class="leyenda__nota">— sólido / – – discontinuo = turno</span>' : '';
    for (var m = 0; m < lineas.length; m++) {
      leyenda += '<span class="leyenda__item"><i class="leyenda__linea" style="background:' + lineas[m].color + '"></i>' + T.esc(lineas[m].nombre) + '</span>';
    }

    var encabezadoTabla = '<th>Serie</th>';
    for (var ph = 0; ph < periodos.length; ph++) encabezadoTabla += '<th>' + T.esc(periodos[ph]) + '</th>';
    var filasTabla = '';
    for (var t = 0; t < lineas.length; t++) {
      filasTabla += '<tr><td>' + T.esc(lineas[t].nombre) + '</td>';
      for (var pi2 = 0; pi2 < periodos.length; pi2++) {
        var val = lineas[t].puntos[pi2];
        var vacio = (val === null || val === undefined || isNaN(val));
        filasTabla += '<td>' + (vacio ? '—' : (esConteo ? Math.round(val) : val.toFixed(1) + '%')) + '</td>';
      }
      filasTabla += '</tr>';
    }

    return (
      '<div class="grafica-combinada">' +
        '<div class="grafica-combinada__cabeza">' +
          '<h4 class="grafica-combinada__titulo">' + T.esc(titulo) + '</h4>' +
          '<button type="button" class="enlace-tabla" data-toggle-tabla="' + idBase + '">Ver como tabla</button>' +
        '</div>' +
        '<div class="grafica-lienzo" data-lienzo="' + idBase + '">' +
          '<svg id="' + idSvg + '" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + T.esc(titulo) + '">' +
            rejilla + etiquetasX + trazos +
            '<line class="grafica-cruce" data-cruce="' + idBase + '" x1="0" y1="' + my + '" x2="0" y2="' + (my + alto) + '" hidden></line>' +
            '<rect class="grafica-overlay" data-overlay="' + idBase + '" x="' + mx + '" y="' + my + '" width="' + ancho + '" height="' + alto + '" fill="transparent"></rect>' +
          '</svg>' +
          '<div class="grafica-tooltip" data-tooltip="' + idBase + '" hidden></div>' +
        '</div>' +
        '<div class="leyenda">' + leyenda + '</div>' +
        '<div class="tabla-mod-envoltura tabla-datos-grafica" data-tabla="' + idBase + '" hidden>' +
          '<table class="tabla-mod tabla-mod--densa"><thead><tr>' + encabezadoTabla + '</tr></thead><tbody>' + filasTabla + '</tbody></table>' +
        '</div>' +
      '</div>'
    );
  }

  /* Cruce + tarjeta emergente: sustituye el <title> nativo del navegador
     (feo, negro, sin estilo) por una interacción propia, consistente con
     el resto de la interfaz. */
  function activarInteraccionGraficas(host) {
    host.querySelectorAll('[data-overlay]').forEach(function (rect) {
      var idBase = rect.getAttribute('data-overlay');
      var cache = cacheGraficas[idBase];
      if (!cache) return;

      var svg = rect.ownerSVGElement;
      var cruce = svg.querySelector('[data-cruce="' + idBase + '"]');
      var tooltip = host.querySelector('[data-tooltip="' + idBase + '"]');
      var contenedor = rect.closest('.grafica-lienzo');

      function indicePuntero(evt) {
        var pt = svg.createSVGPoint();
        pt.x = evt.clientX; pt.y = evt.clientY;
        var loc = pt.matrixTransform(svg.getScreenCTM().inverse());
        var i = Math.round((loc.x - cache.geom.mx) / (cache.geom.paso || 1));
        return Math.max(0, Math.min(cache.periodos.length - 1, i));
      }

      function mostrar(evt) {
        var i = indicePuntero(evt);
        var xi = cache.geom.mx + cache.geom.paso * i;
        cruce.setAttribute('x1', xi);
        cruce.setAttribute('x2', xi);
        cruce.hidden = false;

        var filas = '';
        cache.lineas.forEach(function (ln) {
          var v = ln.puntos[i];
          var vacio = (v === null || v === undefined || isNaN(v));
          var txt = vacio ? '—' : (cache.esConteo ? Math.round(v) : v.toFixed(1) + '%');
          filas +=
            '<div class="grafica-tooltip__fila">' +
              '<span class="grafica-tooltip__clave"><i style="background:' + ln.color + '"></i>' + ln.nombre + '</span>' +
              '<strong>' + txt + '</strong>' +
            '</div>';
        });
        tooltip.innerHTML = '<p class="grafica-tooltip__periodo">' + cache.periodos[i] + '</p>' + filas;
        tooltip.hidden = false;

        var cajaContenedor = contenedor.getBoundingClientRect();
        var izq = evt.clientX - cajaContenedor.left + 14;
        var arr = evt.clientY - cajaContenedor.top - 12;
        if (izq + tooltip.offsetWidth > cajaContenedor.width) izq = evt.clientX - cajaContenedor.left - tooltip.offsetWidth - 14;
        tooltip.style.left = Math.max(0, izq) + 'px';
        tooltip.style.top = Math.max(0, arr) + 'px';
      }

      function ocultar() { cruce.hidden = true; tooltip.hidden = true; }

      rect.addEventListener('pointermove', mostrar);
      rect.addEventListener('pointerleave', ocultar);
    });

    /* Alterna entre la gráfica y su tabla de datos equivalente: ninguna
       gráfica es la única forma de leer sus valores. */
    host.querySelectorAll('[data-toggle-tabla]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idBase = btn.getAttribute('data-toggle-tabla');
        var contenedor = btn.closest('.grafica-combinada');
        var lienzo = contenedor.querySelector('[data-lienzo="' + idBase + '"]');
        var leyenda = contenedor.querySelector('.leyenda');
        var tabla = contenedor.querySelector('[data-tabla="' + idBase + '"]');
        var mostrarTabla = tabla.hidden;
        tabla.hidden = !mostrarTabla;
        lienzo.hidden = mostrarTabla;
        leyenda.hidden = mostrarTabla;
        btn.textContent = mostrarTabla ? 'Ver como gráfica' : 'Ver como tabla';
      });
    });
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
        refrescarSubtotalesCaptura(host);
        validarPortabilidad(el.closest('tr'));
      });
    });

    /* Aprobación por asignatura y turno: aprobados se escribe con
       retraso; el selector "No aplica" cambia la forma del renglón, así
       que rerenderiza. */
    host.querySelectorAll('input[data-asig]').forEach(function (el) {
      el.addEventListener('input', function () {
        var reg = registroAsignatura(bloque, el.getAttribute('data-s'), el.getAttribute('data-asig'), el.getAttribute('data-turno'));
        reg.aprobados = Math.max(0, Number(el.value) || 0);
        alEditar();
        refrescarCeldaAprobacion(el);
      });
    });
    host.querySelectorAll('select[data-asig]').forEach(function (el) {
      el.addEventListener('change', function () {
        var reg = registroAsignatura(bloque, el.getAttribute('data-s'), el.getAttribute('data-asig'), el.getAttribute('data-turno'));
        reg.noAplica = el.value === 'si';
        if (reg.noAplica) reg.aprobados = 0;
        alEditarAhora();
        rerenderizar(host);
      });
    });

    /* Percepción estudiantil: se captura la muestra (panel aparte) y, por
       indicador, cuántos estudiantes de esa muestra lo manifestaron —el
       porcentaje se deriva—. La muestra es compartida por los 14
       indicadores del turno, así que editarla recalcula tanto sus propias
       estadísticas (cobertura, margen de error) como la tabla completa;
       sin rerenderizar, para no perder el foco mientras se escribe. */
    host.querySelectorAll('[data-muestra]').forEach(function (el) {
      el.addEventListener('input', function () {
        var muestraReg = registroPercepcion(bloque, 'muestra');
        muestraReg[el.getAttribute('data-turno')] = Math.max(0, Number(el.value) || 0);
        alEditar();
        refrescarPanelMuestra(el);
        refrescarTablaPercepcion(el);
      });
    });

    host.querySelectorAll('[data-perc]').forEach(function (el) {
      el.addEventListener('input', function () {
        var reg = registroPercepcion(bloque, el.getAttribute('data-perc'));
        reg[el.getAttribute('data-turno')] = Math.max(0, Number(el.value) || 0);
        alEditar();
        refrescarTablaPercepcion(el);
      });
    });

    /* Generaciones concluidas. */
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

    /* Generación en curso: ajustar a mano el ingreso a 1.º —por defecto es
       automático—. Se usa 'change' (no 'input') para no rehacer el
       cálculo a medio escribir. */
    host.querySelectorAll('[data-ingreso-gen]').forEach(function (el) {
      el.addEventListener('change', function () {
        var periodoIngreso = el.getAttribute('data-ingreso-gen');
        var eficiencia = T.datos().eficiencia;
        if (!eficiencia.seguimiento) eficiencia.seguimiento = {};
        if (!eficiencia.seguimiento[periodoIngreso]) eficiencia.seguimiento[periodoIngreso] = {};
        var valor = Math.max(0, Number(el.value) || 0);
        var ingresoAuto = matriculaDeSemestreInstitucional(periodoIngreso, 1);
        eficiencia.seguimiento[periodoIngreso].ingresoManual = (valor === ingresoAuto) ? null : valor;
        alEditarAhora();
        rerenderizar(host);
      });
    });

    /* Generación en curso: capturar egresados la cierra —se convierte en
       una generación concluida y desaparece de "en curso"—. 'change', no
       'input': con 'input' se cerraría al teclear el primer dígito. */
    host.querySelectorAll('[data-cerrar-gen]').forEach(function (el) {
      el.addEventListener('change', function () {
        var periodoIngreso = el.getAttribute('data-cerrar-gen');
        var valor = Math.max(0, Number(el.value) || 0);
        if (!valor) return;
        var s = seguimientoGeneracion(periodoIngreso);
        var eficiencia = T.datos().eficiencia;
        eficiencia.generaciones.push({ etiqueta: s.etiqueta, ingreso: s.ingreso, egresados: valor, periodoIngreso: periodoIngreso });
        if (eficiencia.seguimiento) delete eficiencia.seguimiento[periodoIngreso];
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

    activarInteraccionGraficas(host);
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

  /* Portabilidades es un subconjunto de abandonos, no una categoría
     aparte: marca el campo si el valor recién escrito rompe esa relación,
     a partir de lo que hay ahora mismo en el renglón. */
  function validarPortabilidad(fila) {
    var abandonosInput = fila.querySelector('input[data-c="abandonos"]');
    var portabilidadesInput = fila.querySelector('input[data-c="portabilidades"]');
    if (!abandonosInput || !portabilidadesInput) return;
    var invalido = (Number(portabilidadesInput.value) || 0) > (Number(abandonosInput.value) || 0);
    portabilidadesInput.classList.toggle('campo-invalido', invalido);
    portabilidadesInput.title = invalido ? 'No puede haber más portabilidades que abandonos en el mismo semestre' : '';
  }

  /* Recalcula, a partir de lo que hay ahora mismo en pantalla, el
     subtotal de cada tabla de turno y el total institucional del periodo,
     sin reconstruir el formulario ni perder el foco. */
  function refrescarSubtotalesCaptura(host) {
    var totalesInstitucionales = { acreditaronTodas: 0, promovidos: 0, abandonos: 0, portabilidades: 0 };

    host.querySelectorAll('[data-tabla-captura]').forEach(function (tabla) {
      var subtotales = { matricula: 0, acreditaronTodas: 0, promovidos: 0, abandonos: 0, portabilidades: 0, egresados: 0 };
      tabla.querySelectorAll('tbody tr:not(.fila-subtotal)').forEach(function (fila) {
        var celdaMatricula = fila.querySelector('.celda-matricula');
        if (celdaMatricula) subtotales.matricula += Number(celdaMatricula.textContent) || 0;
        for (var i = 0; i < CAMPOS_TURNO.length; i++) {
          var llave = CAMPOS_TURNO[i].llave;
          var input = fila.querySelector('input[data-c="' + llave + '"]');
          if (input) subtotales[llave] += Number(input.value) || 0;
        }
        var inputEgresados = fila.querySelector('input[data-c="egresados"]');
        if (inputEgresados) subtotales.egresados += Number(inputEgresados.value) || 0;
      });

      var filaSub = tabla.querySelector('.fila-subtotal');
      if (filaSub) {
        ['matricula', 'acreditaronTodas', 'promovidos', 'abandonos', 'portabilidades', 'egresados'].forEach(function (llave) {
          var celda = filaSub.querySelector('[data-subtotal="' + llave + '"]');
          if (celda) celda.textContent = subtotales[llave];
        });
      }

      totalesInstitucionales.acreditaronTodas += subtotales.acreditaronTodas;
      totalesInstitucionales.promovidos += subtotales.promovidos;
      totalesInstitucionales.abandonos += subtotales.abandonos;
      totalesInstitucionales.portabilidades += subtotales.portabilidades;
    });

    var resumen = host.querySelector('[data-total-captura]');
    if (resumen) {
      ['acreditaronTodas', 'promovidos', 'abandonos', 'portabilidades'].forEach(function (llave) {
        var el = resumen.querySelector('[data-tc="' + llave + '"]');
        if (el) el.textContent = totalesInstitucionales[llave];
      });
    }
  }

  function refrescarCeldaAprobacion(el) {
    var sem = el.getAttribute('data-s');
    var asig = el.getAttribute('data-asig');
    var turno = el.getAttribute('data-turno');
    var bloque = bloquePeriodo(T.periodo());
    var fila = el.closest('tr');
    var esCarrera = T.carrerasActivas().indexOf(asig) !== -1;

    function inscritosDe(t) {
      return esCarrera ? matriculaCarreraDe(T.periodo(), t, asig, sem) : matriculaDe(T.periodo(), t, sem);
    }

    var reg = registroAsignatura(bloque, sem, asig, turno);
    var valor = reg.noAplica ? null : pct(Number(reg.aprobados) || 0, inscritosDe(turno));

    var celda = fila.querySelector('[data-porcentaje-turno="' + turno + '"]');
    if (celda) {
      celda.textContent = reg.noAplica ? '—' : fmt(valor);
      celda.className = (valor !== null && valor < 70) ? 'valor-alerta' : '';
    }

    var celdaProm = fila.querySelector('.celda-promedio');
    if (celdaProm) {
      var turnos = turnosActivos();
      var porcentajes = turnos.map(function (t) {
        var r = registroAsignatura(bloque, sem, asig, t);
        if (r.noAplica) return null;
        return pct(Number(r.aprobados) || 0, inscritosDe(t));
      });
      var promedio = promediarPorcentajes(porcentajes);
      celdaProm.textContent = fmt(promedio);
      celdaProm.className = 'celda-promedio' + ((promedio !== null && promedio < 70) ? ' valor-alerta' : '');
    }
  }

  /* Recalcula la tabla de percepción: la muestra (panel aparte) es
     compartida por los 14 indicadores de ese turno, así que tocarla —o
     tocar la cuenta de un indicador— puede cambiar el % de una o todas
     las filas. Sin rerenderizar, para no perder el foco mientras se
     escribe. */
  function refrescarTablaPercepcion(el) {
    var tarjeta = el.closest('.tarjeta');
    var tabla = tarjeta && tarjeta.querySelector('table');
    if (!tabla) return;
    var turnos = turnosActivos();

    function muestraDe(t) {
      var input = tarjeta.querySelector('input[data-muestra][data-turno="' + t + '"]');
      return input ? (Number(input.value) || 0) : 0;
    }

    tabla.querySelectorAll('tr[data-campo]').forEach(function (fila) {
      var campo = PERCEPCION_CAMPOS.filter(function (c) { return c.llave === fila.getAttribute('data-campo'); })[0];
      if (!campo) return;

      var porcentajes = turnos.map(function (t) {
        var input = fila.querySelector('input[data-turno="' + t + '"]');
        var muestra = muestraDe(t);
        var cuenta = input ? (Number(input.value) || 0) : 0;

        if (input) {
          var invalido = muestra > 0 && cuenta > muestra;
          input.classList.toggle('campo-invalido', invalido);
          input.title = invalido ? 'No puede haber más estudiantes que el tamaño de la muestra' : '';
        }

        var porcentaje = muestra ? pct(cuenta, muestra) : null;
        var celdaPct = fila.querySelector('[data-porcentaje-turno="' + t + '"]');
        if (celdaPct) {
          celdaPct.textContent = fmt(porcentaje);
          celdaPct.className = esAlertaPercepcion(campo.polaridad, porcentaje) ? 'valor-alerta' : '';
        }
        return porcentaje;
      });

      var celdaProm = fila.querySelector('.celda-promedio');
      if (celdaProm) {
        var promedio = promediarPorcentajes(porcentajes);
        celdaProm.textContent = fmt(promedio);
        celdaProm.className = 'celda-promedio' + (esAlertaPercepcion(campo.polaridad, promedio) ? ' valor-alerta' : '');
      }
    });
  }

  /* Recalcula las estadísticas derivadas del panel "Muestra de la
     encuesta" (muestra total, cobertura, margen de error) y valida cada
     campo de muestra contra la matrícula de su turno. Sin rerenderizar. */
  function refrescarPanelMuestra(el) {
    var panel = el.closest('.muestra-encuesta');
    if (!panel) return;
    var turnos = turnosActivos();
    var matriculaTotal = totales(T.periodo(), null).matricula;
    var muestraTotal = 0;

    turnos.forEach(function (t) {
      var input = panel.querySelector('input[data-muestra][data-turno="' + t + '"]');
      if (!input) return;
      var valor = Number(input.value) || 0;
      muestraTotal += valor;
      var matriculaTurno = totales(T.periodo(), t).matricula;
      var invalido = matriculaTurno > 0 && valor > matriculaTurno;
      input.classList.toggle('campo-invalido', invalido);
      input.title = invalido ? 'No puede haber más estudiantes encuestados que la matrícula de ese turno' : '';
    });

    var cobertura = matriculaTotal ? pct(muestraTotal, matriculaTotal) : null;
    var margen = margenErrorMuestra(muestraTotal, matriculaTotal);

    var elMuestraTotal = panel.querySelector('[data-muestra-total]');
    if (elMuestraTotal) elMuestraTotal.textContent = muestraTotal;

    var elCobertura = panel.querySelector('[data-cobertura]');
    if (elCobertura) {
      elCobertura.textContent = fmt(cobertura);
      elCobertura.className = 'muestra-encuesta__valor' + (cobertura !== null && cobertura > 100 ? ' muestra-encuesta__valor--alerta' : '');
    }

    var elMargen = panel.querySelector('[data-margen]');
    if (elMargen) elMargen.textContent = margen === null ? '—' : '±' + fmt(margen);
  }

  function rerenderizar(host) {
    host.innerHTML = plantilla();
    vincular(host);
  }

  /* ---------------------------------------------------------------------
     Señales del diagnóstico
     Lo que este módulo ya sabe, enunciado en frases que el árbol de
     problemas (fase 4) puede insertar como causa o efecto. Vive aquí y no
     allá porque es lógica de indicadores; el árbol sólo la consume.

     Sólo se marcan en alerta los indicadores que YA tienen un umbral
     establecido en la herramienta —aprobación (70), percepción (según su
     polaridad) y crecimiento negativo—. Abandono y portabilidad se
     ofrecen como cifra de contexto, sin juzgarlas: no existe un umbral
     oficial acordado para ellas y no corresponde inventarlo aquí.
     --------------------------------------------------------------------- */
  /* Un campo sin capturar vale 0 en los cálculos, y ese 0 se vería aquí
     como un resultado catastrófico —"Seguridad interior: 0.0%"— cuando en
     realidad nadie respondió esa pregunta. Un árbol de problemas
     construido sobre casillas vacías es peor que uno sin evidencia, así
     que toda señal exige que su cifra haya sido capturada de verdad. */
  function fueCapturado(valor) {
    return valor !== undefined && valor !== null && valor !== '';
  }

  function hayCapturaEnTurnos(bloque, periodo, llave) {
    var turnos = turnosActivos();
    var semestres = T.semestresDe(periodo);
    for (var i = 0; i < turnos.length; i++) {
      for (var j = 0; j < semestres.length; j++) {
        var reg = (bloque.turnos[turnos[i]] && bloque.turnos[turnos[i]][semestres[j]]) || {};
        if (fueCapturado(reg[llave])) return true;
      }
    }
    return false;
  }

  function senalesDiagnostico() {
    var turnos = turnosActivos();
    if (!turnos.length) return [];

    var periodo = T.periodo();
    var ind = indicadoresDe(periodo, null);
    var bloqueBase = bloquePeriodo(periodo);
    var senales = [];

    function agregar(texto, alerta) { senales.push({ texto: texto, alerta: !!alerta }); }
    function conCaptura(llave) { return hayCapturaEnTurnos(bloqueBase, periodo, llave); }

    if (ind.aprobacion !== null && conCaptura('acreditaronTodas')) {
      agregar('Aprobación general de ' + fmt(ind.aprobacion), ind.aprobacion < UMBRAL_ALERTA_BAJO);
    }
    if (ind.promocion !== null && conCaptura('promovidos')) {
      agregar('Promoción de ' + fmt(ind.promocion), ind.promocion < UMBRAL_ALERTA_BAJO);
    }
    if (ind.abandono !== null && conCaptura('abandonos')) {
      agregar('Abandono escolar de ' + fmt(ind.abandono), false);
    }
    if (ind.portabilidad !== null && conCaptura('portabilidades')) {
      agregar('Abandono por portabilidad de ' + fmt(ind.portabilidad), false);
    }
    /* El crecimiento no requiere captura propia: se deriva de la
       matrícula ya registrada en datos generales. */
    if (ind.crecimiento !== null) agregar('Crecimiento de matrícula de ' + fmt(ind.crecimiento), ind.crecimiento < 0);

    /* Aprobación por asignatura: se listan las más bajas, que son el
       insumo más fino del árbol. Lectura sin crear registros. */
    var bloque = bloquePeriodo(periodo);
    var carreras = T.carrerasActivas();
    var semestres = T.semestresDe(periodo);
    var bajas = [];

    for (var s = 0; s < semestres.length; s++) {
      var sem = semestres[s];
      var lista = T.ASIGNATURAS_MCCB.concat(sem === 1 ? [] : carreras);
      for (var a = 0; a < lista.length; a++) {
        var asig = lista[a];
        var esCarrera = carreras.indexOf(asig) !== -1;
        for (var t = 0; t < turnos.length; t++) {
          var reg = (bloque.aprobacion[sem] && bloque.aprobacion[sem][asig] && bloque.aprobacion[sem][asig][turnos[t]]) || {};
          if (reg.noAplica || !fueCapturado(reg.aprobados)) continue;
          var inscritos = esCarrera
            ? matriculaCarreraDe(periodo, turnos[t], asig, sem)
            : matriculaDe(periodo, turnos[t], sem);
          if (!inscritos) continue;
          var valor = pct(Number(reg.aprobados) || 0, inscritos);
          if (valor !== null && valor < UMBRAL_ALERTA_BAJO) {
            bajas.push({ valor: valor, texto: 'Aprobación de ' + fmt(valor) + ' en ' + asig + ' · ' + sem + '.º · ' + turnos[t] });
          }
        }
      }
    }
    bajas.sort(function (x, y) { return x.valor - y.valor; });
    for (var b = 0; b < Math.min(bajas.length, 5); b++) agregar(bajas[b].texto, true);

    /* Percepción estudiantil: promedio entre turnos de cada campo que
       haya quedado en alerta según su propia polaridad. */
    var muestraReg = bloque.percepcion.muestra || {};
    for (var c = 0; c < PERCEPCION_CAMPOS.length; c++) {
      var campo = PERCEPCION_CAMPOS[c];
      var cuentas = bloque.percepcion[campo.llave] || {};
      /* Sólo promedia los turnos donde ese campo sí se respondió: un
         campo en blanco no es un 0% de satisfacción. */
      var porcentajes = turnos.map(function (turno) {
        var muestra = Number(muestraReg[turno]) || 0;
        if (!muestra || !fueCapturado(cuentas[turno])) return null;
        return pct(Number(cuentas[turno]) || 0, muestra);
      });
      var promedio = promediarPorcentajes(porcentajes);
      if (promedio !== null && esAlertaPercepcion(campo.polaridad, promedio)) {
        agregar(campo.rotulo + ': ' + fmt(promedio), true);
      }
    }

    return senales;
  }

  /* ---------------------------------------------------------------------
     Catálogo de indicadores medibles
     Lo consume la matriz de estrategias (fase 6) para ofrecer un
     "indicador de seguimiento" y llenar con él la LÍNEA BASE: una meta sin
     línea base no se puede anclar —"llegar a 80%" no dice nada si no se
     sabe que hoy se está en 58.6%—.

     El catálogo es fijo aunque el plantel no haya capturado todavía: el
     indicador existe igual y su valor viene nulo, para que la matriz deje
     la base en blanco y se escriba a mano. Lo que NO se hace es devolver
     cero como si fuera una medición (ver `fueCapturado`).
     --------------------------------------------------------------------- */
  function promedioCapturado(valores) {
    return promediarPorcentajes(valores.filter(function (v) { return v !== null; }));
  }

  function catalogoIndicadores() {
    var periodo = T.periodo();
    var turnos = turnosActivos();
    var bloque = bloquePeriodo(periodo);
    var ind = indicadoresDe(periodo, null);

    function opcion(clave, rotulo, valor, unidad) {
      return { clave: clave, rotulo: rotulo, valor: (valor === undefined ? null : valor), unidad: unidad || '%' };
    }

    var grupos = [];

    grupos.push({ grupo: 'Desempeño del periodo', opciones: [
      opcion('aprobacion',   'Aprobación general',        hayCapturaEnTurnos(bloque, periodo, 'acreditaronTodas') ? ind.aprobacion : null),
      opcion('promocion',    'Promoción',                 hayCapturaEnTurnos(bloque, periodo, 'promovidos') ? ind.promocion : null),
      opcion('abandono',     'Abandono escolar',          hayCapturaEnTurnos(bloque, periodo, 'abandonos') ? ind.abandono : null),
      opcion('portabilidad', 'Abandono por portabilidad', hayCapturaEnTurnos(bloque, periodo, 'portabilidades') ? ind.portabilidad : null),
      opcion('crecimiento',  'Crecimiento de matrícula',  ind.crecimiento)
    ]});

    /* Aprobación por asignatura: promedio de los turnos y semestres que sí
       se capturaron; es el nivel más fino al que suele apuntar una
       estrategia. */
    var asignaturas = T.ASIGNATURAS_MCCB.concat(T.carrerasActivas());
    var carreras = T.carrerasActivas();
    var semestres = T.semestresDe(periodo);
    var opcionesAsig = [];

    for (var a = 0; a < asignaturas.length; a++) {
      var asig = asignaturas[a];
      var esCarrera = carreras.indexOf(asig) !== -1;
      var medidas = [];
      for (var s = 0; s < semestres.length; s++) {
        for (var t = 0; t < turnos.length; t++) {
          var reg = (bloque.aprobacion[semestres[s]] && bloque.aprobacion[semestres[s]][asig] &&
                     bloque.aprobacion[semestres[s]][asig][turnos[t]]) || {};
          if (reg.noAplica || !fueCapturado(reg.aprobados)) continue;
          var inscritos = esCarrera
            ? matriculaCarreraDe(periodo, turnos[t], asig, semestres[s])
            : matriculaDe(periodo, turnos[t], semestres[s]);
          if (!inscritos) continue;
          medidas.push(pct(Number(reg.aprobados) || 0, inscritos));
        }
      }
      opcionesAsig.push(opcion('asignatura:' + asig, 'Aprobación en ' + asig, promedioCapturado(medidas)));
    }
    if (opcionesAsig.length) grupos.push({ grupo: 'Aprobación por asignatura', opciones: opcionesAsig });

    /* Percepción estudiantil: promedio entre turnos de lo respondido. */
    var muestraReg = bloque.percepcion.muestra || {};
    var opcionesPerc = PERCEPCION_CAMPOS.map(function (campo) {
      var cuentas = bloque.percepcion[campo.llave] || {};
      var porcentajes = turnos.map(function (turno) {
        var muestra = Number(muestraReg[turno]) || 0;
        if (!muestra || !fueCapturado(cuentas[turno])) return null;
        return pct(Number(cuentas[turno]) || 0, muestra);
      });
      return opcion('percepcion:' + campo.llave, campo.rotulo, promedioCapturado(porcentajes));
    });
    grupos.push({ grupo: 'Percepción estudiantil', opciones: opcionesPerc });

    var r = razonesRecursos();
    grupos.push({ grupo: 'Aprovechamiento de recursos', opciones: [
      opcion('recurso:aula',        'Estudiantes por aula',        r.porAula,        'alumnos'),
      opcion('recurso:computadora', 'Estudiantes por computadora', r.porComputadora, 'alumnos'),
      opcion('recurso:docente',     'Estudiantes por docente',     r.porDocente,     'alumnos')
    ]});

    return grupos;
  }

  /* Busca una opción del catálogo por su clave, para recuperar rótulo,
     unidad y valor actual sin recorrer los grupos desde fuera. */
  function indicadorPorClave(clave) {
    var grupos = catalogoIndicadores();
    for (var g = 0; g < grupos.length; g++) {
      for (var i = 0; i < grupos[g].opciones.length; i++) {
        if (grupos[g].opciones[i].clave === clave) return grupos[g].opciones[i];
      }
    }
    return null;
  }

  /* Único punto de contacto con otros módulos: el árbol de problemas y la
     matriz de estrategias los consultan al dibujarse, cuando todos los
     archivos ya cargaron. */
  window.TemisIndicadores = {
    senales: senalesDiagnostico,
    catalogo: catalogoIndicadores,
    porClave: indicadorPorClave,
    formato: fmt
  };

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
