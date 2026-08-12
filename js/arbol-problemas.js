/* ==========================================================================
   TEMÍSTOCLES · arbol-problemas.js
   Módulo "Árbol de problemas" (fase 4).

   Se escribe DIRECTAMENTE sobre el dibujo del árbol: no hay formulario
   aparte. Quien nunca ha hecho un árbol de problemas ve, mientras
   redacta, que está escribiendo dentro de una estructura con un arriba
   —lo que el problema provoca— y un abajo —lo que lo origina—. La
   herramienta es también material didáctico para enseñar el método a los
   equipos directivos, así que cada decisión favorece la comprensión sobre
   la densidad.

   La forma se decide antes que el contenido: los selectores de
   "Estructura del árbol" fijan cuántas causas y efectos habrá (máximo 5)
   y cuántos sub-niveles tendrá cada rama, de forma independiente.

   REGLA DE SIMETRÍA: hay tantos efectos como causas, y el Efecto N tiene
   tantos sub-efectos como sub-causas tenga la Causa N. No se valida
   después: se garantiza por construcción, porque toda operación de
   estructura actúa sobre ambos lados a la vez. De ella dependen el árbol
   de objetivos (fase 5) y la matriz de estrategias (fase 6), donde cada
   renglón es un par sub-medio N.M ↔ sub-fin N.M.

   El árbol no se indexa por periodo lectivo: es un ejercicio de
   diagnóstico que el plantel refina en el tiempo, no una cifra que se
   reporte cada semestre.
   ========================================================================== */

