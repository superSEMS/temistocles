/* ==========================================================================
   TEMÍSTOCLES · logo.js
   Procesamiento del logo institucional SEP: se elimina el fondo blanco
   pixel a pixel mediante Canvas API (no mix-blend-mode), de modo que la
   transparencia sobreviva a las exportaciones a PDF de la fase 6.
   ========================================================================== */

(function () {
  'use strict';

  var UMBRAL = 238;    /* a partir de este valor RGB el pixel se considera fondo */
  var SUAVE  = 214;    /* zona de transición: transparencia proporcional        */
  var cache = {};      /* variante → dataURL ya procesado                       */

  /* variante:
       "transparente" → color original sobre fondo transparente (superficies claras)
       "claro"        → versión monocromática en blanco (superficies oscuras)      */
  function procesar(origen, variante) {
    variante = variante || 'transparente';
    return new Promise(function (resolver, rechazar) {
      if (cache[variante]) { resolver(cache[variante]); return; }

      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        try {
          var lienzo = document.createElement('canvas');
          lienzo.width = img.naturalWidth;
          lienzo.height = img.naturalHeight;
          var ctx = lienzo.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0);

          var datos = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
          var p = datos.data;

          for (var i = 0; i < p.length; i += 4) {
            var r = p[i], g = p[i + 1], b = p[i + 2];
            var min = r < g ? (r < b ? r : b) : (g < b ? g : b);
            var max = r > g ? (r > b ? r : b) : (g > b ? g : b);

            var cromatico = (max - min) > 22;

            /* Fondo: sólo el gris/blanco se vuelve transparente; el color se conserva. */
            if (!cromatico) {
              if (min >= UMBRAL) {
                p[i + 3] = 0;
              } else if (min > SUAVE) {
                var factor = (min - SUAVE) / (UMBRAL - SUAVE);
                p[i + 3] = Math.round(p[i + 3] * (1 - factor));
              }
            }

            /* Versión monocromática: lo que quedó visible se lleva a blanco,
               conservando el canal alfa para no perder el detalle del escudo. */
            if (variante === 'claro' && p[i + 3] > 0) {
              p[i] = 255; p[i + 1] = 255; p[i + 2] = 255;
            }
          }

          ctx.putImageData(datos, 0, 0);
          cache[variante] = lienzo.toDataURL('image/png');
          resolver(cache[variante]);
        } catch (e) {
          rechazar(e);
        }
      };
      img.onerror = function () { rechazar(new Error('No se pudo cargar el logo institucional.')); };
      img.src = origen;
    });
  }

  /* Coloca el logo en cada contenedor [data-logo-sep] del documento, según la
     variante indicada en data-logo-variante:
       claro → monocromático blanco, para los fondos verde institucional
       panel → color original sobre placa blanca (definida en CSS)
       (sin atributo) → color original con fondo transparente */
  function montar(raiz) {
    var origen = window.LOGO_SEP_B64;
    if (!origen) return;
    var destinos = (raiz || document).querySelectorAll('[data-logo-sep]');

    for (var i = 0; i < destinos.length; i++) {
      montarUno(destinos[i], origen);
    }
  }

  function montarUno(destino, origen) {
    if (destino.querySelector('img')) return;
    var variante = destino.getAttribute('data-logo-variante') === 'claro' ? 'claro' : 'transparente';

    procesar(origen, variante).then(function (url) {
      pintar(destino, url);
    }).catch(function () {
      /* Si el procesado falla (p. ej. lienzo bloqueado), se usa el original. */
      pintar(destino, origen);
    });
  }

  function pintar(destino, url) {
    if (destino.querySelector('img')) return;
    var img = document.createElement('img');
    img.src = url;
    img.alt = 'Secretaría de Educación Pública';
    destino.appendChild(img);
  }

  window.TemisLogo = {
    montar: montar,
    procesar: function (variante) { return procesar(window.LOGO_SEP_B64, variante); }
  };
})();
