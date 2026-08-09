/* ==========================================================================
   TEMÍSTOCLES · login.js
   Pantalla de acceso. En las fases 1–6 valida contra las credenciales de
   demostración del catálogo de planteles (js/estado.js). En la fase 7 se
   sustituye la llamada a Temistocles.iniciarSesion por la autenticación
   contra Google Sheets, sin cambios en esta interfaz.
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

      var res = T.iniciarSesion(usuario, pass);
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
  }

  function listarDemo(campoUsuario, campoPass, error) {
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