(function () {
  'use strict';

  var T = window.Temistocles;
  var A = window.TemisArbol;      /* mecánica compartida con el árbol de objetivos */
  var indicador = null;
  var programarGuardado = null;

  /* Más allá de cinco ramas el dibujo deja de leerse en pantalla y no cabe
     en una hoja. El límite es deliberado, no técnico. */
  var MAX_RAMAS = 5;
  var MAX_SUBNIVELES = 4;

  /* Último campo del árbol donde estuvo el cursor: las señales del
     diagnóstico se insertan ahí. */
  var ultimoCampo = null;

  /* Enunciar el problema como la ausencia de su solución —"falta de
     capacitación"— es el error más frecuente de quien empieza. Se detecta
     para aconsejar, nunca para bloquear. */
  var PATRON_AUSENCIA = /(^|\s)(falta|faltan|carencia|carencias|ausencia|escasez|insuficiencia)(\s|$)|\bno\s+(hay|existe|existen|se\s+cuenta|cuenta)\b/i;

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
     Datos y simetría
     --------------------------------------------------------------------- */
  function ramaVacia() { return { texto: '', subs: [] }; }

  /* Restituye la simetría por si el dato viniera de un esquema anterior o
     quedara a medias: iguala el número de ramas y, dentro de cada una, el
     número de sub-niveles de ambos lados, sin perder textos existentes. */
  function normalizarSimetria(a) {
    var ramas = Math.max(a.causas.length, a.efectos.length);
    while (a.causas.length < ramas) a.causas.push(ramaVacia());
    while (a.efectos.length < ramas) a.efectos.push(ramaVacia());

    for (var i = 0; i < ramas; i++) {
      if (!Array.isArray(a.causas[i].subs)) a.causas[i].subs = [];
      if (!Array.isArray(a.efectos[i].subs)) a.efectos[i].subs = [];
      var subs = Math.max(a.causas[i].subs.length, a.efectos[i].subs.length);
      while (a.causas[i].subs.length < subs) a.causas[i].subs.push('');
      while (a.efectos[i].subs.length < subs) a.efectos[i].subs.push('');
    }
  }

  function arbol() {
    var d = T.datos();
    if (!d.arbolProblemas || typeof d.arbolProblemas !== 'object') {
      d.arbolProblemas = { central: '', causas: [], efectos: [] };
    }
    var a = d.arbolProblemas;
    if (typeof a.central !== 'string') a.central = '';
    if (!Array.isArray(a.causas)) a.causas = [];
    if (!Array.isArray(a.efectos)) a.efectos = [];
    normalizarSimetria(a);
    return a;
  }

  function totalSubNiveles(a) {
    var total = 0;
    for (var i = 0; i < a.causas.length; i++) total += a.causas[i].subs.length;
    return total;
  }

  /* Reducir la estructura borra trabajo. Antes de hacerlo se dice
     exactamente qué se va a perder: quien baja un selector rara vez
     quiere perder lo que ya redactó. */
  function confirmarPerdida(textos) {
    var conTexto = textos.filter(function (t) { return String(t || '').trim(); });
    if (!conTexto.length) return true;
    return window.confirm(
      'Se eliminarán ' + conTexto.length + ' enunciado' + (conTexto.length === 1 ? '' : 's') + ' ya redactado' + (conTexto.length === 1 ? '' : 's') + ':\n\n· ' +
      conTexto.join('\n· ') + '\n\n¿Quieres continuar?'
    );
  }

  function fijarNumeroRamas(a, destino) {
    destino = Math.max(0, Math.min(MAX_RAMAS, destino));
    if (destino === a.causas.length) return false;

    if (destino < a.causas.length) {
      var perdidos = [];
      for (var i = destino; i < a.causas.length; i++) {
        perdidos = perdidos.concat([a.causas[i].texto, a.efectos[i].texto], a.causas[i].subs, a.efectos[i].subs);
      }
      if (!confirmarPerdida(perdidos)) return false;
      a.causas.length = destino;
      a.efectos.length = destino;
    } else {
      while (a.causas.length < destino) { a.causas.push(ramaVacia()); a.efectos.push(ramaVacia()); }
    }
    return true;
  }

  function fijarSubNiveles(a, rama, destino) {
    destino = Math.max(0, Math.min(MAX_SUBNIVELES, destino));
    var causa = a.causas[rama], efecto = a.efectos[rama];
    if (!causa || destino === causa.subs.length) return false;

    if (destino < causa.subs.length) {
      var perdidos = causa.subs.slice(destino).concat(efecto.subs.slice(destino));
      if (!confirmarPerdida(perdidos)) return false;
      causa.subs.length = destino;
      efecto.subs.length = destino;
    } else {
      while (causa.subs.length < destino) { causa.subs.push(''); efecto.subs.push(''); }
    }
    return true;
  }

  /* ---------------------------------------------------------------------
     Plantilla
     --------------------------------------------------------------------- */
  function plantilla() {
    var a = arbol();
    /* Este módulo es un diagrama, no un formulario: el tope de ancho
       pensado para columnas de texto lo dejaría estrecho justo donde el
       espacio se aprovecha (árboles de 4 y 5 ramas). */
    return (
      '<div class="modulo modulo--amplio">' +
        tarjetaEstructura(a) +
        tarjetaArbol(a) +
      '</div>'
    );
  }

  function opcionesNumero(maximo, actual, desde) {
    var html = '';
    for (var n = (desde === undefined ? 0 : desde); n <= maximo; n++) {
      html += '<option value="' + n + '"' + (n === actual ? ' selected' : '') + '>' + n + '</option>';
    }
    return html;
  }

  /* --- Estructura: primero se decide la forma, luego se llena --- */
  function tarjetaEstructura(a) {
    var porRama = '';
    for (var i = 0; i < a.causas.length; i++) {
      porRama +=
        '<label class="estructura__rama" data-resalta-rama="' + i + '">' +
          '<span>Rama ' + (i + 1) + '</span>' +
          '<select data-subniveles="' + i + '">' + opcionesNumero(MAX_SUBNIVELES, a.causas[i].subs.length) + '</select>' +
        '</label>';
    }

    var subs = totalSubNiveles(a);
    var resumen = a.causas.length
      ? (subs
          ? subs + ' sub-' + (subs === 1 ? 'nivel' : 'niveles') + ' en total · la matriz de estrategias tendrá ' + subs + ' ' + (subs === 1 ? 'renglón' : 'renglones')
          : 'Sin sub-niveles todavía · la matriz de estrategias se arma con ellos')
      : '';

    return (
      '<section class="tarjeta">' +
        '<h3 class="seccion__titulo">Estructura del árbol</h3>' +
        '<p class="seccion__ayuda">Decide primero la forma y después llénala. Cada rama enlaza una causa con el efecto que le corresponde, y cada sub-nivel enlaza una sub-causa con su sub-efecto: por eso los sub-niveles se fijan por rama y valen para sus dos lados. Puedes trabajar hasta ' + MAX_RAMAS + ' causas y efectos, aunque con 3 o 4 el árbol se mantiene legible.</p>' +
        '<div class="estructura">' +
          '<label class="estructura__principal">' +
            '<span>Causas y efectos</span>' +
            '<select id="sel-ramas">' + opcionesNumero(MAX_RAMAS, a.causas.length) + '</select>' +
          '</label>' +
          (porRama
            ? '<div class="estructura__subs">' +
                '<p class="estructura__rotulo">Sub-niveles de cada rama</p>' +
                '<div class="estructura__ramas">' + porRama + '</div>' +
              '</div>'
            : '') +
        '</div>' +
        (resumen ? '<p class="arbol-resumen">' + T.esc(resumen) + '</p>' : '') +
      '</section>'
    );
  }

  /* --- Señales del diagnóstico: convierte lo capturado en la fase 3 en
     enunciados insertables, para que el árbol se construya sobre
     evidencia y no sobre impresiones --- */
  function panelSenales() {
    var senales = (window.TemisIndicadores && window.TemisIndicadores.senales()) || [];

    var cuerpo = senales.length
      ? '<p class="senales__ayuda">Haz clic en un recuadro del árbol y luego en una señal para insertarla ahí. En guinda, lo que ya está por debajo del umbral de la herramienta.</p>' +
        '<div class="senales__lista">' +
          senales.map(function (s, i) {
            return '<button type="button" class="senal' + (s.alerta ? ' senal--alerta' : '') + '" data-senal="' + i + '">' + T.esc(s.texto) + '</button>';
          }).join('') +
        '</div>'
      : '<p class="senales__ayuda">Aún no hay cifras capturadas en <strong>Indicadores de desempeño</strong> para este periodo. Cuando las haya, aparecerán aquí como enunciados listos para insertarse en el árbol.</p>';

    return (
      '<details class="senales">' +
        '<summary class="senales__titulo">Señales del diagnóstico' +
          (senales.length ? ' <span class="senales__cuenta">' + senales.length + '</span>' : '') +
        '</summary>' +
        cuerpo +
      '</details>'
    );
  }

  /* --- El árbol: superficie única de escritura --- */
  function tarjetaArbol(a) {
    return (
      '<section class="tarjeta">' +
        '<div class="seccion__cabeza">' +
          '<h3 class="seccion__titulo">El árbol</h3>' +
          '<span class="pill pill--ciclo">Escribe sobre el árbol</span>' +
        '</div>' +
        '<p class="seccion__ayuda">Redacta directamente en cada recuadro. Los efectos se desprenden hacia arriba del problema central y las causas lo sostienen hacia abajo. <strong>Enter</strong> agrega un sub-nivel a esa rama; <strong>Mayús+Enter</strong>, un salto de línea.</p>' +
        panelSenales() +
        '<div class="arbol-envoltura">' + vistaArbol(a) + '</div>' +
      '</section>'
    );
  }

  /* En una columna de sub-nivel el consejo completo mide diez renglones y
     deforma el árbol, así que ahí va en versión breve: el ejemplo se da
     una sola vez, donde hay ancho para leerlo. */
  function avisoAusencia(texto, compacto) {
    if (!PATRON_AUSENCIA.test(String(texto || ''))) return '';
    return '<p class="nodo__aviso">' + (compacto
      ? 'Parece la ausencia de una solución. Describe el hecho.'
      : 'Esto parece la ausencia de una solución, no un problema. Describe el hecho: en vez de «falta de capacitación», «los docentes no aplican evaluación formativa».') +
      '</p>';
  }

  function vistaArbol(a) {
    var columnasEfectos = '', columnasCausas = '';

    for (var i = 0; i < a.causas.length; i++) {
      var n = i + 1;
      var subEfectos = '', subCausas = '';

      for (var j = 0; j < a.causas[i].subs.length; j++) {
        var m = n + '.' + (j + 1);
        subEfectos += A.nodo({
          clase: 'arbol__nodo--sub arbol__nodo--efecto', rama: i, etiqueta: 'Sub-efecto ' + m,
          valor: a.efectos[i].subs[j], placeholder: '¿Y eso qué provoca?',
          pie: avisoAusencia(a.efectos[i].subs[j], true),
          attrs: ' data-campo="sub" data-lado="efectos" data-rama="' + i + '" data-sub="' + j + '"'
        });
        subCausas += A.nodo({
          clase: 'arbol__nodo--sub arbol__nodo--causa', rama: i, etiqueta: 'Sub-causa ' + m,
          valor: a.causas[i].subs[j], placeholder: '¿Y por qué ocurre eso?',
          pie: avisoAusencia(a.causas[i].subs[j], true),
          attrs: ' data-campo="sub" data-lado="causas" data-rama="' + i + '" data-sub="' + j + '"'
        });
      }

      /* El ancho mínimo de la columna depende de cuántos sub-niveles
         tenga, porque ahora van lado a lado. */
      var anchoRama = ' data-rama-col="' + i + '" style="--subs:' + a.causas[i].subs.length + '"';

      columnasEfectos +=
        '<div class="arbol__rama"' + anchoRama + '>' +
          (subEfectos ? '<div class="arbol__subs">' + subEfectos + '</div><span class="arbol__enlace"></span>' : '') +
          A.nodo({
            clase: 'arbol__nodo--efecto', rama: i, etiqueta: 'Efecto ' + n,
            valor: a.efectos[i].texto, placeholder: '¿Qué provoca?',
            pie: avisoAusencia(a.efectos[i].texto),
            attrs: ' data-campo="nivel1" data-lado="efectos" data-rama="' + i + '"'
          }) +
        '</div>';

      columnasCausas +=
        '<div class="arbol__rama"' + anchoRama + '>' +
          A.nodo({
            clase: 'arbol__nodo--causa', rama: i, etiqueta: 'Causa ' + n,
            valor: a.causas[i].texto, placeholder: '¿Por qué ocurre?',
            pie: avisoAusencia(a.causas[i].texto),
            attrs: ' data-campo="nivel1" data-lado="causas" data-rama="' + i + '"'
          }) +
          (subCausas ? '<span class="arbol__enlace"></span><div class="arbol__subs">' + subCausas + '</div>' : '') +
        '</div>';
    }

    var sinRamas = !a.causas.length
      ? '<p class="arbol__sin-ramas">Elige arriba cuántas causas y efectos quieres trabajar y aparecerán aquí para escribirlos.</p>'
      : '';

    /* Las ramas van siempre en una sola fila —una columna por rama—: si se
       envolvieran, el dibujo dejaría de leerse como un árbol. Cuando no
       caben, se desplaza en horizontal, igual que las tablas anchas. */
    return (
      '<div class="arbol">' +
        (columnasEfectos
          ? '<p class="arbol__nivel">Efectos · ¿Qué provoca el problema?</p>' +
            '<div class="arbol__ramas arbol__ramas--efectos">' + columnasEfectos + '</div>' +
            '<span class="arbol__tronco"></span>'
          : '') +
        '<div class="arbol__central' + (String(a.central || '').trim() ? '' : ' arbol__central--vacio') + '">' +
          '<span class="arbol__etiqueta">Problema central</span>' +
          '<textarea rows="1" class="arbol__campo" data-campo="central" aria-label="Problema central"' +
            ' placeholder="¿Cuál es el problema? Descríbelo como un hecho concreto y verificable, no como la falta de algo.">' + T.esc(a.central) + '</textarea>' +
        '</div>' +
        avisoAusencia(a.central) +
        (columnasCausas
          ? '<span class="arbol__tronco"></span>' +
            '<div class="arbol__ramas arbol__ramas--causas">' + columnasCausas + '</div>' +
            '<p class="arbol__nivel">Causas · ¿Por qué ocurre el problema?</p>'
          : '') +
        sinRamas +
      '</div>'
    );
  }

  /* ---------------------------------------------------------------------
     Vinculación
     --------------------------------------------------------------------- */
  function escribirEn(a, el) {
    var campo = el.getAttribute('data-campo');
    if (campo === 'central') { a.central = el.value; return; }
    var rama = a[el.getAttribute('data-lado')][Number(el.getAttribute('data-rama'))];
    if (campo === 'sub') rama.subs[Number(el.getAttribute('data-sub'))] = el.value;
    else rama.texto = el.value;
  }

  function vincular(host) {
    var a = arbol();
    A.vigilarAncho(host);
    /* El manejador se reinstala en cada render: las escuchas viven en el
       contenedor, compartido con el árbol de objetivos. */
    A.delegarFoco(host, {
      alEntrar: function (el) { ultimoCampo = el; A.marcarRama(host, el.getAttribute('data-rama')); },
      alSalir: function (el) { refrescarAviso(el); A.marcarRama(host, null); }
    });

    /* --- Estructura --- */
    var selRamas = host.querySelector('#sel-ramas');
    if (selRamas) selRamas.addEventListener('change', function () {
      if (fijarNumeroRamas(a, Number(selRamas.value))) alEditarAhora();
      rerenderizar(host);   /* también restaura el selector si se canceló */
    });

    host.querySelectorAll('[data-subniveles]').forEach(function (el) {
      el.addEventListener('change', function () {
        if (fijarSubNiveles(a, Number(el.getAttribute('data-subniveles')), Number(el.value))) alEditarAhora();
        rerenderizar(host);
      });
    });

    /* Resaltar la rama completa desde su selector: vuelve visible que ese
       número gobierna una columna del dibujo, arriba y abajo. */
    host.querySelectorAll('[data-resalta-rama]').forEach(function (el) {
      var rama = el.getAttribute('data-resalta-rama');
      el.addEventListener('mouseenter', function () { A.marcarRama(host, rama); });
      el.addEventListener('mouseleave', function () { A.marcarRama(host, null); });
    });

    /* --- Escritura sobre el árbol --- */
    host.querySelectorAll('.arbol__campo').forEach(function (el) {
      A.ajustarAlto(el);

      el.addEventListener('input', function () {
        escribirEn(a, el);
        A.ajustarAlto(el);
        el.closest('.arbol__nodo, .arbol__central').classList.toggle(
          el.getAttribute('data-campo') === 'central' ? 'arbol__central--vacio' : 'arbol__nodo--vacio',
          !el.value.trim()
        );
        alEditar();
      });

      /* Enter agrega un sub-nivel a esta rama y salta a él; Mayús+Enter
         deja un salto de línea. En el problema central no aplica: es un
         solo enunciado. */
      el.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Enter' || ev.shiftKey) return;
        ev.preventDefault();
        var rama = el.getAttribute('data-rama');
        if (rama === null) return;
        var i = Number(rama);
        if (a.causas[i].subs.length >= MAX_SUBNIVELES) return;
        var lado = el.getAttribute('data-lado');
        var nuevo = a.causas[i].subs.length;
        a.causas[i].subs.push('');
        a.efectos[i].subs.push('');
        alEditarAhora();
        rerenderizar(host);
        var destino = host.querySelector('[data-campo="sub"][data-lado="' + lado + '"][data-rama="' + i + '"][data-sub="' + nuevo + '"]');
        if (destino) destino.focus();
      });
    });

    /* --- Señales del diagnóstico --- */
    var senales = (window.TemisIndicadores && window.TemisIndicadores.senales()) || [];
    host.querySelectorAll('[data-senal]').forEach(function (btn) {
      /* mousedown, no click: click llega después del blur y ya se habría
         perdido la referencia al campo donde el usuario quiere insertar. */
      btn.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
      btn.addEventListener('click', function () {
        var senal = senales[Number(btn.getAttribute('data-senal'))];
        if (!senal) return;
        if (!ultimoCampo || !host.contains(ultimoCampo)) {
          T.aviso('Primero haz clic en el recuadro del árbol donde quieres insertarla.', 'error');
          return;
        }
        var actual = ultimoCampo.value.trim();
        ultimoCampo.value = actual ? actual + ' ' + senal.texto : senal.texto;
        escribirEn(a, ultimoCampo);
        A.ajustarAlto(ultimoCampo);
        ultimoCampo.closest('.arbol__nodo, .arbol__central').classList.remove('arbol__nodo--vacio', 'arbol__central--vacio');
        refrescarAviso(ultimoCampo);
        alEditarAhora();
        ultimoCampo.focus();
      });
    });
  }

  function refrescarAviso(el) {
    var caja = el.closest('.arbol__nodo') || el.closest('.arbol__central');
    if (!caja) return;
    /* El del problema central cuelga fuera de la caja, para no romper el
       ancho del nodo sólido. */
    var contenedor = caja.classList.contains('arbol__central') ? caja.parentNode : caja;
    var previo = contenedor.querySelector(':scope > .nodo__aviso');
    if (previo) previo.remove();
    /* Mismo criterio que al dibujar: en los sub-niveles, versión breve. */
    var html = avisoAusencia(el.value, caja.classList.contains('arbol__nodo--sub'));
    if (!html) return;
    if (caja.classList.contains('arbol__central')) caja.insertAdjacentHTML('afterend', html);
    else caja.insertAdjacentHTML('beforeend', html);
  }

  function rerenderizar(host) {
    host.innerHTML = plantilla();
    vincular(host);
  }

  /* ---------------------------------------------------------------------
     Registro del módulo
     --------------------------------------------------------------------- */
  T.registrarModulo({
    id: 'arbol-problemas',
    orden: 3,
    paso: 'III',
    etiqueta: 'Árbol de problemas',
    titulo: 'Árbol de problemas',
    subtitulo: 'Problema central, causas y efectos con sus respectivos segundos niveles.',
    icono: 'M12 3v5m0 0H7a2 2 0 0 0-2 2v3m7-5h5a2 2 0 0 1 2 2v3M5 16h4v5H5zM15 16h4v5h-4z',
    fase: 4,

    render: function (host) {
      indicador = window.TemisUI.indicadorGuardado();
      ultimoCampo = null;
      host.innerHTML = plantilla();
      vincular(host);
    }
  });
})();
