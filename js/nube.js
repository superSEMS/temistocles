/* ==========================================================================
   TEMÍSTOCLES · nube.js
   Conversación con el backend (Google Sheets + Apps Script) — fase 7.

   Es la única pieza que sabe de red. `estado.js` la usa a través de tres
   verbos —entrar, traer, enviar— y nunca toca `fetch` directamente; así el
   modo local (sin servidor) sigue funcionando con el mismo código.

   Dos detalles del transporte que no son adorno:

   1. La petición NO lleva cabecera `Content-Type`. Al mandar una cadena sin
      declarar el tipo, el navegador la envía como `text/plain` y la trata
      como «petición simple»: no dispara la consulta previa de CORS, que es
      justo lo que Apps Script no sabe responder. Poner `application/json`
      —lo que parecería correcto— rompe la conexión.
   2. `redirect:'follow'` es obligatorio: Apps Script contesta con un desvío
      a googleusercontent.com y ahí está el cuerpo de la respuesta.
   ========================================================================== */

(function () {
  'use strict';

  var cfg = window.TEMIS_CONFIG || {};
  var URL_API = String(cfg.api || '').trim();

  /* Tiempo máximo de espera. Sin esto, un plantel con red intermitente ve
     la herramienta congelada sin saber por qué.
     Holgado a propósito: con 20 s, un guardado lento se daba por perdido y se
     anunciaba «sin conexión» teniendo la red intacta. Más vale esperar de más
     que mentirle a quien está capturando. */
  var ESPERA_MS = 45000;

  function activa() { return !!URL_API; }

  /* Toda respuesta que sale de aquí tiene la misma forma:
       { ok:true,  ...datos }
       { ok:false, error:'...', autenticacion:true }  → credenciales inválidas
       { ok:false, error:'...', red:true }            → no hubo comunicación
     La diferencia entre las dos últimas es la que importa: un error de red
     NO debe cerrar la sesión de nadie ni hacerle creer que perdió su
     trabajo; un fallo de autenticación sí obliga a volver a entrar. */
  function llamar(accion, carga, listo) {
    if (!activa()) {
      listo({ ok: false, red: true, error: 'Temístocles no tiene configurada la conexión con Google.' });
      return;
    }

    var cuerpo = { accion: accion };
    for (var k in carga) if (Object.prototype.hasOwnProperty.call(carga, k)) cuerpo[k] = carga[k];

    var cancelado = false;
    var reloj = setTimeout(function () {
      cancelado = true;
      listo({ ok: false, red: true, error: 'Google tardó demasiado en responder.' });
    }, ESPERA_MS);

    fetch(URL_API, {
      method: 'POST',
      body: JSON.stringify(cuerpo),
      redirect: 'follow'
    })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (cancelado) return;
        clearTimeout(reloj);
        listo(j && typeof j === 'object' ? j : { ok: false, red: true, error: 'Respuesta ilegible del servidor.' });
      })
      .catch(function () {
        if (cancelado) return;
        clearTimeout(reloj);
        listo({ ok: false, red: true, error: 'Sin conexión con Google.' });
      });
  }

  function entrar(usuario, contrasena, listo) {
    llamar('login', { usuario: usuario, contrasena: contrasena }, listo);
  }

  function traer(sesion, listo) {
    llamar('pull', { usuario: sesion.usuario, token: sesion.token }, listo);
  }

  function enviar(sesion, datos, listo) {
    llamar('push', { usuario: sesion.usuario, token: sesion.token, datos: datos }, listo);
  }

  window.TemisNube = {
    activa: activa,
    direccion: function () { return URL_API; },
    entrar: entrar,
    traer: traer,
    enviar: enviar
  };
})();
