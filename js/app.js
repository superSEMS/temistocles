/* ==========================================================================
   TEMÍSTOCLES · app.js
   Armado de la aplicación: navegación entre módulos, cabecera, sesión y
   utilidades de interfaz compartidas.
   ========================================================================== */

(function () {
  'use strict';

  var T = window.Temistocles;
  var moduloActivo = null;

  /* ---------------------------------------------------------------------
     Utilidades de interfaz compartidas por los módulos
     --------------------------------------------------------------------- */
  window.TemisUI = {
    /* Marcador de posición institucional para módulos aún no liberados. */
    pendiente: function (host, cfg) {
      var puntos = '';
      for (var i = 0; i < cfg.puntos.length; i++) {
        puntos += '<li>' + cfg.puntos[i] + '</li>';
      }
      host.innerHTML =
        '<section class="tarjeta pendiente">' +
          '<div class="pendiente__cabeza">' +
            '<h3>' + T.esc(cfg.titulo) + '</h3>' +
            '<span class="pill pill--fase">Fase ' + cfg.fase + '</span>' +
          '</div>' +
          '<p class="pendiente__intro">' + T.esc(cfg.intro) + '</p>' +
          '<ul class="pendiente__lista">' + puntos + '</ul>' +
          (cfg.nota ? '<p class="pendiente__nota">' + T.esc(cfg.nota) + '</p>' : '') +
        '</section>';
    },

    icono: function (d) {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
    },

    /* Retraso de ejecución: agrupa ediciones seguidas (p. ej. mientras se
       escribe) en un solo guardado, sin bloquear la escritura. */
    debounce: function (fn, ms) {
      var temporizador;
      return function () {
        var args = arguments;
        clearTimeout(temporizador);
        temporizador = setTimeout(function () { fn.apply(null, args); }, ms);
      };
    },

    /* Indicador de "guardado automático" en la cabecera del módulo.
       Devuelve { guardando, guardado } para que cada módulo lo accione. */
    indicadorGuardado: function () {
      var caja = document.getElementById('cab-acciones');
      caja.innerHTML = '<p class="estado-guardado" id="estado-guardado"><span class="punto"></span><span class="texto">Cambios guardados</span></p>';
      var nodo = document.getElementById('estado-guardado');
      var texto = nodo.querySelector('.texto');
      return {
        guardando: function () { nodo.classList.add('guardando'); texto.textContent = 'Guardando…'; },
        guardado: function () { nodo.classList.remove('guardando'); texto.textContent = 'Cambios guardados'; }
      };
    }
  };

  /* ---------------------------------------------------------------------
     Navegación
     --------------------------------------------------------------------- */
  function construirNav() {
    var nav = document.getElementById('nav-modulos');
    var mods = T.modulos();
    var html = '<p class="nav__titulo">Ruta metodológica</p>';

    for (var i = 0; i < mods.length; i++) {
      var m = mods[i];
      html +=
        '<button type="button" class="nav__btn" data-modulo="' + T.esc(m.id) + '">' +
          window.TemisUI.icono(m.icono) +
          '<span>' + T.esc(m.etiqueta) + '</span>' +
          '<em class="nav__paso">' + T.esc(m.paso) + '</em>' +
        '</button>';
    }
    nav.innerHTML = html;

    nav.addEventListener('click', function (ev) {
      var btn = ev.target.closest('.nav__btn');
      if (!btn) return;
      abrir(btn.getAttribute('data-modulo'));
    });
  }

  function abrir(id) {
    var mod = T.moduloPorId(id);
    if (!mod) return;
    moduloActivo = mod.id;

    var botones = document.querySelectorAll('.nav__btn');
    for (var i = 0; i < botones.length; i++) {
      botones[i].classList.toggle('activo', botones[i].getAttribute('data-modulo') === id);
    }

    document.getElementById('cab-ruta').textContent = 'Paso ' + mod.paso + ' · Metodología de Marco Lógico';
    document.getElementById('cab-titulo').textContent = mod.titulo;
    document.getElementById('cab-sub').textContent = mod.subtitulo || '';
    document.getElementById('cab-acciones').innerHTML = '';

    var host = document.getElementById('contenido');
    host.innerHTML = '';
    mod.render(host);

    document.getElementById('principal').scrollTop = 0;
    if (location.hash.slice(1) !== id) {
      history.replaceState(null, '', '#' + id);
    }
  }

  /* ---------------------------------------------------------------------
     Menú replegable
     Dar toda la pantalla al contenido importa sobre todo en los árboles y
     en la matriz de estrategias, que son anchos. La preferencia se
     recuerda entre visitas: quien trabaja replegado suele querer seguir
     así. Nunca se repliega del todo —queda la franja con el botón—, para
     que el menú no resulte irrecuperable.
     --------------------------------------------------------------------- */
  var LLAVE_MENU = 'temistocles:menu-plegado';

  function aplicarPliegue(plegado) {
    var app = document.getElementById('pantalla-app');
    var btn = document.getElementById('btn-plegar');
    app.classList.toggle('app--plegado', plegado);
    btn.setAttribute('aria-expanded', plegado ? 'false' : 'true');
    btn.title = plegado ? 'Desplegar el menú' : 'Replegar el menú';
    btn.querySelector('.sr-solo').textContent = btn.title;
  }

  function prepararPliegue() {
    var btn = document.getElementById('btn-plegar');
    var plegado = false;
    try { plegado = localStorage.getItem(LLAVE_MENU) === '1'; } catch (e) { plegado = false; }
    aplicarPliegue(plegado);

    btn.addEventListener('click', function () {
      var ahora = !document.getElementById('pantalla-app').classList.contains('app--plegado');
      aplicarPliegue(ahora);
      try { localStorage.setItem(LLAVE_MENU, ahora ? '1' : '0'); } catch (e) { /* sin persistir */ }
    });
  }

  /* ---------------------------------------------------------------------
     Sesión
     --------------------------------------------------------------------- */
  function pintarPlantel() {
    var s = T.sesion();
    if (!s) return;
    var p = s.plantel;
    var esSupervisor = p.rol === 'supervisor';
    document.getElementById('barra-plantel').innerHTML =
      '<p class="rotulo">' + (esSupervisor ? 'Sesión de supervisión' : 'Plantel en sesión') + '</p>' +
      '<p class="nombre">' + T.esc(p.nombre) + '</p>' +
      '<p class="cct">' + (esSupervisor ? T.esc(p.cargoCorto || p.cargo || '') : 'CCT ' + T.esc(p.cct)) + '</p>';
  }

  /* Selector de periodo lectivo: contexto global de trabajo. Vive junto al
     plantel porque, igual que él, condiciona todo lo que el usuario ve. */
  function pintarCiclo() {
    var opciones = '';
    for (var i = 0; i < T.PERIODOS.length; i++) {
      var p = T.PERIODOS[i];
      var semestres = p.parte === 1 ? '1.º, 3.º y 5.º' : '2.º, 4.º y 6.º';
      opciones += '<option value="' + T.esc(p.id) + '"' + (p.id === T.periodo() ? ' selected' : '') + '>' +
        T.esc(p.id) + ' · ' + semestres + '</option>';
    }
    var caja = document.getElementById('barra-ciclo');
    caja.innerHTML =
      '<label class="rotulo" for="sel-ciclo">Periodo lectivo</label>' +
      '<select id="sel-ciclo">' + opciones + '</select>';

    document.getElementById('sel-ciclo').addEventListener('change', function (ev) {
      if (T.fijarPeriodo(ev.target.value)) {
        if (moduloActivo) abrir(moduloActivo);
        T.aviso('Periodo ' + ev.target.value);
      }
    });
  }

  function entrar(plantel) {
    window.TemisLogin.ocultar();
    pintarPlantel();
    pintarCiclo();

    var solicitado = location.hash.slice(1);
    var mods = T.modulos();
    abrir(T.moduloPorId(solicitado) ? solicitado : mods[0].id);
    T.aviso('Sesión iniciada · ' + plantel.nombre);
  }

  function salir() {
    T.cerrarSesion();
    moduloActivo = null;
    history.replaceState(null, '', location.pathname + location.search);
    window.TemisLogin.mostrar();
  }

  /* ---------------------------------------------------------------------
     Arranque
     --------------------------------------------------------------------- */
  /* ---------------------------------------------------------------------
     Estado de la sincronización con Google
     Vive en la barra lateral, bajo el plantel: es información de la sesión
     entera, no de un módulo. El indicador de «Cambios guardados» de cada
     módulo sigue hablando del navegador; éste habla del respaldo.
     --------------------------------------------------------------------- */
  var ROTULOS_SINCRONIA = {
    pendiente: { clase: 'sinc--pendiente', icono: '•' },
    enviando:  { clase: 'sinc--enviando',  icono: '↻' },
    listo:     { clase: 'sinc--listo',     icono: '✓' },
    sinred:    { clase: 'sinc--sinred',    icono: '!' },
    sesion:    { clase: 'sinc--sesion',    icono: '!' }
  };

  function pintarSincronia(estado, mensaje) {
    var caja = document.getElementById('barra-sincronia');
    if (!caja) return;
    var r = ROTULOS_SINCRONIA[estado] || ROTULOS_SINCRONIA.listo;
    caja.hidden = false;
    caja.className = 'barra__sinc ' + r.clase;
    caja.innerHTML = '<span class="barra__sinc-icono" aria-hidden="true">' + r.icono + '</span>' +
                     '<span>' + T.esc(mensaje) + '</span>';
  }

  function prepararSincronia() {
    var caja = document.getElementById('barra-sincronia');
    if (!T.nubeActiva()) { if (caja) caja.hidden = true; return; }

    T.suscribir(function (evento, carga) {
      if (evento === 'sincronia') { pintarSincronia(carga.estado, carga.mensaje); return; }
      /* Al traer la copia de Google hay que repintar: el módulo abierto
         puede estar mostrando datos que acaban de cambiar debajo. */
      if (evento === 'datos' && moduloActivo) abrir(moduloActivo);
    });
  }

  function arrancar() {
    construirNav();
    prepararPliegue();
    prepararSincronia();
    window.TemisLogo.montar(document);
    window.TemisLogin.iniciar(entrar);
    document.getElementById('btn-salir').addEventListener('click', salir);

    window.addEventListener('hashchange', function () {
      if (!T.sesion()) return;
      var id = location.hash.slice(1);
      if (id && id !== moduloActivo && T.moduloPorId(id)) abrir(id);
    });

    if (T.restaurarSesion()) {
      entrar(T.sesion().plantel);
    } else {
      window.TemisLogin.mostrar();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arrancar);
  } else {
    arrancar();
  }
})();
