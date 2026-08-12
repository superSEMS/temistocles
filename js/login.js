/* ==========================================================================
   TEMÍSTOCLES · login.js
   Pantalla de acceso. La validación real vive en Temistocles.iniciarSesion:
   contra Google Sheets si hay conexión configurada en assets/config.js, y
   contra el catálogo de demostración si no la hay. Aquí sólo se recogen las
   credenciales y se muestra el resultado.
   ========================================================================== */

(function () {
  'use strict';

  var T = window.Temistocles;
  var alEntrar = null;

  function iniciar(callback) {
    alEntrar = callback;

    var form = document.getElementById('form-login');
    var campoUsuario = document.getElementById('login-usuario');
    var campoPass = document.getElementById('login-pass');
    var error = document.getElementById('login-error');
    var btnVer = document.getElementById('btn-ver-pass');

    anunciarModo();
    listarDemo(campoUsuario, campoPass, error);

    btnVer.addEventListener('click', function () {
      var visible = campoPass.type === 'text';
      campoPass.type = visible ? 'password' : 'text';
      btnVer.textContent = visible ? 'Ver' : 'Ocultar';
      btnVer.setAttribute('aria-label', visible ? 'Mostrar contraseña' : 'Ocultar contraseña');
    });

    [campoUsuario, campoPass].forEach(function (campo) {
      campo.addEventListener('input', function () { ocultarError(error); });
    });

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var usuario = campoUsuario.value.trim();
      var pass = campoPass.value;

      if (!usuario || !pass) {
        mostrarError(error, 'Captura usuario y contraseña para continuar.');
        return;
      }

      /* Entrar puede implicar una consulta a Google: el botón se bloquea
         para que nadie mande dos veces la misma solicitud creyendo que no
         pasó nada. */
      var btn = document.getElementById('btn-entrar');
      var rotulo = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Entrando…';

      T.iniciarSesion(usuario, pass, function (res) {
        btn.disabled = false;
        btn.textContent = rotulo;

        if (!res.ok) {
          mostrarError(error, res.error);
          campoPass.value = '';
          campoPass.focus();
          return;
        }

        ocultarError(error);
        campoPass.value = '';
        if (alEntrar) alEntrar(res.plantel);
      });
    });
  }

  /* Conectado o no, la pantalla de acceso tiene que decir la verdad sobre
     dónde acaba la información: es lo primero que ve un director y sería el
     peor lugar para dejar un texto viejo. */
  function anunciarModo() {
    var conectado = T.nubeActiva();
    var pastilla = document.getElementById('pill-modo');
    var legal = document.getElementById('login-legal');

    if (pastilla) {
      pastilla.textContent = conectado ? 'Servidor institucional' : 'Modo demostración';
      pastilla.className = 'pill ' + (conectado ? 'pill--conectado' : 'pill--demo');
    }
    if (legal) {
      legal.textContent = conectado
        ? 'Cada plantel accede con la contraseña que le entregó su supervisión. La información se guarda en el servidor institucional y queda disponible desde cualquier equipo.'
        : 'Los datos se guardan únicamente en este navegador. Es el modo de demostración: sirve para conocer la herramienta, no para trabajar.';
    }
  }

  /* La lista de credenciales de demostración sólo tiene sentido mientras
     no hay servidor. Con la conexión configurada desaparece: publicar un
     sitio real que ofrece contraseñas de prueba sería un despropósito. */
  function listarDemo(campoUsuario, campoPass, error) {
    var caja = document.getElementById('demo-credenciales');
    if (T.nubeActiva()) { if (caja) caja.hidden = true; return; }

    var cajaPlanteles = document.getElementById('demo-lista');
    var cajaSupervisor = document.getElementById('demo-supervisor');
    if (!cajaPlanteles) return;

    var planteles = T.PLANTELES;
    var html = '';
    for (var i = 0; i < planteles.length; i++) {
      html += '<button type="button" class="demo__item" data-usuario="' + T.esc(planteles[i].usuario) + '">' +
              T.esc(planteles[i].nombre) + '</button>';
    }
    cajaPlanteles.innerHTML = html;

    if (cajaSupervisor) {
      var supervisores = T.SUPERVISORES;
      var htmlSup = '';
      for (var j = 0; j < supervisores.length; j++) {
        htmlSup += '<button type="button" class="demo__item demo__item--supervisor" data-usuario="' +
          T.esc(supervisores[j].usuario) + '">' + T.esc(supervisores[j].nombre) + '</button>';
      }
      cajaSupervisor.innerHTML = htmlSup;
    }

    function llenarDesdeBoton(ev) {
      var btn = ev.target.closest('.demo__item');
      if (!btn) return;
      campoUsuario.value = btn.getAttribute('data-usuario');
      campoPass.value = T.PASS_DEMO;
      ocultarError(error);
      document.getElementById('btn-entrar').focus();
    }

    cajaPlanteles.addEventListener('click', llenarDesdeBoton);
    if (cajaSupervisor) cajaSupervisor.addEventListener('click', llenarDesdeBoton);
  }

  function mostrarError(nodo, mensaje) {
    nodo.textContent = mensaje;
    nodo.hidden = false;
  }
  function ocultarError(nodo) {
    nodo.hidden = true;
  }

  function mostrar() {
    document.getElementById('pantalla-login').hidden = false;
    document.getElementById('pantalla-app').hidden = true;
    var campo = document.getElementById('login-usuario');
    if (campo) { campo.value = ''; setTimeout(function () { campo.focus(); }, 60); }
  }

  function ocultar() {
    document.getElementById('pantalla-login').hidden = true;
    document.getElementById('pantalla-app').hidden = false;
  }

  window.TemisLogin = { iniciar: iniciar, mostrar: mostrar, ocultar: ocultar };
})();
