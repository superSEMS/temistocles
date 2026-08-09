/* ==========================================================================
   TEMÍSTOCLES · impresion.js
   Generación del informe consolidado (fase 6): árbol de problemas, árbol de
   objetivos y matriz de estrategias en un solo documento. Se emplea el patrón
   ya validado en proyectos anteriores: html2canvas + jsPDF, capturando cada
   sección por separado para evitar cortes a media caja.
   ========================================================================== */

(function () {
  'use strict';

  var T = window.Temistocles;

  /* Secciones que integrarán el informe, en orden de aparición. */
  var SECCIONES = [
    { id: 'datos-generales', titulo: 'Datos generales del plantel' },
    { id: 'indicadores',     titulo: 'Indicadores de desempeño' },
    { id: 'arbol-problemas', titulo: 'Árbol de problemas' },
    { id: 'arbol-objetivos', titulo: 'Árbol de objetivos' },
    { id: 'estrategias',     titulo: 'Delimitación de estrategias de mejora' }
  ];

  function disponible() {
    return typeof window.html2canvas === 'function' &&
           (window.jspdf || window.jsPDF) != null;
  }

  function generar() {
    if (!disponible()) {
      T.aviso('La exportación del informe se habilita en la fase 6.', 'error');
      return Promise.resolve(false);
    }
    /* Implementación en la fase 6. */
    return Promise.resolve(false);
  }

  window.TemisImpresion = {
    SECCIONES: SECCIONES,
    disponible: disponible,
    generar: generar
  };
})();
