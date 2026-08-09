/* ==========================================================================
   TEMÍSTOCLES · arbol-problemas.js
   Módulo "Árbol de problemas" (fase 4).
   Aquí se define la simetría estructural que heredan el árbol de objetivos
   y la tabla de estrategias.
   ========================================================================== */

(function () {
  'use strict';

  var T = window.Temistocles;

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
      window.TemisUI.pendiente(host, {
        fase: 4,
        titulo: 'Construcción del árbol de problemas',
        intro: 'Estructura de tres niveles en espejo: hacia abajo las causas y sub-causas que originan el problema central; hacia arriba los efectos y sub-efectos que se derivan de él.',
        puntos: [
          '<strong>Problema central</strong> único, redactado como situación negativa concreta y verificable.',
          '<strong>Causas de nivel 1</strong> y, dentro de cada una, sus <strong>sub-causas de nivel 2</strong>.',
          '<strong>Efectos de nivel 1</strong> y, dentro de cada uno, sus <strong>sub-efectos de nivel 2</strong>.',
          '<strong>Regla de simetría:</strong> el número de causas de nivel 1 es siempre igual al número de efectos de nivel 1, y el número de sub-causas que el usuario define para la Causa N determina el número de sub-efectos del Efecto N.'
        ],
        nota: 'La simetría se decide una sola vez, en este módulo. El árbol de objetivos y la tabla de estrategias la heredan íntegra: cada sub-medio tendrá siempre un sub-fin que le corresponde.'
      });
    }
  });
})();
