/* ==========================================================================
   TEMÍSTOCLES · datos-generales.js
   Módulo "Datos generales del plantel" (fase 2).
   ========================================================================== */

(function () {
  'use strict';

  var T = window.Temistocles;

  var CATEGORIAS_PERSONAL = [
    { llave: 'docentes',        rotulo: 'Docentes' },
    { llave: 'administrativos', rotulo: 'Administrativos' }
  ];

  var indicador = null;                 /* { guardando, guardado } — cabecera */
  var programarGuardado = null;         /* se crea en el primer uso: TemisUI (app.js) carga después de este archivo */

  function guardar() {
    T.guardar();
    if (indicador) indicador.guardado();
  }

  function alEditarTexto() {
    if (indicador) indicador.guardando();
    if (!programarGuardado) programarGuardado = window.TemisUI.debounce(guardar, 550);
    programarGuardado();
  }

  function alEditarAhora() {
    if (indicador) indicador.guardando();
    guardar();
  }

  /* ---------------------------------------------------------------------
     Plantilla
     --------------------------------------------------------------------- */
  function plantilla(d) {
    var p = d.plantel;
    return (
      '<div class="modulo">' +
        '<section class="tarjeta">' +

          seccionIdentificacion(p) +
          seccionTurnosOferta(p) +
          seccionResponsables(p) +
          bannerHerencia() +
          seccionMatricula(p, T.porPeriodo('matricula')) +
          seccionMatriculaCarreras(p, T.porPeriodo('matriculaCarreras')) +
          seccionPersonal(p, T.porPeriodo('personal')) +
          seccionInfraestructura(T.porPeriodo('infraestructura')) +
          seccionEquipoComputo(T.porPeriodo('equipoComputo')) +

        '</section>' +
      '</div>'
    );
  }

  /* Aviso de contexto: si el periodo activo es un (2) que retomó sus datos
     del (1) del mismo ciclo, quien mira la pantalla debe saberlo, para que
     revise y actualice en vez de asumir que ya está capturado. */
  function bannerHerencia() {
    var origen = T.periodoHeredable();
    if (!origen) return '';
    return (
      '<div class="seccion">' +
        '<p class="nota-suave nota-suave--dorada">Este periodo retomó como punto de partida los datos capturados en <strong>' + T.esc(origen) +
          '</strong> (personal, infraestructura y equipo de cómputo, tal cual; la matrícula y la matrícula por carrera técnica, desplazadas un semestre: quien estaba en 1.º aparece como punto de partida en 2.º, y así sucesivamente). Revísalos y actualiza lo que haya cambiado.</p>' +
      '</div>'
    );
  }

  /* Cabecera de sección con distintivo del ciclo escolar en curso, para
     que nunca haya duda sobre a qué ciclo pertenece lo que se captura. */
  function cabezaCiclo(titulo) {
    return (
      '<div class="seccion__cabeza">' +
        '<h3 class="seccion__titulo">' + T.esc(titulo) + '</h3>' +
        '<span class="pill pill--ciclo">Periodo ' + T.esc(T.periodo()) + '</span>' +
      '</div>'
    );
  }

  function turnosActivos(p) {
    return T.TURNOS.filter(function (t) { return p.turnos.indexOf(t) !== -1; });
  }

  function avisoSinTurnos(titulo) {
    return (
      '<div class="seccion">' +
        cabezaCiclo(titulo) +
        '<p class="nota-suave">Selecciona al menos un turno en «Turnos y oferta educativa» para capturar esta información.</p>' +
      '</div>'
    );
  }

  function seccionIdentificacion(p) {
    return (
      '<div class="seccion">' +
        '<h3 class="seccion__titulo">Identificación del plantel</h3>' +
        '<p class="seccion__ayuda">El subsistema y la CCT provienen del catálogo institucional y no se editan aquí.</p>' +
        '<div class="grid-campos">' +
          campoLectura('Subsistema', p.subsistema) +
          campoLectura('CCT', p.cct) +
          campoTexto('entidad', 'Entidad federativa', p.entidad) +
          campoTexto('municipio', 'Municipio', p.municipio) +
          '<label class="campo-mod campo-mod--ancho">' +
            '<span>Domicilio</span>' +
            '<textarea data-campo="domicilio" placeholder="Calle, número, colonia, código postal">' + T.esc(p.domicilio) + '</textarea>' +
          '</label>' +
        '</div>' +
      '</div>'
    );
  }

  function seccionTurnosOferta(p) {
    var opciones = '';
    for (var i = 0; i < T.TURNOS.length; i++) {
      var turno = T.TURNOS[i];
      var marcado = p.turnos.indexOf(turno) !== -1;
      opciones +=
        '<label class="opcion-check' + (marcado ? ' marcado' : '') + '">' +
          '<input type="checkbox" data-turno="' + T.esc(turno) + '"' + (marcado ? ' checked' : '') + '>' +
          '<span>' + T.esc(turno) + '</span>' +
        '</label>';
    }

    return (
      '<div class="seccion">' +
        '<h3 class="seccion__titulo">Turnos</h3>' +
        '<p class="seccion__ayuda">Turnos activos del plantel. De esta selección dependen las capturas por turno.</p>' +
        '<div class="opciones-check">' + opciones + '</div>' +
      '</div>' +
      seccionCarreras(p)
    );
  }

  /* Carreras técnicas: sólo DGETI y DGETAyCM las imparten. Se capturan una
     vez, como oferta educativa del plantel, y el módulo de indicadores las
     recupera para medir su aprobación junto a las asignaturas del MCCB. */
  function seccionCarreras(p) {
    if (!T.tieneCarrerasTecnicas(p.subsistema)) {
      return (
        '<div class="seccion">' +
          '<h3 class="seccion__titulo">Oferta educativa</h3>' +
          '<p class="nota-suave">Los planteles de la DGB imparten únicamente el componente de formación fundamental del Marco Curricular Común, sin carreras técnicas asociadas.</p>' +
        '</div>'
      );
    }

    var carreras = p.carreras || [];
    var tags = '';
    for (var j = 0; j < carreras.length; j++) {
      tags +=
        '<span class="tag">' + T.esc(carreras[j]) +
          '<button type="button" data-quitar-carrera="' + j + '" aria-label="Quitar">✕</button>' +
        '</span>';
    }

    return (
      '<div class="seccion">' +
        '<h3 class="seccion__titulo">Carreras técnicas</h3>' +
        '<p class="seccion__ayuda">Carreras activas del plantel. El módulo de indicadores medirá la aprobación de cada una junto a las asignaturas del tronco común.</p>' +
        '<div class="tags">' + tags + '</div>' +
        '<div class="tag-agregar">' +
          '<input type="text" id="oferta-nueva" placeholder="p. ej. Técnico en Programación">' +
          '<button type="button" class="btn btn--linea btn--sm" id="btn-oferta-agregar">Agregar carrera</button>' +
        '</div>' +
      '</div>'
    );
  }

  function seccionMatricula(p, matricula) {
    var turnos = turnosActivos(p);
    if (!turnos.length) return avisoSinTurnos('Matrícula');

    var semestres = T.semestresDe();
    var encabezados = '<th>Turno</th>';
    for (var s = 0; s < semestres.length; s++) encabezados += '<th>' + semestres[s] + '.º sem.</th>';
    encabezados += '<th>Subtotal</th>';

    var totalesColumna = semestres.map(function () { return 0; });
    var granTotal = 0;
    var filas = '';
    for (var i = 0; i < turnos.length; i++) {
      var turno = turnos[i];
      var reg = matricula[turno] || {};
      var celdas = '';
      var totalFila = 0;
      for (var j = 0; j < semestres.length; j++) {
        var val = Number(reg[semestres[j]]) || 0;
        totalFila += val;
        totalesColumna[j] += val;
        celdas += '<td><input type="number" min="0" inputmode="numeric" data-matricula-turno="' + T.esc(turno) +
          '" data-matricula-sem="' + semestres[j] + '" value="' + val + '"></td>';
      }
      granTotal += totalFila;
      celdas += '<td class="celda-subtotal">' + totalFila + '</td>';
      filas += '<tr><td>' + T.esc(turno) + '</td>' + celdas + '</tr>';
    }

    var filaTotal = '<td>Subtotal</td>';
    for (var k = 0; k < totalesColumna.length; k++) filaTotal += '<td class="celda-subtotal">' + totalesColumna[k] + '</td>';
    filaTotal += '<td class="celda-total">' + granTotal + '</td>';

    return (
      '<div class="seccion">' +
        cabezaCiclo('Matrícula') +
        '<p class="seccion__ayuda">Alumnos inscritos por turno en los semestres que se cursan en este periodo lectivo.</p>' +
        '<div class="tabla-mod-envoltura"><table class="tabla-mod tabla-mod--totales" data-tabla="matricula"><thead><tr>' + encabezados + '</tr></thead><tbody>' +
          filas + '<tr class="fila-subtotal">' + filaTotal + '</tr>' +
        '</tbody></table></div>' +
        '<p class="total-general">Total de alumnos en el plantel: <strong data-total-matricula>' + granTotal + '</strong></p>' +
      '</div>'
    );
  }

  /* Matrícula por carrera técnica: no toda la matrícula de un turno cursa
     la misma especialidad, así que este desglose —no la matrícula total
     del turno— es el denominador correcto de la aprobación por carrera en
     el módulo de indicadores. Una tabla por turno, como Personal e
     Infraestructura; no aplica en 1.º semestre porque las carreras
     técnicas inician en 2.º. */
  function seccionMatriculaCarreras(p, matriculaCarreras) {
    if (!T.tieneCarrerasTecnicas(p.subsistema)) return '';
    var carreras = p.carreras || [];
    if (!carreras.length) return '';
    var turnos = turnosActivos(p);
    if (!turnos.length) return '';

    var semestres = T.semestresDe().filter(function (s) { return s !== 1; });
    var tablas = '';

    for (var i = 0; i < turnos.length; i++) {
      var turno = turnos[i];
      var regTurno = matriculaCarreras[turno] || {};

      var encabezados = '<th>Carrera</th>';
      for (var s = 0; s < semestres.length; s++) encabezados += '<th>' + semestres[s] + '.º sem.</th>';
      encabezados += '<th>Subtotal</th>';

      var totalesColumna = semestres.map(function () { return 0; });
      var granTotalTurno = 0;
      var filas = '';
      for (var c = 0; c < carreras.length; c++) {
        var carrera = carreras[c];
        var reg = regTurno[carrera] || {};
        var celdas = '';
        var totalFila = 0;
        for (var j = 0; j < semestres.length; j++) {
          var val = Number(reg[semestres[j]]) || 0;
          totalFila += val;
          totalesColumna[j] += val;
          celdas += '<td><input type="number" min="0" inputmode="numeric" data-mcarrera-turno="' + T.esc(turno) +
            '" data-mcarrera-carrera="' + T.esc(carrera) + '" data-mcarrera-sem="' + semestres[j] + '" value="' + val + '"></td>';
        }
        granTotalTurno += totalFila;
        celdas += '<td class="celda-subtotal">' + totalFila + '</td>';
        filas += '<tr><td>' + T.esc(carrera) + '</td>' + celdas + '</tr>';
      }

      var filaTotal = '<td>Subtotal</td>';
      for (var k = 0; k < totalesColumna.length; k++) filaTotal += '<td class="celda-subtotal">' + totalesColumna[k] + '</td>';
      filaTotal += '<td class="celda-total">' + granTotalTurno + '</td>';

      tablas +=
        '<div class="grupo-turno">' +
          '<h4 class="grupo-turno__titulo">Turno ' + T.esc(turno) + '</h4>' +
          '<div class="tabla-mod-envoltura"><table class="tabla-mod tabla-mod--totales" data-tabla-mcarreras="' + T.esc(turno) + '">' +
            '<thead><tr>' + encabezados + '</tr></thead><tbody>' + filas + '<tr class="fila-subtotal">' + filaTotal + '</tr></tbody></table></div>' +
        '</div>';
    }

    return (
      '<div class="seccion">' +
        cabezaCiclo('Matrícula por carrera técnica') +
        '<p class="seccion__ayuda">Alumnos inscritos por carrera, turno y semestre: no todos los alumnos del turno cursan la misma especialidad. No aplica en 1.º semestre, porque las carreras técnicas inician en 2.º. El módulo de indicadores usa estas cifras —no la matrícula total del turno— como inscritos de cada carrera.</p>' +
        tablas +
      '</div>'
    );
  }

  function seccionPersonal(p, personal) {
    var turnos = turnosActivos(p);
    if (!turnos.length) return avisoSinTurnos('Personal asignado');

    var encabezados = '<th>Turno</th>';
    for (var e = 0; e < CATEGORIAS_PERSONAL.length; e++) encabezados += '<th>' + T.esc(CATEGORIAS_PERSONAL[e].rotulo) + '</th>';
    encabezados += '<th>Subtotal</th>';

    var totalesColumna = CATEGORIAS_PERSONAL.map(function () { return 0; });
    var granTotal = 0;
    var filas = '';
    for (var i = 0; i < turnos.length; i++) {
      var turno = turnos[i];
      var reg = personal[turno] || {};
      var celdas = '';
      var totalFila = 0;
      for (var c = 0; c < CATEGORIAS_PERSONAL.length; c++) {
        var cat = CATEGORIAS_PERSONAL[c];
        var val = Number(reg[cat.llave]) || 0;
        totalFila += val;
        totalesColumna[c] += val;
        celdas += '<td><input type="number" min="0" inputmode="numeric" data-personal-turno="' + T.esc(turno) +
          '" data-personal-cat="' + cat.llave + '" value="' + val + '"></td>';
      }
      granTotal += totalFila;
      celdas += '<td class="celda-subtotal">' + totalFila + '</td>';
      filas += '<tr><td>' + T.esc(turno) + '</td>' + celdas + '</tr>';
    }

    var filaTotal = '<td>Subtotal</td>';
    for (var k = 0; k < totalesColumna.length; k++) filaTotal += '<td class="celda-subtotal">' + totalesColumna[k] + '</td>';
    filaTotal += '<td class="celda-total">' + granTotal + '</td>';

    return (
      '<div class="seccion">' +
        cabezaCiclo('Personal asignado') +
        '<p class="seccion__ayuda">Personal adscrito al plantel por turno en el periodo seleccionado.</p>' +
        '<div class="tabla-mod-envoltura"><table class="tabla-mod tabla-mod--totales" data-tabla="personal"><thead><tr>' + encabezados + '</tr></thead><tbody>' +
          filas + '<tr class="fila-subtotal">' + filaTotal + '</tr>' +
        '</tbody></table></div>' +
        '<p class="total-general">Total de personal en el plantel: <strong data-total-personal>' + granTotal + '</strong></p>' +
      '</div>'
    );
  }

  function seccionResponsables(p) {
    return (
      '<div class="seccion">' +
        '<h3 class="seccion__titulo">Responsables</h3>' +
        '<div class="grid-campos">' +
          campoTexto('director', 'Nombre del director del plantel', p.director) +
          campoTexto('supervisor', 'Nombre del supervisor', p.supervisor) +
        '</div>' +
      '</div>'
    );
  }

  function seccionInfraestructura(infra) {
    var filas = '';
    for (var i = 0; i < T.INFRAESTRUCTURA.length; i++) {
      var tipo = T.INFRAESTRUCTURA[i];
      var reg = infra[tipo] || {};
      var sinCantidad = !reg.cantidad;

      var celdasDimension = '';
      for (var d = 0; d < T.DIMENSIONES_INFRAESTRUCTURA.length; d++) {
        var dim = T.DIMENSIONES_INFRAESTRUCTURA[d];
        var opciones = '<option value="">—</option>';
        for (var c = 0; c < dim.opciones.length; c++) {
          var cond = dim.opciones[c];
          opciones += '<option value="' + T.esc(cond) + '"' + (reg[dim.llave] === cond ? ' selected' : '') + '>' + T.esc(cond) + '</option>';
        }
        celdasDimension += '<td><select data-infra-tipo="' + T.esc(tipo) + '" data-infra-campo="' + dim.llave + '"' + (sinCantidad ? ' disabled' : '') + '>' + opciones + '</select></td>';
      }

      filas +=
        '<tr>' +
          '<td>' + T.esc(tipo) + '</td>' +
          '<td><input type="number" min="0" inputmode="numeric" data-infra-tipo="' + T.esc(tipo) + '" data-infra-campo="cantidad" value="' + (reg.cantidad || 0) + '"></td>' +
          celdasDimension +
        '</tr>';
    }

    var encabezadosDimension = '';
    for (var e = 0; e < T.DIMENSIONES_INFRAESTRUCTURA.length; e++) {
      encabezadosDimension += '<th>' + T.esc(T.DIMENSIONES_INFRAESTRUCTURA[e].rotulo) + '</th>';
    }

    return (
      '<div class="seccion">' +
        cabezaCiclo('Infraestructura escolar') +
        '<p class="seccion__ayuda">Inventario del periodo seleccionado. Catálogo cerrado, para que la información sea comparable entre los once planteles. Cada espacio se evalúa por su estado físico y por su equipamiento, de forma independiente: un espacio puede estar bien conservado y mal equipado, o viceversa.</p>' +
        '<div class="tabla-mod-envoltura"><table class="tabla-mod"><thead><tr><th>Espacio</th><th>Cantidad</th>' + encabezadosDimension + '</tr></thead><tbody>' + filas + '</tbody></table></div>' +
      '</div>'
    );
  }

  /* Equipo de cómputo con acceso a internet: dos categorías por uso
     (estudiantes/docentes), evaluadas por funcionalidad (que no presenten
     fallas) y por conectividad (accesible, permanente y fluida). */
  function seccionEquipoComputo(equipo) {
    var filas = '';
    var totalEquipos = 0;

    for (var i = 0; i < T.CATEGORIAS_EQUIPO.length; i++) {
      var cat = T.CATEGORIAS_EQUIPO[i];
      var reg = equipo[cat.llave] || {};
      var sinCantidad = !reg.cantidad;
      totalEquipos += Number(reg.cantidad) || 0;

      var opcionesFunc = '<option value="">—</option>';
      for (var f = 0; f < T.FUNCIONALIDAD_EQUIPO.length; f++) {
        var vf = T.FUNCIONALIDAD_EQUIPO[f];
        opcionesFunc += '<option value="' + T.esc(vf) + '"' + (reg.funcionalidad === vf ? ' selected' : '') + '>' + T.esc(vf) + '</option>';
      }
      var opcionesConn = '<option value="">—</option>';
      for (var c = 0; c < T.CONECTIVIDAD_EQUIPO.length; c++) {
        var vc = T.CONECTIVIDAD_EQUIPO[c];
        opcionesConn += '<option value="' + T.esc(vc) + '"' + (reg.conectividad === vc ? ' selected' : '') + '>' + T.esc(vc) + '</option>';
      }

      filas +=
        '<tr>' +
          '<td>' + T.esc(cat.rotulo) + '</td>' +
          '<td><input type="number" min="0" inputmode="numeric" data-equipo-cat="' + cat.llave + '" data-equipo-campo="cantidad" value="' + (reg.cantidad || 0) + '"></td>' +
          '<td><select data-equipo-cat="' + cat.llave + '" data-equipo-campo="funcionalidad"' + (sinCantidad ? ' disabled' : '') + '>' + opcionesFunc + '</select></td>' +
          '<td><select data-equipo-cat="' + cat.llave + '" data-equipo-campo="conectividad"' + (sinCantidad ? ' disabled' : '') + '>' + opcionesConn + '</select></td>' +
        '</tr>';
    }

    return (
      '<div class="seccion">' +
        cabezaCiclo('Equipo de cómputo con acceso a internet') +
        '<p class="seccion__ayuda">Equipos con conexión a internet, por uso. Cada categoría se evalúa por su funcionalidad y por la calidad de su conectividad.</p>' +
        '<div class="tabla-mod-envoltura"><table class="tabla-mod"><thead><tr><th>Categoría</th><th>Cantidad</th><th>Funcionalidad</th><th>Conectividad</th></tr></thead><tbody>' + filas + '</tbody></table></div>' +
        '<p class="total-general">Total de equipos con acceso a internet en el plantel: <strong data-total-equipo>' + totalEquipos + '</strong></p>' +
      '</div>'
    );
  }

  /* ---------------------------------------------------------------------
     Fragmentos de campo
     --------------------------------------------------------------------- */
  function campoLectura(etiqueta, valor) {
    return (
      '<label class="campo-mod campo-mod--lectura">' +
        '<span>' + T.esc(etiqueta) + '</span>' +
        '<input type="text" value="' + T.esc(valor || '—') + '" readonly>' +
      '</label>'
    );
  }
  function campoTexto(campo, etiqueta, valor) {
    return (
      '<label class="campo-mod">' +
        '<span>' + T.esc(etiqueta) + '</span>' +
        '<input type="text" data-campo="' + campo + '" value="' + T.esc(valor) + '">' +
      '</label>'
    );
  }
  function campoNumero(id, etiqueta, valor) {
    return (
      '<label class="campo-mod">' +
        '<span>' + T.esc(etiqueta) + '</span>' +
        '<input type="number" min="0" inputmode="numeric" id="' + id + '" value="' + (valor || 0) + '">' +
      '</label>'
    );
  }

  /* ---------------------------------------------------------------------
     Vinculación de eventos
     --------------------------------------------------------------------- */
  function vincular(host, d) {
    var p = d.plantel;

    /* Campos de texto del plantel: guardado con retraso, sin perder el foco. */
    host.querySelectorAll('[data-campo]').forEach(function (el) {
      el.addEventListener('input', function () {
        p[el.getAttribute('data-campo')] = el.value;
        alEditarTexto();
      });
    });

    /* Turnos: reconstruye la sección de matrícula al activarse/desactivarse. */
    host.querySelectorAll('[data-turno]').forEach(function (el) {
      el.addEventListener('change', function () {
        var turno = el.getAttribute('data-turno');
        var pos = p.turnos.indexOf(turno);
        if (el.checked && pos === -1) p.turnos.push(turno);
        if (!el.checked && pos !== -1) p.turnos.splice(pos, 1);
        alEditarAhora();
        rerenderizar(host, d);
      });
    });

    /* Carreras técnicas: alta y baja. */
    var campoNueva = host.querySelector('#oferta-nueva');
    var btnAgregar = host.querySelector('#btn-oferta-agregar');
    function agregarCarrera() {
      var valor = campoNueva.value.trim();
      if (!valor) return;
      if (!p.carreras) p.carreras = [];
      if (p.carreras.indexOf(valor) !== -1) {
        T.aviso('Esa carrera ya está registrada.', 'error');
        return;
      }
      p.carreras.push(valor);
      campoNueva.value = '';
      alEditarAhora();
      rerenderizar(host, d);
    }
    if (btnAgregar) btnAgregar.addEventListener('click', agregarCarrera);
    if (campoNueva) campoNueva.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); agregarCarrera(); }
    });
    host.querySelectorAll('[data-quitar-carrera]').forEach(function (el) {
      el.addEventListener('click', function () {
        p.carreras.splice(Number(el.getAttribute('data-quitar-carrera')), 1);
        alEditarAhora();
        rerenderizar(host, d);
      });
    });

    /* Matrícula por turno y semestre, dentro del periodo en curso. */
    host.querySelectorAll('[data-matricula-turno]').forEach(function (el) {
      el.addEventListener('input', function () {
        var matricula = T.porPeriodo('matricula');
        var turno = el.getAttribute('data-matricula-turno');
        var sem = el.getAttribute('data-matricula-sem');
        if (!matricula[turno]) matricula[turno] = {};
        matricula[turno][sem] = Math.max(0, Number(el.value) || 0);
        alEditarTexto();
        refrescarTotalesTabla(el.closest('table'), 'input[data-matricula-sem]', host.querySelector('[data-total-matricula]'));
      });
    });

    /* Matrícula por carrera técnica, turno y semestre. */
    host.querySelectorAll('[data-mcarrera-turno]').forEach(function (el) {
      el.addEventListener('input', function () {
        var matriculaCarreras = T.porPeriodo('matriculaCarreras');
        var turno = el.getAttribute('data-mcarrera-turno');
        var carrera = el.getAttribute('data-mcarrera-carrera');
        var sem = el.getAttribute('data-mcarrera-sem');
        if (!matriculaCarreras[turno]) matriculaCarreras[turno] = {};
        if (!matriculaCarreras[turno][carrera]) matriculaCarreras[turno][carrera] = {};
        matriculaCarreras[turno][carrera][sem] = Math.max(0, Number(el.value) || 0);
        alEditarTexto();
        refrescarTotalesTabla(el.closest('table'), 'input[data-mcarrera-sem]', null);
      });
    });

    /* Personal asignado por turno, dentro del periodo en curso. */
    host.querySelectorAll('[data-personal-turno]').forEach(function (el) {
      el.addEventListener('input', function () {
        var personal = T.porPeriodo('personal');
        var turno = el.getAttribute('data-personal-turno');
        var cat = el.getAttribute('data-personal-cat');
        if (!personal[turno]) personal[turno] = {};
        personal[turno][cat] = Math.max(0, Number(el.value) || 0);
        alEditarTexto();
        refrescarTotalesTabla(el.closest('table'), 'input[data-personal-cat]', host.querySelector('[data-total-personal]'));
      });
    });

    /* Infraestructura: cantidad y sus dos dimensiones de condición
       (estado físico, equipamiento) por tipo, dentro del periodo. */
    host.querySelectorAll('[data-infra-tipo]').forEach(function (el) {
      el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', function () {
        var infra = T.porPeriodo('infraestructura');
        var tipo = el.getAttribute('data-infra-tipo');
        var campo = el.getAttribute('data-infra-campo');
        if (!infra[tipo]) infra[tipo] = { cantidad: 0, estadoFisico: '', equipamiento: '' };

        if (campo === 'cantidad') {
          var cantidad = Math.max(0, Number(el.value) || 0);
          infra[tipo].cantidad = cantidad;
          host.querySelectorAll('select[data-infra-tipo="' + cssEscape(tipo) + '"]').forEach(function (sel) {
            sel.disabled = !cantidad;
            if (!cantidad) { sel.value = ''; infra[tipo][sel.getAttribute('data-infra-campo')] = ''; }
          });
          alEditarTexto();
        } else {
          infra[tipo][campo] = el.value;
          alEditarAhora();
        }
      });
    });

    /* Equipo de cómputo: cantidad, funcionalidad y conectividad por
       categoría de uso, dentro del periodo. */
    host.querySelectorAll('[data-equipo-cat]').forEach(function (el) {
      el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', function () {
        var equipo = T.porPeriodo('equipoComputo');
        var cat = el.getAttribute('data-equipo-cat');
        var campo = el.getAttribute('data-equipo-campo');
        if (!equipo[cat]) equipo[cat] = { cantidad: 0, funcionalidad: '', conectividad: '' };

        if (campo === 'cantidad') {
          var cantidad = Math.max(0, Number(el.value) || 0);
          equipo[cat].cantidad = cantidad;
          host.querySelectorAll('select[data-equipo-cat="' + cssEscape(cat) + '"]').forEach(function (sel) {
            sel.disabled = !cantidad;
            if (!cantidad) { sel.value = ''; equipo[cat][sel.getAttribute('data-equipo-campo')] = ''; }
          });
          alEditarTexto();
          refrescarTotalEquipo(host);
        } else {
          equipo[cat][campo] = el.value;
          alEditarAhora();
        }
      });
    });
  }

  /* Recalcula, sin volver a pintar el formulario, los subtotales por fila,
     por columna y el total general de una tabla —a partir de los valores
     que hay ahora mismo en pantalla, no de los guardados—, para que el
     usuario vea el total moverse mientras escribe sin perder el foco. */
  function refrescarTotalesTabla(tabla, selectorCampos, elementoTotalGeneral) {
    if (!tabla) return;
    var filas = tabla.querySelectorAll('tbody tr:not(.fila-subtotal)');
    var totalesColumna = [];
    var granTotal = 0;

    filas.forEach(function (fila) {
      var campos = fila.querySelectorAll(selectorCampos);
      var totalFila = 0;
      campos.forEach(function (campo, idx) {
        var v = Number(campo.value) || 0;
        totalFila += v;
        totalesColumna[idx] = (totalesColumna[idx] || 0) + v;
      });
      granTotal += totalFila;
      var celdaSubtotal = fila.querySelector('.celda-subtotal');
      if (celdaSubtotal) celdaSubtotal.textContent = totalFila;
    });

    var filaTotal = tabla.querySelector('.fila-subtotal');
    if (filaTotal) {
      var celdasTotal = filaTotal.querySelectorAll('.celda-subtotal');
      celdasTotal.forEach(function (celda, idx) { celda.textContent = totalesColumna[idx] || 0; });
      var celdaGranTotal = filaTotal.querySelector('.celda-total');
      if (celdaGranTotal) celdaGranTotal.textContent = granTotal;
    }
    if (elementoTotalGeneral) elementoTotalGeneral.textContent = granTotal;
  }

  function refrescarTotalEquipo(host) {
    var total = 0;
    host.querySelectorAll('input[data-equipo-campo="cantidad"]').forEach(function (inp) { total += Number(inp.value) || 0; });
    var el = host.querySelector('[data-total-equipo]');
    if (el) el.textContent = total;
  }

  function cssEscape(valor) {
    return window.CSS && CSS.escape ? CSS.escape(valor) : valor.replace(/"/g, '\\"');
  }

  function rerenderizar(host, d) {
    host.innerHTML = plantilla(d);
    vincular(host, d);
  }

  /* ---------------------------------------------------------------------
     Registro del módulo
     --------------------------------------------------------------------- */
  T.registrarModulo({
    id: 'datos-generales',
    orden: 1,
    paso: 'I',
    etiqueta: 'Datos generales',
    titulo: 'Datos generales del plantel',
    subtitulo: 'Identidad, matrícula, personal, infraestructura y equipo de cómputo del plantel supervisado.',
    icono: 'M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6',
    fase: 2,

    render: function (host) {
      var d = T.datos();
      indicador = window.TemisUI.indicadorGuardado();
      host.innerHTML = plantilla(d);
      vincular(host, d);
    }
  });
})();
