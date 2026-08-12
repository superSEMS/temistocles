/* ==========================================================================
   TEMÍSTOCLES · arbol-objetivos.js
   Módulo "Árbol de objetivos" (fase 5).

   El espejo en positivo del árbol de problemas, con su misma estructura:
     problema central → objetivo central
     causas  → medios   ·  sub-causas  → sub-medios
     efectos → fines    ·  sub-efectos → sub-fines

   Hereda del árbol de problemas todo lo que ya se decidió allá —se
   escribe directamente sobre el dibujo, campos que crecen, resaltado de
   rama, atajos de teclado, ancho amplio, sub-niveles lado a lado— y suma
   lo propio de esta fase:

   · LA ESTRUCTURA NO SE ELIGE AQUÍ. Viene del árbol de problemas y es
     fija: por eso no hay selectores. Ésa es justamente la garantía que
     hace que la matriz de estrategias (fase 6) no tenga renglones
     huérfanos.
   · LA GENERACIÓN ES EXPLÍCITA. Nunca ocurre sola: sobrescribiría
     redacciones ya trabajadas. Se pide con un botón y, si ya había texto,
     se avisa antes.
   · LOS ENUNCIADOS SE COPIAN TAL CUAL y se reescriben aquí en positivo.
     Traducir "en positivo" automáticamente no es fiable en español, y
     además el trabajo de reescribir es justo el que enseña el método. El
     módulo señala cuáles siguen sin transformar.

   Como el de problemas, no se indexa por periodo lectivo.
   ========================================================================== */

