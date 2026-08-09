/* ==========================================================================
   TEMÍSTOCLES · arbol-objetivos.js
   Módulo "Árbol de objetivos" (fase 5).
   ========================================================================== */

(function () {
  'use strict';

  var T = window.Temistocles;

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
      window.TemisUI.pendiente(host, {
        fase: 5,
        titulo: 'Del problema al objetivo',
        intro: 'El árbol de objetivos se obtiene enunciando en positivo cada elemento del árbol de problemas, conservando exactamente la misma estructura de ramas.',
        puntos: [
          '<strong>Problema central → Objetivo central.</strong>',
          '<strong>Causas → Medios</strong> y <strong>sub-causas → sub-medios.</strong>',
          '<strong>Efectos → Fines</strong> y <strong>sub-efectos → sub-fines.</strong>',
          '<strong>Generación explícita:</strong> la transformación ocurre al pulsar «Generar árbol de objetivos», nunca de forma automática, para no sobrescribir redacciones ya trabajadas por el plantel.',
          '<strong>Edición libre de los enunciados:</strong> todos los textos recuperados pueden ajustarse y volver a guardarse; la estructura de ramas permanece fija por herencia.'
        ],
        nota: 'Si el plantel modifica después su árbol de problemas, el sistema advertirá antes de regenerar y sustituir las redacciones existentes.'
      });
    }
  });
})();
