/* ==========================================================================
   TEMÍSTOCLES · seguimiento.js
   Módulo "Seguimiento" (fase 6).

   El ejercicio de verificar: qué pasó con cada línea de acción una vez que
   llegó su fecha. Vive aparte de la matriz porque son dos momentos
   distintos —la matriz es el plan, esto ocurre meses después— y mezclarlos
   obligaría a imprimir columnas vacías mientras se planea.

   CUMPLIR NO ES LOGRAR, y por eso se capturan las dos cosas:

     · Cumplimiento — ¿se ejecutó la línea de acción?
     · Valor alcanzado — ¿el indicador se movió hacia la meta?

   Su cruce es lo que enseña: "se hizo completa y el indicador no se movió"
   dice que la acción no era la correcta; "se hizo a medias y aun así
   mejoró" dice otra cosa. Fundirlas en un solo campo perdería justo eso.

   La observación es obligatoria cuando el cumplimiento no fue total: un
   "no realizada" sin razón no sirve para el ciclo siguiente. Es la única
   fricción deliberada de toda la herramienta.
   ========================================================================== */

(function () {
  'use strict';

  var T = window.Temistocles;
  var indicador = null;
  var programarGuardado = null;

  /* Preferencia de sesión: al verificar, lo normal es querer ver sólo lo
     que ya venció y no recorrer el plan entero. */
  var soloVencidas = false;

  function E() { return window.TemisEstrategias; }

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
     Lecturas
     --------------------------------------------------------------------- */
  function fmtFecha(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return '';
    var p = iso.split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]))
      .toLocaleDateString('es-MX', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function nombreIndicador(f) {
    if (f.indicador === 'otro') return f.indicadorLibre || 'Indicador propio';
    if (!f.indicador || !window.TemisIndicadores) return '';
    var op = window.TemisIndicadores.porClave(f.indicador);
    return op ? op.rotulo : '';
  }

  function unidadDe(f) {
    if (f.indicador === 'otro') return f.unidad || '';
    if (!f.indicador || !window.TemisIndicadores) return '';
    var op = window.TemisIndicadores.porClave(f.indicador);
    return op ? op.unidad : '';
  }

  function vencida(f) {
    var estado = E().estadoDe(f);
    return estado.clave === 'por-verificar';
  }

  function resumen(renglones, e) {
    var r = { total: renglones.length, realizada: 0, parcial: 0, 'no-realizada': 0, sinVerificar: 0, vencidas: 0, metas: 0, conMeta: 0 };
    renglones.forEach(function (x) {
      var f = (e.filas || {})[x.clave] || {};
      if (f.cumplimiento) r[f.cumplimiento]++;
      else { r.sinVerificar++; if (vencida(f)) r.vencidas++; }
      var logro = E().metaAlcanzada(f);
      if (logro !== null) { r.conMeta++; if (logro) r.metas++; }
    });
    return r;
  }

  /* ---------------------------------------------------------------------
     Plantilla
     --------------------------------------------------------------------- */
  function plantilla() {
    if (!E()) return '<div class="modulo"></div>';
    var renglones = E().renglones();
    var e = E().datos();

    if (!renglones.length) {
      return '<div class="modulo"><section class="tarjeta">' +
        '<h3 class="seccion__titulo">Seguimiento</h3>' +
        '<p class="seccion__ayuda">Aquí se verifica cada línea de acción de la matriz de estrategias.</p>' +
        '<div class="vacio">' +
          '<p class="vacio__titulo">Todavía no hay líneas de acción</p>' +
          '<p class="vacio__texto">La matriz de estrategias se arma a partir del árbol de objetivos. En cuanto tenga renglones, aparecerán aquí para verificarlos.</p>' +
        '</div>' +
        '<div style="margin-top:16px"><button type="button" class="btn btn--linea btn--sm" id="btn-ir-matriz">Ir a la matriz de estrategias</button></div>' +
      '</section></div>';
    }

    return (
      '<div class="modulo modulo--amplio">' +
        tarjetaResumen(renglones, e) +
        tarjetaVerificacion(renglones, e) +
      '</div>'
    );
  }

  function tarjetaResumen(renglones, e) {
    var r = resumen(renglones, e);

    var tarjetas = [
      { clave: 'realizada',    rotulo: 'Realizadas',    valor: r.realizada },
      { clave: 'parcial',      rotulo: 'Parciales',     valor: r.parcial },
      { clave: 'no-realizada', rotulo: 'No realizadas', valor: r['no-realizada'] },
      { clave: 'sin',          rotulo: 'Sin verificar', valor: r.sinVerificar }
    ].map(function (t) {
      return '<div class="cierre__dato cierre__dato--' + t.clave + '">' +
        '<span class="cierre__cifra">' + t.valor + '</span>' +
        '<span class="cierre__rotulo">' + T.esc(t.rotulo) + '</span>' +
      '</div>';
    }).join('');

    var logro = r.conMeta
      ? '<p class="cierre__logro"><strong>' + r.metas + ' de ' + r.conMeta + '</strong> metas alcanzadas, de las que ya tienen línea base, meta y valor alcanzado.</p>'
      : '<p class="cierre__logro">Todavía no hay metas con su valor alcanzado capturado: cuando las haya, aquí se contará cuántas se lograron.</p>';

    var aviso = r.vencidas
      ? '<p class="nota-suave nota-suave--dorada">' + r.vencidas + ' ' +
        (r.vencidas === 1 ? 'acción ya pasó su fecha de verificación y sigue sin verificarse.' : 'acciones ya pasaron su fecha de verificación y siguen sin verificarse.') + '</p>'
      : '';

    return (
      '<section class="tarjeta">' +
        '<h3 class="seccion__titulo">Cierre del plan</h3>' +
        '<p class="seccion__ayuda"><strong>Cumplir no es lograr.</strong> Arriba, cuántas acciones se ejecutaron; abajo, cuántas movieron su indicador hasta la meta. Una acción puede realizarse por completo sin que el indicador cambie —y eso, más que un fracaso, es un hallazgo sobre la acción elegida—.</p>' +
        '<div class="cierre">' + tarjetas + '</div>' +
        logro +
        aviso +
      '</section>'
    );
  }

  function tarjetaVerificacion(renglones, e) {
    var visibles = soloVencidas
      ? renglones.filter(function (r) { return vencida((e.filas || {})[r.clave] || {}); })
      : renglones;

    var cuerpo = '';
    var ramaPrevia = -1;

    visibles.forEach(function (r) {
      if (r.rama !== ramaPrevia) {
        ramaPrevia = r.rama;
        cuerpo +=
          '<tr class="fila-grupo fila-rama"><td colspan="6"><div class="fila-rama__caja">' +
            '<span class="fila-rama__num">Rama ' + (r.rama + 1) + '</span>' +
            '<span class="fila-rama__par"><em>Medio</em> ' + T.esc(E().medioDe(r.rama) || '—') + '</span>' +
          '</div></td></tr>' + encabezadoColumnas();
      }
      cuerpo += filaVerificacion(e, r);
    });

    var sinResultados = !visibles.length
      ? '<p class="nota-suave">No hay acciones vencidas sin verificar. Quita el filtro para ver el plan completo.</p>'
      : '';

    return (
      '<section class="tarjeta">' +
        '<div class="seccion__cabeza">' +
          '<h3 class="seccion__titulo">Verificación</h3>' +
          '<label class="opcion-check opcion-check--mini' + (soloVencidas ? ' marcado' : '') + '">' +
            '<input type="checkbox" id="chk-vencidas"' + (soloVencidas ? ' checked' : '') + '>' +
            '<span>Sólo lo que ya venció</span>' +
          '</label>' +
        '</div>' +
        '<p class="seccion__ayuda">A la izquierda, lo comprometido en la matriz —no se edita aquí—. A la derecha, lo que se verificó. Cuando el cumplimiento no fue total, la observación es obligatoria: sin la razón, un «no realizada» no le sirve al ciclo siguiente.</p>' +
        (sinResultados || '<div class="tabla-mod-envoltura"><table class="tabla-mod tabla-mod--densa tabla-seguimiento">' +
          '<tbody>' + cuerpo + '</tbody></table></div>') +
      '</section>'
    );
  }

  function encabezadoColumnas() {
    return (
      '<tr class="fila-columnas">' +
        '<th scope="col">Línea de acción</th>' +
        '<th scope="col">Lo comprometido</th>' +
        '<th scope="col">Fecha de verificación</th>' +
        '<th scope="col">Cumplimiento</th>' +
        '<th scope="col">Valor alcanzado</th>' +
        '<th scope="col">Observaciones</th>' +
      '</tr>'
    );
  }

  function filaVerificacion(e, r) {
    var f = (e.filas || {})[r.clave] || {};
    var estado = E().estadoDe(f);
    var unidad = unidadDe(f);
    var nombre = nombreIndicador(f);

    var compromiso =
      '<span class="seg__indicador">' + (nombre ? T.esc(nombre) : '<em>Sin indicador de seguimiento</em>') + '</span>' +
      '<span class="seg__meta">' +
        T.esc(f.lineaBase || '—') + ' <i aria-hidden="true">→</i> <strong>' + T.esc(f.meta || '—') + '</strong>' +
        (unidad ? ' ' + T.esc(unidad) : '') +
      '</span>' +
      '<span class="seg__comprometida">' +
        (f.fechaVerificacion ? 'Comprometida al ' + T.esc(fmtFecha(f.fechaVerificacion)) : 'Sin fecha comprometida') +
      '</span>' +
      '<span class="seg__estado seg__estado--' + estado.clave + '">' + T.esc(estado.rotulo) + '</span>';

    var opciones = '<option value="">Sin verificar</option>' +
      E().CUMPLIMIENTOS.map(function (c) {
        return '<option value="' + c.clave + '"' + (f.cumplimiento === c.clave ? ' selected' : '') + '>' + T.esc(c.rotulo) + '</option>';
      }).join('');

    /* El logro se compara contra la meta, con la dirección deducida de la
       propia base y meta: bajar el abandono también es alcanzarla. */
    var logro = E().metaAlcanzada(f);
    var juicio = '<span class="seg__logro seg__logro--' + (logro ? 'si' : 'no') + '"' +
      (logro === null ? ' hidden' : '') + '>' +
      (logro ? 'Meta alcanzada' : 'Meta no alcanzada') + '</span>';

    var falta = E().faltaObservacion(f);

    return (
      '<tr data-seguimiento="' + T.esc(r.clave) + '">' +
        '<td class="matriz__heredado"><span class="matriz__clave">' + T.esc(r.etiqueta) + '</span>' +
          (String(f.lineaAccion || '').trim() ? T.esc(f.lineaAccion) : '<em>Sin línea de acción</em>') +
          (String(f.responsable || '').trim() ? '<span class="seg__responsable">' + T.esc(f.responsable) + '</span>' : '') +
        '</td>' +
        '<td class="seg__compromiso">' + compromiso + '</td>' +
        '<td><input type="date" class="matriz__fecha" data-seg="' + T.esc(r.clave) + '" data-c="fechaVerificacionReal" value="' + T.esc(f.fechaVerificacionReal || '') + '"></td>' +
        '<td class="seg__cumplimiento"><select data-seg="' + T.esc(r.clave) + '" data-c="cumplimiento">' + opciones + '</select></td>' +
        '<td class="seg__valor">' +
          '<span class="seg__valor-caja">' +
            '<input type="text" inputmode="decimal" data-seg="' + T.esc(r.clave) + '" data-c="valorAlcanzado" value="' + T.esc(f.valorAlcanzado || '') + '" placeholder="—">' +
            (unidad ? '<span class="matriz__unidad">' + T.esc(unidad) + '</span>' : '') +
          '</span>' + juicio +
        '</td>' +
        '<td class="seg__observaciones">' +
          '<textarea rows="3" data-seg="' + T.esc(r.clave) + '" data-c="observaciones"' +
            (falta ? ' class="campo-invalido"' : '') +
            ' placeholder="' + (f.cumplimiento && f.cumplimiento !== 'realizada' ? '¿Por qué? (obligatorio)' : '¿Qué se observó?') + '">' +
            T.esc(f.observaciones || '') + '</textarea>' +
          (falta ? '<span class="matriz__nota matriz__nota--error">Explica por qué no se realizó por completo</span>' : '') +
        '</td>' +
      '</tr>'
    );
  }

  /* ---------------------------------------------------------------------
     Vinculación
     --------------------------------------------------------------------- */
  function vincular(host) {
    var e = E() ? E().datos() : null;

    var irMatriz = host.querySelector('#btn-ir-matriz');
    if (irMatriz) irMatriz.addEventListener('click', function () { location.hash = '#estrategias'; });
    if (!e) return;

    var chk = host.querySelector('#chk-vencidas');
    if (chk) chk.addEventListener('change', function () {
      soloVencidas = chk.checked;
      rerenderizar(host);
    });

    host.querySelectorAll('textarea[data-seg], input[data-seg]').forEach(function (el) {
      el.addEventListener('input', function () {
        var f = E().filaDe(el.getAttribute('data-seg'));
        var campo = el.getAttribute('data-c');
        f[campo] = el.value;
        alEditar();
        refrescarFila(host, el.getAttribute('data-seg'));
      });
    });

    /* El cumplimiento cambia el estado, el color de la barra del
       cronograma y si la observación es obligatoria: se redibuja. */
    host.querySelectorAll('select[data-seg][data-c="cumplimiento"]').forEach(function (el) {
      el.addEventListener('change', function () {
        E().filaDe(el.getAttribute('data-seg')).cumplimiento = el.value;
        alEditarAhora();
        rerenderizar(host);
      });
    });

  }

  /* Refresco local mientras se escribe: el juicio sobre la meta y la
     obligatoriedad de la observación cambian con cada tecla, pero
     redibujar todo perdería el foco. */
  function refrescarFila(host, clave) {
    var tr = host.querySelector('[data-seguimiento="' + clave + '"]');
    if (!tr) return;
    var f = E().filaDe(clave);

    var juicio = tr.querySelector('.seg__logro');
    var logro = E().metaAlcanzada(f);
    if (juicio) {
      juicio.hidden = logro === null;
      juicio.textContent = logro ? 'Meta alcanzada' : 'Meta no alcanzada';
      juicio.className = 'seg__logro seg__logro--' + (logro ? 'si' : 'no');
    }

    var caja = tr.querySelector('.seg__observaciones');
    var area = caja.querySelector('textarea');
    var aviso = caja.querySelector('.matriz__nota--error');
    var falta = E().faltaObservacion(f);
    area.classList.toggle('campo-invalido', falta);
    if (falta && !aviso) {
      caja.insertAdjacentHTML('beforeend', '<span class="matriz__nota matriz__nota--error">Explica por qué no se realizó por completo</span>');
    } else if (!falta && aviso) {
      aviso.remove();
    }

  }

  function rerenderizar(host) {
    host.innerHTML = plantilla();
    vincular(host);
  }

  /* ---------------------------------------------------------------------
     Registro del módulo
     --------------------------------------------------------------------- */
  T.registrarModulo({
    id: 'seguimiento',
    orden: 6,
    paso: 'VI',
    etiqueta: 'Seguimiento',
    titulo: 'Seguimiento y verificación',
    subtitulo: 'Qué pasó con cada línea de acción: si se cumplió y si movió su indicador hacia la meta.',
    icono: 'M9 11l3 3 8-8M21 12a9 9 0 1 1-6.2-8.5',
    fase: 6,

    render: function (host) {
      indicador = window.TemisUI.indicadorGuardado();
      host.innerHTML = plantilla();
      vincular(host);
    }
  });

  window.TemisSeguimiento = { resumen: resumen, fmtFecha: fmtFecha, nombreIndicador: nombreIndicador, unidadDe: unidadDe };
})();
