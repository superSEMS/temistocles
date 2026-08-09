/* ==========================================================================
   TEMÍSTOCLES · datos-generales.js
   Módulo "Datos generales del plantel" (fase 2).
   ========================================================================== */

(function () {
  'use strict';

  var T = window.Temistocles;

  var CATEGORIAS_PERSONAL = [
    { llave: 'docentes',        rotulo: 'Docentes' },
    { llave: 'administrativos', rotulo: 'Administrativos' },
    { llave: 'directivos',      rotulo: 'Directivos' }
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
          seccionMatricula(p, T.porPeriodo('matricula')) +
          seccionPersonal(p, T.porPeriodo('personal')) +
          seccionInfraestructura(T.porPeriodo('infraestructura')) +

        '</section>' +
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

    var filas = '';
    for (var i = 0; i < turnos.length; i++) {
      var turno = turnos[i];
      var reg = matricula[turno] || {};
      var celdas = '';
      for (var j = 0; j < semestres.length; j++) {
        celdas += '<td><input type="number" min="0" inputmode="numeric" data-matricula-turno="' + T.esc(turno) +
          '" data-matricula-sem="' + semestres[j] + '" value="' + (reg[semestres[j]] || 0) + '"></td>';
      }
      filas += '<tr><td>' + T.esc(turno) + '</td>' + celdas + '</tr>';
    }

    return (
      '<div class="seccion">' +
        cabezaCiclo('Matrícula') +
        '<p class="seccion__ayuda">Alumnos inscritos por turno en los semestres que se cursan en este periodo lectivo.</p>' +
        '<div class="tabla-mod-envoltura"><table class="tabla-mod"><thead><tr>' + encabezados + '</tr></thead><tbody>' + filas + '</tbody></table></div>' +
      '</div>'
    );
  }

  function seccionPersonal(p, personal) {
    var turnos = turnosActivos(p);
    if (!turnos.length) return avisoSinTurnos('Personal asignado');

    var filas = '';
    for (var i = 0; i < turnos.length; i++) {
      var turno = turnos[i];
      var reg = personal[turno] || {};
      var celdas = '';
      for (var c = 0; c < CATEGORIAS_PERSONAL.length; c++) {
        var cat = CATEGORIAS_PERSONAL[c];
        celdas += '<td><input type="number" min="0" inputmode="numeric" data-personal-turno="' + T.esc(turno) +
          '" data-personal-cat="' + cat.llave + '" value="' + (reg[cat.llave] || 0) + '"></td>';
      }
      filas += '<tr><td>' + T.esc(turno) + '</td>' + celdas + '</tr>';
    }

    var encabezados = '<th>Turno</th>';
    for (var e = 0; e < CATEGORIAS_PERSONAL.length; e++) encabezados += '<th>' + T.esc(CATEGORIAS_PERSONAL[e].rotulo) + '</th>';

    return (
      '<div class="seccion">' +
        cabezaCiclo('Personal asignado') +
        '<p class="seccion__ayuda">Personal adscrito al plantel por turno en el ciclo seleccionado.</p>' +
        '<div class="tabla-mod-envoltura"><table class="tabla-mod"><thead><tr>' + encabezados + '</tr></thead><tbody>' + filas + '</tbody></table></div>' +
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
      var reg = infra[tipo] || { cantidad: 0, condicion: '' };
      var sinCantidad = !reg.cantidad;

      var opciones = '<option value="">—</option>';
      for (var c = 0; c < T.CONDICIONES.length; c++) {
        var cond = T.CONDICIONES[c];
        opciones += '<option value="' + T.esc(cond) + '"' + (reg.condicion === cond ? ' selected' : '') + '>' + T.esc(cond) + '</option>';
      }

      filas +=
        '<tr>' +
          '<td>' + T.esc(tipo) + '</td>' +
          '<td><input type="number" min="0" inputmode="numeric" data-infra-tipo="' + T.esc(tipo) + '" data-infra-campo="cantidad" value="' + (reg.cantidad || 0) + '"></td>' +
          '<td><select data-infra-tipo="' + T.esc(tipo) + '" data-infra-campo="condicion"' + (sinCantidad ? ' disabled' : '') + '>' + opciones + '</select></td>' +
        '</tr>';
    }

    return (
      '<div class="seccion">' +
        cabezaCiclo('Infraestructura escolar') +
        '<p class="seccion__ayuda">Inventario del ciclo seleccionado. Catálogo cerrado, para que la información sea comparable entre los once planteles.</p>' +
        '<div class="tabla-mod-envoltura"><table class="tabla-mod"><thead><tr><th>Espacio</th><th>Cantidad</th><th>Condición</th></tr></thead><tbody>' + filas + '</tbody></table></div>' +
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
      });
    });

    /* Infraestructura: cantidad y condición por tipo, dentro del periodo. */
    host.querySelectorAll('[data-infra-tipo]').forEach(function (el) {
      el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', function () {
        var infra = T.porPeriodo('infraestructura');
        var tipo = el.getAttribute('data-infra-tipo');
        var campo = el.getAttribute('data-infra-campo');
        if (!infra[tipo]) infra[tipo] = { cantidad: 0, condicion: '' };

        if (campo === 'cantidad') {
          var cantidad = Math.max(0, Number(el.value) || 0);
          infra[tipo].cantidad = cantidad;
          var selectHermano = host.querySelector('select[data-infra-tipo="' + cssEscape(tipo) + '"]');
          if (selectHermano) {
            selectHermano.disabled = !cantidad;
            if (!cantidad) { selectHermano.value = ''; infra[tipo].condicion = ''; }
          }
          alEditarTexto();
        } else {
          infra[tipo].condicion = el.value;
          alEditarAhora();
        }
      });
    });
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
    subtitulo: 'Identidad, matrícula, personal e infraestructura del plantel supervisado.',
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
