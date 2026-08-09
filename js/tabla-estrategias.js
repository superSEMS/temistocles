/* ==========================================================================
   TEMÍSTOCLES · tabla-estrategias.js
   Módulo "Delimitación de estrategias de mejora" (fase 6).
   ========================================================================== */

(function () {
  'use strict';

  var T = window.Temistocles;

  T.registrarModulo({
    id: 'estrategias',
    orden: 5,
    paso: 'V',
    etiqueta: 'Estrategias de mejora',
    titulo: 'Delimitación de estrategias de mejora',
    subtitulo: 'Matriz que vincula cada sub-medio con su sub-fin y define líneas de acción, metas y evidencias.',
    icono: 'M4 5h16v14H4zM4 10h16M9 10v9M14 10v9',
    fase: 6,

    render: function (host) {
      window.TemisUI.pendiente(host, {
        fase: 6,
        titulo: 'Matriz de estrategias de mejora',
        intro: 'Cada renglón de la matriz corresponde a un par sub-medio N.M ↔ sub-fin N.M, gracias a la simetría garantizada desde el árbol de problemas.',
        puntos: [
          '<strong>Columnas heredadas (solo lectura):</strong> objetivo central, medios, sub-medios, sub-fines y fines, trasladados desde el árbol de objetivos.',
          '<strong>Columnas de captura:</strong> líneas de acción, indicadores, unidades de medida, metas y evidencias de verificación.',
          '<strong>Encabezado «Proyecto Escolar»:</strong> nombre libre con el que el plantel identifica su proyecto de mejora.',
          '<strong>Informe consolidado:</strong> exportación que reúne el árbol de problemas, el árbol de objetivos y esta matriz en un solo documento.'
        ],
        nota: 'Ningún renglón queda huérfano: si el árbol de problemas define tres causas con dos sub-causas cada una, la matriz tendrá exactamente seis renglones.'
      });
    }
  });
})();