(function () {
  'use strict';

  var T = window.Temistocles;
  var A = window.TemisArbol;      /* mecánica compartida con el árbol de problemas */
  var indicador = null;
  var programarGuardado = null;

  /* Preferencia de la sesión, no dato del plantel: mostrar bajo cada
     recuadro el enunciado del que proviene. */
  var mostrarOrigen = false;

  /* Un objetivo enunciado en negativo es el error más común de esta fase
     —se "traduce" quitando el "no" y queda a medias—. Como en la fase 4,
     se detecta para aconsejar, nunca para bloquear. */
  var PATRON_NEGATIVO = /(^|\s)(no|sin|falta|faltan|carencia|carencias|ausencia|escasez|escaso|escasos|deterioro|bajo|baja|poco|pocos|limitado|limitados)(\s|$)|insuficient|deficient/i;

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
     Datos
     --------------------------------------------------------------------- */
  function ramaVacia() { return { texto: '', subs: [] }; }

  function normalizarSimetria(o) {
    var ramas = Math.max(o.medios.length, o.fines.length);
    while (o.medios.length < ramas) o.medios.push(ramaVacia());
    while (o.fines.length < ramas) o.fines.push(ramaVacia());

    for (var i = 0; i < ramas; i++) {
      if (!Array.isArray(o.medios[i].subs)) o.medios[i].subs = [];
      if (!Array.isArray(o.fines[i].subs)) o.fines[i].subs = [];
      var subs = Math.max(o.medios[i].subs.length, o.fines[i].subs.length);
      while (o.medios[i].subs.length < subs) o.medios[i].subs.push('');
      while (o.fines[i].subs.length < subs) o.fines[i].subs.push('');
    }
  }

  function objetivos() {
    var d = T.datos();
    if (!d.arbolObjetivos || typeof d.arbolObjetivos !== 'object') {
      d.arbolObjetivos = { central: '', medios: [], fines: [] };
    }
    var o = d.arbolObjetivos;
    if (typeof o.central !== 'string') o.central = '';
    if (!Array.isArray(o.medios)) o.medios = [];
    if (!Array.isArray(o.fines)) o.fines = [];
    normalizarSimetria(o);
    return o;
  }

  function problemas() {
    var p = T.datos().arbolProblemas;
    if (!p || typeof p !== 'object') return { central: '', causas: [], efectos: [] };
    return {
      central: typeof p.central === 'string' ? p.central : '',
      causas: Array.isArray(p.causas) ? p.causas : [],
      efectos: Array.isArray(p.efectos) ? p.efectos : []
    };
  }

  function tieneContenido(p) {
    if (String(p.central || '').trim()) return true;
    return p.causas.some(function (c) {
      return String(c.texto || '').trim() || (c.subs || []).some(function (s) { return String(s || '').trim(); });
    });
  }

  function generado(o) {
    return o.medios.length > 0 || String(o.central || '').trim();
  }

  /* Cuántos enunciados trae el árbol de problemas: el central, cada causa
     con su efecto y cada sub-causa con su sub-efecto. */
  function cuentaEnunciados(p) {
    var total = 1 + p.causas.length * 2;
    for (var i = 0; i < p.causas.length; i++) total += (p.causas[i].subs || []).length * 2;
    return total;
  }

  /* Forma comparable de un árbol: cuántas ramas y cuántos sub-niveles
     tiene cada una. Si la del árbol de problemas cambió después de
     generar, este módulo quedó desfasado y hay que avisarlo. */
  function forma(ramas) {
    return ramas.map(function (r) { return (r.subs || []).length; }).join(',');
  }
  function desfasado(p, o) {
    return generado(o) && forma(p.causas) !== forma(o.medios);
  }

  /* Copia literal, no traducción: reescribir en positivo es el trabajo que
     enseña el método, y hacerlo por máquina en español no es fiable. */
  function generar(p, o) {
    o.central = p.central;
    o.medios = p.causas.map(function (c) { return { texto: c.texto, subs: (c.subs || []).slice() }; });
    o.fines = p.efectos.map(function (e) { return { texto: e.texto, subs: (e.subs || []).slice() }; });
    normalizarSimetria(o);
  }

  /* ---------------------------------------------------------------------
     Origen de cada enunciado y avance de la transformación
     --------------------------------------------------------------------- */
  function origenDe(p, lado, rama, sub) {
    var lista = lado === 'medios' ? p.causas : p.efectos;
    if (lado === 'central') return p.central;
    var r = lista[rama];
    if (!r) return '';
    return sub === undefined ? (r.texto || '') : ((r.subs || [])[sub] || '');
  }

  function igualAlOrigen(valor, origen) {
    var a = String(valor || '').trim(), b = String(origen || '').trim();
    return !!b && a === b;
  }

  /* Cuántos enunciados ya se reescribieron: los que tienen texto y ya no
     dicen lo mismo que su origen. Es el avance real de esta fase. */
  function avance(p, o) {
    var total = 0, hechos = 0;

    function revisar(valor, origen) {
      total++;
      var v = String(valor || '').trim();
      if (v && !igualAlOrigen(v, origen)) hechos++;
    }

    revisar(o.central, p.central);
    for (var i = 0; i < o.medios.length; i++) {
      revisar(o.medios[i].texto, origenDe(p, 'medios', i));
      revisar(o.fines[i].texto, origenDe(p, 'fines', i));
      for (var j = 0; j < o.medios[i].subs.length; j++) {
        revisar(o.medios[i].subs[j], origenDe(p, 'medios', i, j));
        revisar(o.fines[i].subs[j], origenDe(p, 'fines', i, j));
      }
    }
    return { total: total, hechos: hechos };
  }

  /* ---------------------------------------------------------------------
     Plantilla
     --------------------------------------------------------------------- */
  function plantilla() {
    var p = problemas();
    var o = objetivos();

    if (!tieneContenido(p)) {
      return '<div class="modulo">' + tarjetaSinOrigen() + '</div>';
    }

    return (
      '<div class="modulo modulo--amplio">' +
        tarjetaTransformacion(p, o) +
        (generado(o) ? tarjetaArbol(p, o) : '') +
      '</div>'
    );
  }

  function tarjetaSinOrigen() {
    return (
      '<section class="tarjeta">' +
        '<h3 class="seccion__titulo">Árbol de objetivos</h3>' +
        '<p class="seccion__ayuda">Este árbol es el espejo en positivo del árbol de problemas y conserva su misma estructura de ramas, así que se construye a partir de él.</p>' +
        '<div class="vacio">' +
          '<p class="vacio__titulo">Todavía no hay un árbol de problemas</p>' +
          '<p class="vacio__texto">Redacta primero el problema central y al menos una causa con su efecto. En cuanto los tengas, podrás generar aquí el árbol de objetivos.</p>' +
        '</div>' +
        '<div style="margin-top:16px"><button type="button" class="btn btn--linea btn--sm" id="btn-ir-problemas">Ir al árbol de problemas</button></div>' +
      '</section>'
    );
  }

  /* --- La transformación: estado, generación y avance --- */
  function tarjetaTransformacion(p, o) {
    var yaGenerado = generado(o);
    var av = avance(p, o);

    var aviso = '';
    if (desfasado(p, o)) {
      aviso =
        '<p class="nota-suave nota-suave--dorada">El árbol de problemas cambió de estructura después de generar éste: allá hay <strong>' +
        p.causas.length + '</strong> ' + (p.causas.length === 1 ? 'rama' : 'ramas') + ' y aquí <strong>' + o.medios.length + '</strong>. ' +
        'Vuelve a generar para sincronizarlos; se sustituirán las redacciones de este árbol.</p>';
    }

    var cuerpo = yaGenerado
      ? aviso +
        '<div class="transformacion">' +
          '<div class="transformacion__avance">' +
            '<span class="transformacion__cifra">' + av.hechos + ' de ' + av.total + '</span>' +
            '<span class="transformacion__rotulo">enunciados reescritos en positivo</span>' +
          '</div>' +
          '<button type="button" class="btn btn--linea btn--sm" id="btn-generar">Volver a generar desde el árbol de problemas</button>' +
        '</div>'
      : '<div class="transformacion">' +
          '<button type="button" class="btn btn--primario btn--sm" id="btn-generar">Generar árbol de objetivos</button>' +
          '<p class="transformacion__rotulo">Se copiarán los ' + cuentaEnunciados(p) + ' enunciados del árbol de problemas con su misma estructura, para que los reescribas aquí en positivo.</p>' +
        '</div>';

    return (
      '<section class="tarjeta">' +
        '<h3 class="seccion__titulo">Del problema al objetivo</h3>' +
        '<p class="seccion__ayuda">Cada elemento del árbol de problemas se enuncia aquí como la <strong>situación deseada</strong>: el problema central se vuelve el objetivo central, las causas se vuelven los medios para alcanzarlo y los efectos, los fines que se lograrán. La estructura de ramas no se toca —viene heredada— y por eso cada sub-medio tendrá siempre su sub-fin en la matriz de estrategias.</p>' +
        cuerpo +
      '</section>'
    );
  }

  /* --- El árbol --- */
  function tarjetaArbol(p, o) {
    return (
      '<section class="tarjeta">' +
        '<div class="seccion__cabeza">' +
          '<h3 class="seccion__titulo">El árbol de objetivos</h3>' +
          '<label class="opcion-check opcion-check--mini' + (mostrarOrigen ? ' marcado' : '') + '">' +
            '<input type="checkbox" id="chk-origen"' + (mostrarOrigen ? ' checked' : '') + '>' +
            '<span>Mostrar el enunciado de origen</span>' +
          '</label>' +
        '</div>' +
        '<p class="seccion__ayuda">Reescribe cada recuadro como la situación deseada, no como la actividad para lograrla: «los docentes aplican evaluación formativa», no «capacitar a los docentes». <strong>Enter</strong> salta al siguiente recuadro; <strong>Mayús+Enter</strong>, un salto de línea.</p>' +
        '<div class="arbol-envoltura">' + vistaArbol(p, o) + '</div>' +
      '</section>'
    );
  }

  /* Recién generado, los diecisiete enunciados están pendientes por
     definición. Decirlo en un párrafo bajo cada recuadro duplicaría la
     altura de todos y volvería el árbol ilegible justo cuando hay que
     leerlo entero, así que "pendiente" es una marca junto a la etiqueta y
     el conteo agregado vive arriba. El consejo escrito se reserva para lo
     que sí es un hallazgo: un enunciado ya reescrito pero aún en negativo. */
  function estaPendiente(valor, origen) {
    return igualAlOrigen(valor, origen);
  }

  function pieNodo(valor, origen) {
    var pie = '';
    var pendiente = estaPendiente(valor, origen);

    if (!pendiente && String(valor || '').trim() && PATRON_NEGATIVO.test(valor)) {
      pie += '<p class="nodo__aviso">Parece seguir en negativo. Describe la situación lograda.</p>';
    }
    /* Si el texto todavía es el de origen, repetirlo debajo no informa. */
    if (mostrarOrigen && !pendiente && String(origen || '').trim()) {
      pie += '<p class="arbol__origen"><span>En el árbol de problemas</span>' + T.esc(origen) + '</p>';
    }
    return pie;
  }

  function vistaArbol(p, o) {
    var columnasFines = '', columnasMedios = '';

    for (var i = 0; i < o.medios.length; i++) {
      var n = i + 1;
      var subFines = '', subMedios = '';

      for (var j = 0; j < o.medios[i].subs.length; j++) {
        var m = n + '.' + (j + 1);
        subFines += A.nodo({
          clase: 'arbol__nodo--sub arbol__nodo--fin', rama: i, etiqueta: 'Sub-fin ' + m,
          valor: o.fines[i].subs[j], placeholder: '¿Y eso qué logrará?',
          marca: estaPendiente(o.fines[i].subs[j], origenDe(p, 'fines', i, j)) ? 'pendiente' : '',
          pie: pieNodo(o.fines[i].subs[j], origenDe(p, 'fines', i, j)),
          attrs: ' data-campo="sub" data-lado="fines" data-rama="' + i + '" data-sub="' + j + '"'
        });
        subMedios += A.nodo({
          clase: 'arbol__nodo--sub arbol__nodo--medio', rama: i, etiqueta: 'Sub-medio ' + m,
          valor: o.medios[i].subs[j], placeholder: '¿Qué hará falta para ese medio?',
          marca: estaPendiente(o.medios[i].subs[j], origenDe(p, 'medios', i, j)) ? 'pendiente' : '',
          pie: pieNodo(o.medios[i].subs[j], origenDe(p, 'medios', i, j)),
          attrs: ' data-campo="sub" data-lado="medios" data-rama="' + i + '" data-sub="' + j + '"'
        });
      }

      var anchoRama = ' data-rama-col="' + i + '" style="--subs:' + o.medios[i].subs.length + '"';

      columnasFines +=
        '<div class="arbol__rama"' + anchoRama + '>' +
          (subFines ? '<div class="arbol__subs">' + subFines + '</div><span class="arbol__enlace"></span>' : '') +
          A.nodo({
            clase: 'arbol__nodo--fin', rama: i, etiqueta: 'Fin ' + n,
            valor: o.fines[i].texto, placeholder: '¿Qué se logrará?',
            marca: estaPendiente(o.fines[i].texto, origenDe(p, 'fines', i)) ? 'pendiente' : '',
            pie: pieNodo(o.fines[i].texto, origenDe(p, 'fines', i)),
            attrs: ' data-campo="nivel1" data-lado="fines" data-rama="' + i + '"'
          }) +
        '</div>';

      columnasMedios +=
        '<div class="arbol__rama"' + anchoRama + '>' +
          A.nodo({
            clase: 'arbol__nodo--medio', rama: i, etiqueta: 'Medio ' + n,
            valor: o.medios[i].texto, placeholder: '¿Cuál es la situación deseada?',
            marca: estaPendiente(o.medios[i].texto, origenDe(p, 'medios', i)) ? 'pendiente' : '',
            pie: pieNodo(o.medios[i].texto, origenDe(p, 'medios', i)),
            attrs: ' data-campo="nivel1" data-lado="medios" data-rama="' + i + '"'
          }) +
          (subMedios ? '<span class="arbol__enlace"></span><div class="arbol__subs">' + subMedios + '</div>' : '') +
        '</div>';
    }

    var central = String(o.central || '').trim();

    return (
      '<div class="arbol arbol--objetivos">' +
        (columnasFines
          ? '<p class="arbol__nivel">Fines · ¿Qué se logrará con el objetivo?</p>' +
            '<div class="arbol__ramas arbol__ramas--efectos">' + columnasFines + '</div>' +
            '<span class="arbol__tronco"></span>'
          : '') +
        '<div class="arbol__central' + (central ? '' : ' arbol__central--vacio') + '">' +
          '<span class="arbol__etiqueta">Objetivo central' +
            (estaPendiente(o.central, p.central) ? '<em class="arbol__marca">pendiente</em>' : '') +
          '</span>' +
          '<textarea rows="1" class="arbol__campo" data-campo="central" aria-label="Objetivo central"' +
            ' placeholder="¿Cuál es la situación deseada? Enúnciala como un logro, no como una actividad.">' + T.esc(o.central) + '</textarea>' +
        '</div>' +
        pieCentral(o, p) +
        (columnasMedios
          ? '<span class="arbol__tronco"></span>' +
            '<div class="arbol__ramas arbol__ramas--causas">' + columnasMedios + '</div>' +
            '<p class="arbol__nivel">Medios · ¿Cómo se alcanzará?</p>'
          : '') +
      '</div>'
    );
  }

  function pieCentral(o, p) {
    return pieNodo(o.central, p.central);
  }

  /* ---------------------------------------------------------------------
     Vinculación
     --------------------------------------------------------------------- */
  function escribirEn(o, el) {
    var campo = el.getAttribute('data-campo');
    if (campo === 'central') { o.central = el.value; return; }
    var rama = o[el.getAttribute('data-lado')][Number(el.getAttribute('data-rama'))];
    if (campo === 'sub') rama.subs[Number(el.getAttribute('data-sub'))] = el.value;
    else rama.texto = el.value;
  }

  function vincular(host) {
    var p = problemas();
    var o = objetivos();

    A.vigilarAncho(host);
    A.delegarFoco(host, {
      alEntrar: function (el) { A.marcarRama(host, el.getAttribute('data-rama')); },
      alSalir: function (el) { refrescarPie(host, el); A.marcarRama(host, null); }
    });

    var irProblemas = host.querySelector('#btn-ir-problemas');
    if (irProblemas) irProblemas.addEventListener('click', function () {
      location.hash = '#arbol-problemas';
    });

    var btnGenerar = host.querySelector('#btn-generar');
    if (btnGenerar) btnGenerar.addEventListener('click', function () {
      var av = avance(p, o);
      /* Generar sobrescribe: sólo se advierte si hay trabajo que perder. */
      if (av.hechos && !window.confirm(
        'Ya reescribiste ' + av.hechos + ' enunciado' + (av.hechos === 1 ? '' : 's') + ' en este árbol.\n\n' +
        'Volver a generar los sustituye por los del árbol de problemas y tendrás que reescribirlos.\n\n¿Quieres continuar?'
      )) return;
      generar(p, o);
      alEditarAhora();
      T.aviso('Árbol de objetivos generado · reescribe cada enunciado en positivo');
      rerenderizar(host);
    });

    var chkOrigen = host.querySelector('#chk-origen');
    if (chkOrigen) chkOrigen.addEventListener('change', function () {
      mostrarOrigen = chkOrigen.checked;
      rerenderizar(host);
    });

    var campos = Array.prototype.slice.call(host.querySelectorAll('.arbol__campo'));
    campos.forEach(function (el, indice) {
      A.ajustarAlto(el);

      el.addEventListener('input', function () {
        escribirEn(o, el);
        A.ajustarAlto(el);
        el.closest('.arbol__nodo, .arbol__central').classList.toggle(
          el.getAttribute('data-campo') === 'central' ? 'arbol__central--vacio' : 'arbol__nodo--vacio',
          !el.value.trim()
        );
        alEditar();
        refrescarAvance(host, p, o);
      });

      /* La estructura no se toca aquí, así que Enter no agrega nada:
         avanza al siguiente recuadro, que es el gesto útil cuando se está
         reescribiendo el árbol entero de corrido. */
      el.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Enter' || ev.shiftKey) return;
        ev.preventDefault();
        var siguiente = campos[indice + 1];
        if (siguiente) siguiente.focus();
      });
    });
  }

  /* El pie de cada recuadro (aviso y origen) se reevalúa al salir del
     campo, no mientras se teclea. */
  function refrescarPie(host, el) {
    var p = problemas();
    var caja = el.closest('.arbol__nodo') || el.closest('.arbol__central');
    if (!caja) return;

    var esCentral = caja.classList.contains('arbol__central');
    var contenedor = esCentral ? caja.parentNode : caja;
    contenedor.querySelectorAll(':scope > .nodo__aviso, :scope > .arbol__origen').forEach(function (n) { n.remove(); });

    var origen = esCentral
      ? p.central
      : origenDe(p, el.getAttribute('data-lado'), Number(el.getAttribute('data-rama')),
                 el.getAttribute('data-campo') === 'sub' ? Number(el.getAttribute('data-sub')) : undefined);

    /* La marca "pendiente" también deja de valer en cuanto el texto deja
       de ser el de origen: se actualiza aquí y no sólo al redibujar. */
    var etiqueta = caja.querySelector('.arbol__etiqueta');
    if (etiqueta) {
      var marca = etiqueta.querySelector('.arbol__marca');
      var pendiente = estaPendiente(el.value, origen);
      if (pendiente && !marca) {
        etiqueta.insertAdjacentHTML('beforeend', '<em class="arbol__marca">pendiente</em>');
      } else if (!pendiente && marca) {
        marca.remove();
      }
    }

    var html = pieNodo(el.value, origen);
    if (!html) return;
    if (esCentral) caja.insertAdjacentHTML('afterend', html);
    else caja.insertAdjacentHTML('beforeend', html);
  }

  /* El contador de avance se actualiza en vivo, sin redibujar el árbol. */
  function refrescarAvance(host, p, o) {
    var cifra = host.querySelector('.transformacion__cifra');
    if (!cifra) return;
    var av = avance(p, o);
    cifra.textContent = av.hechos + ' de ' + av.total;
  }

  function rerenderizar(host) {
    host.innerHTML = plantilla();
    vincular(host);
  }

  /* ---------------------------------------------------------------------
     Registro del módulo
     --------------------------------------------------------------------- */
  T.registrarModulo({
    id: 'arbol-objetivos',
    orden: 4,
    paso: 'IV',
    etiqueta: 'Árbol de objetivos',
    titulo: 'Árbol de objetivos',
    subtitulo: 'Transformación del árbol de problemas en objetivo central, medios y fines.',
    icono: 'M12 21V8m0 0 4 3m-4-3-4 3M12 3a2.5 2.5 0 0 1 0 5 2.5 2.5 0 0 1 0-5ZM4 14h4v7H4zM16 14h4v7h-4z',
    fase: 5,

    render: function (host) {
      indicador = window.TemisUI.indicadorGuardado();
      host.innerHTML = plantilla();
      vincular(host);
    }
  });
})();
