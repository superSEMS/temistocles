/* ==========================================================================
   TEMÍSTOCLES · arbol-comun.js
   Mecánica compartida por los dos árboles: el de problemas (fase 4) y el
   de objetivos (fase 5).

   Ambos dibujan la misma figura —lo que se desprende hacia arriba, lo que
   sostiene hacia abajo— y se escriben directamente sobre ella. Lo que
   cambia entre ellos es el significado (qué se pregunta, qué se advierte,
   de dónde sale la estructura), no el mecanismo. Aquí vive sólo el
   mecanismo, porque tiene sutilezas que no conviene tener duplicadas:

     · El alto de cada campo se calcula con el ancho que tiene en ese
       instante. Si el ancho cambia después, el alto queda corto y —con el
       desbordamiento oculto— el texto se recorta sin aviso.
     · El foco debe delegarse con focusin/focusout, que sí burbujean, y
       una sola vez por contenedor: los módulos se redibujan y las
       escuchas se irían acumulando.

   Los dos módulos se pintan dentro del mismo contenedor, así que las
   escuchas se instalan una vez y despachan al módulo activo.
   ========================================================================== */

(function () {
  'use strict';

  var manejadorFoco = null;

  function ajustarAlto(el) {
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  }

  function ajustarTodos(host) {
    host.querySelectorAll('.arbol__campo').forEach(ajustarAlto);
  }

  /* Remide los campos ante cualquier cambio de ancho del contenedor. Los
     cambios de alto se ignoran: los provoca el propio ajuste y atenderlos
     sería un bucle. */
  function vigilarAncho(host) {
    if (host.__temisArbolAncho || typeof ResizeObserver === 'undefined') return;
    var anchoPrevio = Math.round(host.getBoundingClientRect().width);

    host.__temisArbolAncho = new ResizeObserver(function (entradas) {
      var ancho = Math.round(entradas[0].contentRect.width);
      if (ancho === anchoPrevio) return;
      anchoPrevio = ancho;
      ajustarTodos(host);
    });
    host.__temisArbolAncho.observe(host);
  }

  /* Resalta una rama completa —sus dos mitades y su control— porque en el
     dibujo los dos extremos de una misma rama quedan lejos. */
  function marcarRama(host, rama) {
    host.querySelectorAll('[data-rama-col], [data-resalta-rama]').forEach(function (el) {
      var propia = el.getAttribute('data-rama-col') || el.getAttribute('data-resalta-rama');
      el.classList.toggle('rama-activa', rama !== null && propia === String(rama));
    });
  }

  /* `manejador` es { alEntrar(el), alSalir(el) }. Se reemplaza en cada
     render para que las escuchas —instaladas una sola vez— actúen sobre
     el módulo que esté a la vista. */
  function delegarFoco(host, manejador) {
    manejadorFoco = manejador;
    if (host.__temisArbolFoco) return;
    host.__temisArbolFoco = true;

    host.addEventListener('focusin', function (ev) {
      var el = ev.target.closest && ev.target.closest('.arbol__campo');
      if (el && manejadorFoco && manejadorFoco.alEntrar) manejadorFoco.alEntrar(el);
    });

    host.addEventListener('focusout', function (ev) {
      var el = ev.target.closest && ev.target.closest('.arbol__campo');
      if (el && manejadorFoco && manejadorFoco.alSalir) manejadorFoco.alSalir(el);
    });
  }

  /* Un recuadro del árbol: etiqueta, campo que crece con su contenido y,
     si el módulo lo pide, una nota debajo (aviso didáctico u origen). */
  function nodo(cfg) {
    var T = window.Temistocles;
    var valor = String(cfg.valor || '');
    return (
      '<div class="arbol__nodo ' + cfg.clase + (valor.trim() ? '' : ' arbol__nodo--vacio') + '"' +
        (cfg.rama === undefined ? '' : ' data-rama-nodo="' + cfg.rama + '"') + '>' +
        '<span class="arbol__etiqueta">' + T.esc(cfg.etiqueta) +
          (cfg.marca ? '<em class="arbol__marca">' + T.esc(cfg.marca) + '</em>' : '') +
        '</span>' +
        '<textarea rows="1" class="arbol__campo" placeholder="' + T.esc(cfg.placeholder) + '"' +
          ' aria-label="' + T.esc(cfg.etiqueta) + '"' + (cfg.attrs || '') + '>' + T.esc(valor) + '</textarea>' +
        (cfg.pie || '') +
      '</div>'
    );
  }

  window.TemisArbol = {
    ajustarAlto: ajustarAlto,
    ajustarTodos: ajustarTodos,
    vigilarAncho: vigilarAncho,
    marcarRama: marcarRama,
    delegarFoco: delegarFoco,
    nodo: nodo
  };
})();
