/* ==========================================================================
   TEMÍSTOCLES · impresion.js
   Informe consolidado y respaldo de la información (fase 6).

   La exportación es IMPRIMIR A PDF DESDE EL NAVEGADOR, no una biblioteca
   de captura de pantalla. El esbozo original preveía html2canvas + jsPDF;
   se descartó porque este sitio es estático y sin compilación —cargarlas
   por CDN lo haría depender de la red— y porque rasterizar la página da
   un PDF de imágenes: pesado, sin texto seleccionable ni buscable. Con
   CSS de impresión el PDF sale vectorial y el texto se puede copiar.

   El informe no es la pantalla recortada: se arma aparte, a partir de los
   datos, con su portada institucional. Por eso los árboles se dibujan
   aquí en versión estática —en la aplicación son campos de captura, y un
   `textarea` impreso sale como una caja recortada—.

   También vive aquí el respaldo a archivo. Hasta la fase 7 todo está en
   el navegador del plantel: si limpia sus datos o cambia de computadora,
   pierde el trabajo. Exportar/importar es el seguro mientras tanto.
   ========================================================================== */

(function () {
  'use strict';

  var T = window.Temistocles;

  var SECCIONES = [
    { id: 'datos-generales', titulo: 'Datos generales del plantel' },
    { id: 'indicadores',     titulo: 'Indicadores de desempeño' },
    { id: 'arbol-problemas', titulo: 'Árbol de problemas' },
    { id: 'arbol-objetivos', titulo: 'Árbol de objetivos' },
    { id: 'estrategias',     titulo: 'Delimitación de estrategias de mejora' },
    { id: 'cronograma',      titulo: 'Cronograma del plan' },
    { id: 'seguimiento',     titulo: 'Seguimiento y verificación' }
  ];

  /* A veces se entrega el expediente completo y a veces sólo el plan, así
     que el informe se arma con casillas. Por omisión, la cadena
     metodológica. */
  var seleccion = { 'arbol-problemas': true, 'arbol-objetivos': true, 'estrategias': true, 'cronograma': true, 'seguimiento': true };

  /* Una fecha ISO se lee mal en un documento; se muestra en formato largo.
     Se construye por partes: `new Date('2027-06-30')` se interpreta como
     UTC y puede mostrarse como el 29. */
  function fechaLarga(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return '';
    var p = iso.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return d.toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });
  }

  /* Formato breve para columnas estrechas: dos fechas largas apiladas no
     dejan ver cuál es el inicio y cuál la verificación. */
  function fechaCorta(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return '';
    var p = iso.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return d.toLocaleDateString('es-MX', { year: 'numeric', month: 'short', day: 'numeric' })
      .replace('.', '');
  }

  function iso(fecha) {
    function dos(n) { return (n < 10 ? '0' : '') + n; }
    return fecha.getFullYear() + '-' + dos(fecha.getMonth() + 1) + '-' + dos(fecha.getDate());
  }

  /* ---------------------------------------------------------------------
     Revisión de coherencia
     Lo que conviene saber ANTES de entregar. No bloquea la impresión: el
     informe puede ser un avance parcial y eso es legítimo.
     --------------------------------------------------------------------- */
  function revisar(renglones, e) {
    var d = T.datos();
    var p = d.arbolProblemas || { central: '', causas: [] };
    var o = d.arbolObjetivos || { central: '', medios: [], fines: [] };
    var faltas = [];

    if (!String(p.central || '').trim()) faltas.push('El problema central no está redactado.');
    if (!String(o.central || '').trim()) faltas.push('El objetivo central no está redactado.');
    if (!String(e.proyecto || '').trim()) faltas.push('El proyecto escolar no tiene nombre.');

    /* Enunciados del árbol de objetivos que siguen igual que su origen. */
    var pendientes = 0;
    function mismo(a, b) {
      var x = String(a || '').trim(), y = String(b || '').trim();
      return !!y && x === y;
    }
    if (mismo(o.central, p.central)) pendientes++;
    for (var i = 0; i < o.medios.length; i++) {
      var causa = (p.causas || [])[i] || { texto: '', subs: [] };
      var efecto = ((d.arbolProblemas || {}).efectos || [])[i] || { texto: '', subs: [] };
      if (mismo(o.medios[i].texto, causa.texto)) pendientes++;
      if (mismo(o.fines[i].texto, efecto.texto)) pendientes++;
      for (var j = 0; j < (o.medios[i].subs || []).length; j++) {
        if (mismo(o.medios[i].subs[j], (causa.subs || [])[j])) pendientes++;
        if (mismo((o.fines[i].subs || [])[j], (efecto.subs || [])[j])) pendientes++;
      }
    }
    if (pendientes) {
      faltas.push(pendientes + ' enunciado' + (pendientes === 1 ? '' : 's') + ' del árbol de objetivos sigue' +
        (pendientes === 1 ? '' : 'n') + ' igual que en el de problemas, sin reescribir en positivo.');
    }

    var sinAccion = 0, sinResponsable = 0, sinMeta = 0, sinFechas = 0;
    var invertidas = 0, porVerificar = 0, sinObservacion = 0;
    var masTemprana = null, masTardia = null;
    var E = window.TemisEstrategias;

    renglones.forEach(function (r) {
      var f = (e.filas || {})[r.clave] || {};
      if (!String(f.lineaAccion || '').trim()) sinAccion++;
      if (!String(f.responsable || '').trim()) sinResponsable++;
      if (!String(f.meta || '').trim()) sinMeta++;
      if (!String(f.fechaInicio || '').trim() || !String(f.fechaVerificacion || '').trim()) sinFechas++;
      if (!E) return;

      if (E.fechasInvertidas(f)) invertidas++;
      if (E.estadoDe(f).clave === 'por-verificar') porVerificar++;
      if (E.faltaObservacion(f)) sinObservacion++;

      [E.aFecha(f.fechaInicio), E.aFecha(f.fechaVerificacion)].forEach(function (d) {
        if (!d) return;
        if (!masTemprana || d < masTemprana) masTemprana = d;
        if (!masTardia || d > masTardia) masTardia = d;
      });
    });

    if (sinAccion) faltas.push(sinAccion + ' de ' + renglones.length + ' renglones no tienen línea de acción.');
    if (sinMeta) faltas.push(sinMeta + ' de ' + renglones.length + ' renglones no tienen meta.');
    if (sinResponsable) faltas.push(sinResponsable + ' de ' + renglones.length + ' renglones no tienen responsable.');
    if (sinFechas) faltas.push(sinFechas + ' de ' + renglones.length + ' renglones no tienen completo su periodo de ejecución.');
    if (invertidas) faltas.push(invertidas + ' ' + (invertidas === 1 ? 'renglón tiene' : 'renglones tienen') + ' la verificación antes del inicio.');
    if (sinObservacion) {
      faltas.push(sinObservacion + ' ' + (sinObservacion === 1 ? 'acción verificada como parcial o no realizada no explica' : 'acciones verificadas como parciales o no realizadas no explican') + ' por qué.');
    }
    if (porVerificar) {
      faltas.push(porVerificar === 1
        ? '1 acción ya pasó su fecha de verificación y sigue pendiente de verificar.'
        : porVerificar + ' acciones ya pasaron su fecha de verificación y siguen pendientes de verificar.');
    }

    /* Los planes se autorizan por semestre o por año: si el cronograma
       abarca más, conviene saberlo antes de entregarlo. */
    if (masTemprana && masTardia) {
      var meses = (masTardia.getFullYear() - masTemprana.getFullYear()) * 12 +
                  (masTardia.getMonth() - masTemprana.getMonth());
      if (meses >= 12) {
        faltas.push('El plan abarca más de un año (de ' + fechaLarga(iso(masTemprana)) + ' a ' + fechaLarga(iso(masTardia)) + '). Los planes se autorizan por semestre o por año.');
      }
    }

    return faltas;
  }

  /* ---------------------------------------------------------------------
     Tarjeta del módulo (informe + respaldo)
     --------------------------------------------------------------------- */
  function bloqueRevision(renglones, e) {
    var faltas = revisar(renglones, e);

    return faltas.length
      ? '<div class="revision revision--pendiente">' +
          '<p class="revision__titulo">' + faltas.length + ' ' + (faltas.length === 1 ? 'cosa por revisar' : 'cosas por revisar') + '</p>' +
          '<ul class="revision__lista">' + faltas.map(function (f) { return '<li>' + T.esc(f) + '</li>'; }).join('') + '</ul>' +
          '<p class="revision__nota">Puedes imprimir de todos modos: un informe de avance parcial también sirve.</p>' +
        '</div>'
      : '<div class="revision revision--completa">' +
          '<p class="revision__titulo">Todo listo</p>' +
          '<p class="revision__nota">Los árboles están redactados y cada renglón de la matriz tiene línea de acción, meta, responsable y fecha de verificación.</p>' +
        '</div>';
  }

  /* La revisión sirve sobre todo mientras se captura, así que se rehace
     con cada edición en vez de esperar a un redibujado completo. Es su
     propio contenedor: no toca la matriz ni interrumpe la escritura. */
  function refrescarRevision(host) {
    var caja = host.querySelector('[data-revision]');
    if (!caja || !window.TemisEstrategias) return;
    caja.innerHTML = bloqueRevision(window.TemisEstrategias.renglones(), window.TemisEstrategias.datos());
  }

  function tarjeta() {
    var renglones = window.TemisEstrategias.renglones();
    var e = window.TemisEstrategias.datos();
    var casillas = SECCIONES.map(function (s) {
      var marcado = !!seleccion[s.id];
      return '<label class="opcion-check opcion-check--mini' + (marcado ? ' marcado' : '') + '">' +
        '<input type="checkbox" data-seccion="' + T.esc(s.id) + '"' + (marcado ? ' checked' : '') + '>' +
        '<span>' + T.esc(s.titulo) + '</span></label>';
    }).join('');

    return (
      '<section class="tarjeta">' +
        '<h3 class="seccion__titulo">Informe consolidado</h3>' +
        '<p class="seccion__ayuda">Reúne en un solo documento lo que elijas. Se genera con la impresión del navegador: elige «Guardar como PDF» en el destino. Los árboles salen en horizontal para que quepan completos.</p>' +
        '<div data-revision>' + bloqueRevision(renglones, e) + '</div>' +
        '<p class="informe__rotulo">Secciones del informe</p>' +
        '<div class="opciones-check">' + casillas + '</div>' +
        '<div class="informe__acciones">' +
          '<button type="button" class="btn btn--primario btn--sm" id="btn-imprimir">Generar informe</button>' +
        '</div>' +
        '<div class="respaldo">' +
          '<p class="informe__rotulo">Respaldo de la información</p>' +
          '<p class="respaldo__nota">Hasta que la herramienta se conecte al servidor institucional, todo lo capturado vive únicamente en este navegador. Descarga un respaldo si vas a cambiar de equipo o limpiar el navegador.</p>' +
          '<div class="informe__acciones">' +
            '<button type="button" class="btn btn--linea btn--sm" id="btn-exportar">Descargar respaldo</button>' +
            '<button type="button" class="btn btn--linea btn--sm" id="btn-importar">Restaurar desde archivo</button>' +
            '<input type="file" id="archivo-respaldo" accept="application/json,.json" hidden>' +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  function vincular(host, redibujar) {
    host.querySelectorAll('[data-seccion]').forEach(function (el) {
      el.addEventListener('change', function () {
        seleccion[el.getAttribute('data-seccion')] = el.checked;
        el.closest('.opcion-check').classList.toggle('marcado', el.checked);
      });
    });

    var btn = host.querySelector('#btn-imprimir');
    if (btn) btn.addEventListener('click', imprimir);

    var exportar = host.querySelector('#btn-exportar');
    if (exportar) exportar.addEventListener('click', descargarRespaldo);

    var importar = host.querySelector('#btn-importar');
    var archivo = host.querySelector('#archivo-respaldo');
    if (importar && archivo) {
      importar.addEventListener('click', function () { archivo.click(); });
      archivo.addEventListener('change', function () {
        if (archivo.files && archivo.files[0]) restaurarRespaldo(archivo.files[0], redibujar, host);
        archivo.value = '';
      });
    }
  }

  /* ---------------------------------------------------------------------
     Respaldo a archivo
     --------------------------------------------------------------------- */
  function descargarRespaldo() {
    var s = T.sesion();
    if (!s) return;
    var contenido = JSON.stringify({
      temistocles: T.VERSION, usuario: s.usuario, plantel: s.plantel.nombre,
      exportado: new Date().toISOString(), datos: T.datos()
    }, null, 2);

    var blob = new Blob([contenido], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'temistocles-' + s.usuario + '-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    T.aviso('Respaldo descargado');
  }

  function restaurarRespaldo(archivo, redibujar, host) {
    var lector = new FileReader();
    lector.onload = function () {
      var sobre;
      try { sobre = JSON.parse(lector.result); }
      catch (err) { T.aviso('El archivo no es un respaldo válido de Temístocles.', 'error'); return; }

      if (!sobre || !sobre.datos || !sobre.datos.plantel) {
        T.aviso('El archivo no es un respaldo válido de Temístocles.', 'error');
        return;
      }

      var s = T.sesion();
      /* Restaurar el respaldo de otro plantel sobre la sesión actual
         mezclaría información de dos escuelas: se avisa y se decide. */
      if (sobre.usuario && s && sobre.usuario !== s.usuario) {
        if (!window.confirm(
          'Este respaldo es de ' + (sobre.plantel || sobre.usuario) + ', y la sesión abierta es de ' + s.plantel.nombre + '.\n\n' +
          'Restaurarlo reemplazará toda la información de ' + s.plantel.nombre + '.\n\n¿Quieres continuar?'
        )) return;
      } else if (!window.confirm('Se reemplazará toda la información capturada en este navegador por la del respaldo.\n\n¿Quieres continuar?')) {
        return;
      }

      if (T.reemplazarDatos(sobre.datos)) {
        T.aviso('Información restaurada desde el respaldo');
        if (redibujar) redibujar(host);
      } else {
        T.aviso('No se pudo restaurar el respaldo.', 'error');
      }
    };
    lector.readAsText(archivo);
  }

  /* ---------------------------------------------------------------------
     Armado del informe
     --------------------------------------------------------------------- */
  function texto(valor, vacio) {
    var v = String(valor == null ? '' : valor).trim();
    return v ? T.esc(v) : '<span class="informe__vacio">' + (vacio || 'Sin redactar') + '</span>';
  }

  function fechaHoyLarga() {
    var d = new Date();
    return d.toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });
  }

  function portada() {
    var s = T.sesion();
    var p = T.datos().plantel;
    var e = T.datos().estrategias || {};

    function dato(rotulo, valor) {
      return '<div class="portada__dato">' +
        '<span class="portada__rotulo">' + T.esc(rotulo) + '</span>' +
        '<span class="portada__valor">' + T.esc(valor || '—') + '</span>' +
      '</div>';
    }

    return (
      '<header class="informe__portada">' +
        /* El logo ya viene en el membrete que se repite en todas las hojas,
           incluida ésta; repetirlo aquí en grande dejaría dos escudos en la
           misma página. La portada se queda con la palabra. */
        '<div class="portada__marca">' +
          '<p class="informe__eyebrow">Subsecretaría de Educación Media Superior · Estado de México</p>' +
        '</div>' +

        '<div class="portada__centro">' +
          '<p class="portada__antetitulo">Metodología de Marco Lógico</p>' +
          '<h1 class="informe__titulo">Estrategia de Mejora Continua</h1>' +
          '<span class="portada__filete" aria-hidden="true"></span>' +
          '<p class="informe__proyecto">' + texto(e.proyecto, 'Proyecto escolar sin nombre') + '</p>' +
        '</div>' +

        '<div class="portada__identidad">' +
          dato('Plantel', p.nombre || (s ? s.plantel.nombre : '')) +
          dato('CCT', p.cct) +
          dato('Subsistema', p.subsistema) +
          dato('Periodo lectivo', T.periodo()) +
          dato('Director(a)', p.director) +
          dato('Supervisor', p.supervisor) +
        '</div>' +
      '</header>'
    );
  }

  /* Membrete y pie se repiten en TODAS las hojas.
     `position:fixed` no sirve para esto: Chrome no lo repite por página —lo
     imprime una sola vez—, y con un desplazamiento negativo terminaba
     empujado fuera de la primera hoja, generando una página en blanco. La
     técnica que sí funciona es envolver el documento en una tabla: el
     navegador repite `thead` y `tfoot` en cada página que ocupe. */
  function membrete() {
    var p = T.datos().plantel;
    return (
      '<div class="hoja__membrete">' +
        '<span class="hoja__doc">Estrategia de Mejora Continua · ' + T.esc(p.nombre || '') + '</span>' +
        '<div class="hoja__logo" data-logo-sep></div>' +
      '</div>'
    );
  }

  function pieDocumento() {
    var p = T.datos().plantel;
    var e = T.datos().estrategias || {};
    var partes = [p.nombre, p.cct ? 'CCT ' + p.cct : '', e.proyecto].filter(function (x) {
      return String(x || '').trim();
    });

    return (
      '<footer class="informe__pie">' +
        '<span class="informe__pie-izq">' + T.esc(partes.join(' · ')) + '</span>' +
        '<span class="informe__pie-der">Emitido el ' + T.esc(fechaHoyLarga()) + '</span>' +
      '</footer>'
    );
  }

  /* Firmas de cierre. El director firma por el plantel —de ahí que lleve
     su nombre— y el supervisor por la zona. */
  function firmas() {
    var p = T.datos().plantel;

    function bloque(nombre, cargo, adscripcion) {
      return (
        '<div class="firma">' +
          '<span class="firma__linea" aria-hidden="true"></span>' +
          /* Sin nombre capturado la línea queda vacía para escribirlo a mano:
             el relleno tiene que ser el carácter, no su entidad, porque
             `esc` escaparía el `&` y se imprimiría «&nbsp;» tal cual. */
          '<span class="firma__nombre">' + (T.esc(String(nombre || '').trim()) || '\u00A0') + '</span>' +
          '<span class="firma__cargo">' + T.esc(cargo) + '</span>' +
          (adscripcion ? '<span class="firma__adscripcion">' + T.esc(adscripcion) + '</span>' : '') +
        '</div>'
      );
    }

    return (
      '<section class="informe__seccion informe__validacion">' +
        '<h2 class="informe__seccion-titulo">Validación</h2>' +
        '<div class="firmas">' +
          bloque(p.director, 'Director(a) del plantel', p.nombre) +
          bloque(p.supervisor, 'Supervisor SEMS en el Estado de México', '') +
        '</div>' +
      '</section>'
    );
  }

  /* Los árboles se dibujan estáticos: en la aplicación cada nodo es un
     campo de captura, y un textarea impreso sale como caja recortada. */
  function arbolEstatico(cfg) {
    var arriba = '', abajo = '';

    for (var i = 0; i < cfg.abajo.length; i++) {
      var n = i + 1;
      var subsArriba = '', subsAbajo = '';
      var subs = cfg.abajo[i].subs || [];

      for (var j = 0; j < subs.length; j++) {
        var m = n + '.' + (j + 1);
        subsArriba += nodoEstatico(cfg.rotuloSubArriba + ' ' + m, (cfg.arriba[i].subs || [])[j], cfg.claseArriba + ' informe__nodo--sub');
        subsAbajo += nodoEstatico(cfg.rotuloSubAbajo + ' ' + m, subs[j], cfg.claseAbajo + ' informe__nodo--sub');
      }

      arriba += '<div class="informe__rama">' +
        (subsArriba ? '<div class="informe__subs">' + subsArriba + '</div>' : '') +
        nodoEstatico(cfg.rotuloArriba + ' ' + n, cfg.arriba[i].texto, cfg.claseArriba) + '</div>';

      abajo += '<div class="informe__rama">' +
        nodoEstatico(cfg.rotuloAbajo + ' ' + n, cfg.abajo[i].texto, cfg.claseAbajo) +
        (subsAbajo ? '<div class="informe__subs">' + subsAbajo + '</div>' : '') + '</div>';
    }

    return (
      '<div class="informe__arbol">' +
        (arriba ? '<p class="informe__nivel">' + T.esc(cfg.nivelArriba) + '</p><div class="informe__ramas informe__ramas--arriba">' + arriba + '</div>' : '') +
        '<div class="informe__central"><span>' + T.esc(cfg.rotuloCentral) + '</span><p>' + texto(cfg.central) + '</p></div>' +
        (abajo ? '<div class="informe__ramas informe__ramas--abajo">' + abajo + '</div><p class="informe__nivel">' + T.esc(cfg.nivelAbajo) + '</p>' : '') +
      '</div>'
    );
  }

  function nodoEstatico(rotulo, valor, clase) {
    return '<div class="informe__nodo ' + clase + '"><span>' + T.esc(rotulo) + '</span><p>' + texto(valor) + '</p></div>';
  }

  function seccionArbolProblemas() {
    var p = T.datos().arbolProblemas || { central: '', causas: [], efectos: [] };
    return arbolEstatico({
      central: p.central, rotuloCentral: 'Problema central',
      arriba: p.efectos, abajo: p.causas,
      rotuloArriba: 'Efecto', rotuloSubArriba: 'Sub-efecto',
      rotuloAbajo: 'Causa', rotuloSubAbajo: 'Sub-causa',
      claseArriba: 'informe__nodo--efecto', claseAbajo: 'informe__nodo--causa',
      nivelArriba: 'Efectos', nivelAbajo: 'Causas'
    });
  }

  function seccionArbolObjetivos() {
    var o = T.datos().arbolObjetivos || { central: '', medios: [], fines: [] };
    return arbolEstatico({
      central: o.central, rotuloCentral: 'Objetivo central',
      arriba: o.fines, abajo: o.medios,
      rotuloArriba: 'Fin', rotuloSubArriba: 'Sub-fin',
      rotuloAbajo: 'Medio', rotuloSubAbajo: 'Sub-medio',
      claseArriba: 'informe__nodo--fin', claseAbajo: 'informe__nodo--medio',
      nivelArriba: 'Fines', nivelAbajo: 'Medios'
    });
  }

  function seccionEstrategias() {
    var e = window.TemisEstrategias.datos();
    var renglones = window.TemisEstrategias.renglones();
    var o = T.datos().arbolObjetivos || { medios: [], fines: [] };

    if (!renglones.length) return '<p class="informe__vacio">La matriz no tiene renglones todavía.</p>';

    var filas = '';
    var ramaPrevia = -1;

    renglones.forEach(function (r) {
      if (r.rama !== ramaPrevia) {
        ramaPrevia = r.rama;
        filas += '<tr class="informe__rama-fila"><td colspan="8">' +
          '<strong>Rama ' + (r.rama + 1) + '</strong> · <em>Medio:</em> ' + texto(o.medios[r.rama].texto) +
          ' · <em>Fin:</em> ' + texto(o.fines[r.rama].texto) + '</td></tr>';
      }
      var f = (e.filas || {})[r.clave] || {};
      var nombreIndicador = f.indicador === 'otro'
        ? (f.indicadorLibre || '')
        : (f.indicador && window.TemisIndicadores.porClave(f.indicador)
            ? window.TemisIndicadores.porClave(f.indicador).rotulo : '');
      var unidad = f.indicador === 'otro' ? (f.unidad || '')
        : (f.indicador && window.TemisIndicadores.porClave(f.indicador) ? window.TemisIndicadores.porClave(f.indicador).unidad : '');
      var baseMeta = (String(f.lineaBase || '').trim() || String(f.meta || '').trim())
        ? T.esc(f.lineaBase || '—') + ' → ' + T.esc(f.meta || '—') + (unidad ? ' ' + T.esc(unidad) : '')
        : '<span class="informe__vacio">Sin definir</span>';

      filas +=
        '<tr>' +
          '<td>' + T.esc(r.etiqueta) + '</td>' +
          '<td>' + texto(r.medio) + '</td>' +
          '<td>' + texto(r.fin) + '</td>' +
          '<td>' + texto(f.lineaAccion) + '</td>' +
          '<td>' + texto(nombreIndicador, 'Sin indicador') + '</td>' +
          '<td>' + baseMeta + '</td>' +
          '<td>' + texto(f.responsable) + '</td>' +
          '<td class="informe__periodo">' + ((f.fechaInicio || f.fechaVerificacion)
            ? T.esc(fechaCorta(f.fechaInicio) || '—') + ' <i aria-hidden="true">→</i> ' + T.esc(fechaCorta(f.fechaVerificacion) || '—')
            : '<span class="informe__vacio">Sin programar</span>') + '</td>' +
        '</tr>' +
        '<tr class="informe__evidencia"><td></td><td colspan="7"><em>Evidencia de verificación:</em> ' + texto(f.evidencia) + '</td></tr>';
    });

    return (
      '<table class="informe__matriz"><thead><tr>' +
        '<th>#</th><th>Sub-medio</th><th>Sub-fin</th><th>Línea de acción</th>' +
        '<th>Indicador</th><th>Base → meta</th><th>Responsable</th><th>Inicio y verificación</th>' +
      '</tr></thead><tbody>' + filas + '</tbody></table>'
    );
  }

  function seccionDatosGenerales() {
    var p = T.datos().plantel;
    var m = T.porPeriodo('matricula');
    var turnos = T.TURNOS.filter(function (t) { return (p.turnos || []).indexOf(t) !== -1; });
    var semestres = T.semestresDe();

    var filas = '';
    var totalGeneral = 0;
    turnos.forEach(function (turno) {
      var celdas = '', suma = 0;
      semestres.forEach(function (s) {
        var v = (m[turno] && Number(m[turno][s])) || 0;
        suma += v;
        celdas += '<td>' + v + '</td>';
      });
      totalGeneral += suma;
      filas += '<tr><td>' + T.esc(turno) + '</td>' + celdas + '<td><strong>' + suma + '</strong></td></tr>';
    });

    var encabezados = semestres.map(function (s) { return '<th>' + s + '.º</th>'; }).join('');

    return (
      '<table class="informe__datos"><tbody>' +
        '<tr><th>Municipio</th><td>' + texto(p.municipio, '—') + '</td></tr>' +
        '<tr><th>Domicilio</th><td>' + texto(p.domicilio, '—') + '</td></tr>' +
        '<tr><th>Turnos</th><td>' + T.esc((p.turnos || []).join(' y ') || '—') + '</td></tr>' +
        (p.carreras && p.carreras.length ? '<tr><th>Carreras técnicas</th><td>' + T.esc(p.carreras.join(' · ')) + '</td></tr>' : '') +
      '</tbody></table>' +
      (turnos.length
        ? '<h3 class="informe__subtitulo">Matrícula · ' + T.esc(T.periodo()) + '</h3>' +
          '<table class="informe__matricula"><thead><tr><th>Turno</th>' + encabezados + '<th>Total</th></tr></thead>' +
          '<tbody>' + filas + '</tbody>' +
          '<tfoot><tr><td colspan="' + (semestres.length + 1) + '">Matrícula total</td><td><strong>' + totalGeneral + '</strong></td></tr></tfoot></table>'
        : '')
    );
  }

  function seccionIndicadores() {
    var grupos = (window.TemisIndicadores && window.TemisIndicadores.catalogo()) || [];
    var fmt = window.TemisIndicadores.formato;
    var html = '';

    grupos.forEach(function (g) {
      var conValor = g.opciones.filter(function (op) { return op.valor !== null; });
      if (!conValor.length) return;
      html += '<h3 class="informe__subtitulo">' + T.esc(g.grupo) + '</h3><table class="informe__datos"><tbody>' +
        conValor.map(function (op) {
          var v = op.unidad === '%' ? fmt(op.valor) : Number(op.valor).toFixed(1) + ' ' + op.unidad;
          return '<tr><th>' + T.esc(op.rotulo) + '</th><td>' + T.esc(v) + '</td></tr>';
        }).join('') + '</tbody></table>';
    });

    return html || '<p class="informe__vacio">Todavía no hay indicadores capturados en este periodo.</p>';
  }

  function seccionCronograma() {
    return window.TemisEstrategias ? window.TemisEstrategias.cronograma() : '';
  }

  function seccionSeguimiento() {
    var E = window.TemisEstrategias, S = window.TemisSeguimiento;
    if (!E || !S) return '';
    var e = E.datos(), renglones = E.renglones();
    if (!renglones.length) return '<p class="informe__vacio">La matriz no tiene renglones todavía.</p>';

    var r = S.resumen(renglones, e);
    var resumen =
      '<table class="informe__datos"><tbody>' +
        '<tr><th>Realizadas</th><td>' + r.realizada + ' de ' + r.total + '</td></tr>' +
        '<tr><th>Parcialmente realizadas</th><td>' + r.parcial + '</td></tr>' +
        '<tr><th>No realizadas</th><td>' + r['no-realizada'] + '</td></tr>' +
        '<tr><th>Sin verificar</th><td>' + r.sinVerificar + '</td></tr>' +
        (r.conMeta ? '<tr><th>Metas alcanzadas</th><td>' + r.metas + ' de ' + r.conMeta + '</td></tr>' : '') +
      '</tbody></table>';

    var filas = '';
    var ramaPrevia = -1;
    renglones.forEach(function (x) {
      if (x.rama !== ramaPrevia) {
        ramaPrevia = x.rama;
        filas += '<tr class="informe__rama-fila"><td colspan="7">' +
          '<strong>Rama ' + (x.rama + 1) + '</strong> · <em>Medio:</em> ' + texto(E.medioDe(x.rama)) + '</td></tr>';
      }
      var f = (e.filas || {})[x.clave] || {};
      var estado = E.estadoDe(f);
      var unidad = S.unidadDe(f);
      var logro = E.metaAlcanzada(f);

      filas +=
        '<tr>' +
          '<td>' + T.esc(x.etiqueta) + '</td>' +
          '<td>' + texto(f.lineaAccion) + '</td>' +
          '<td>' + texto(S.nombreIndicador(f), 'Sin indicador') + '</td>' +
          '<td>' + T.esc((f.lineaBase || '—') + ' → ' + (f.meta || '—') + (unidad ? ' ' + unidad : '')) + '</td>' +
          '<td>' + texto(fechaLarga(f.fechaVerificacionReal), 'Sin verificar') + '</td>' +
          '<td>' + T.esc(estado.rotulo) + '</td>' +
          '<td>' + (String(f.valorAlcanzado || '').trim()
            ? T.esc(f.valorAlcanzado + (unidad ? ' ' + unidad : '')) +
              (logro === null ? '' : '<br><em>' + (logro ? 'Meta alcanzada' : 'Meta no alcanzada') + '</em>')
            : '<span class="informe__vacio">Sin medir</span>') + '</td>' +
        '</tr>' +
        (String(f.observaciones || '').trim()
          ? '<tr class="informe__evidencia"><td></td><td colspan="6"><em>Observaciones:</em> ' + T.esc(f.observaciones) + '</td></tr>'
          : '');
    });

    return resumen +
      '<h3 class="informe__subtitulo">Verificación por línea de acción</h3>' +
      '<table class="informe__matriz"><thead><tr>' +
        '<th>#</th><th>Línea de acción</th><th>Indicador</th><th>Base → meta</th>' +
        '<th>Verificada el</th><th>Cumplimiento</th><th>Alcanzado</th>' +
      '</tr></thead><tbody>' + filas + '</tbody></table>';
  }

  var CONSTRUCTORES = {
    'datos-generales': seccionDatosGenerales,
    'indicadores': seccionIndicadores,
    'arbol-problemas': seccionArbolProblemas,
    'arbol-objetivos': seccionArbolObjetivos,
    'estrategias': seccionEstrategias,
    'cronograma': seccionCronograma,
    'seguimiento': seccionSeguimiento
  };

  function imprimir() {
    var elegidas = SECCIONES.filter(function (s) { return seleccion[s.id]; });
    if (!elegidas.length) {
      T.aviso('Elige al menos una sección para el informe.', 'error');
      return;
    }

    var cuerpo = elegidas.map(function (s) {
      return '<section class="informe__seccion">' +
        '<h2 class="informe__seccion-titulo">' + T.esc(s.titulo) + '</h2>' +
        CONSTRUCTORES[s.id]() +
      '</section>';
    }).join('');

    var caja = document.getElementById('informe');
    if (!caja) {
      caja = document.createElement('div');
      caja.id = 'informe';
      document.body.appendChild(caja);
    }
    caja.innerHTML =
      '<table class="hoja">' +
        '<thead><tr><td>' + membrete() + '</td></tr></thead>' +
        '<tfoot><tr><td>' + pieDocumento() + '</td></tr></tfoot>' +
        '<tbody><tr><td>' + portada() + cuerpo + firmas() + '</td></tr></tbody>' +
      '</table>';

    /* El logo se inyecta con el mismo procesamiento de transparencia que
       usa la aplicación, para que sobreviva a la exportación a PDF. */
    if (window.TemisLogo && window.TemisLogo.montar) window.TemisLogo.montar(caja);

    document.body.classList.add('imprimiendo');

    function limpiar() {
      document.body.classList.remove('imprimiendo');
      window.removeEventListener('afterprint', limpiar);
    }
    window.addEventListener('afterprint', limpiar);

    /* Se deja respirar un cuadro para que el logo y la maquetación estén
       listos antes de que el navegador congele la vista de impresión. */
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () { window.print(); });
    });
  }

  /* Restaurar un respaldo cambia todo lo que el informe muestra, así que
     el módulo se vuelve a dibujar por completo. */
  function dibujar(host) {
    host.innerHTML = '<div class="modulo">' + tarjeta() + '</div>';
    vincular(host, dibujar);
  }

  /* ---------------------------------------------------------------------
     Registro del módulo
     El informe dejó de vivir dentro de "Estrategias de mejora" (que ahora
     sólo contiene el proyecto y la matriz) y tiene su propia entrada.
     --------------------------------------------------------------------- */
  T.registrarModulo({
    id: 'informe',
    orden: 7,
    paso: 'VII',
    etiqueta: 'Informe consolidado',
    titulo: 'Informe consolidado',
    subtitulo: 'Revisión de coherencia, armado del documento y respaldo de la información.',
    icono: 'M6 2h9l5 5v15H6zM14 2v6h6M9 13h7M9 17h7',
    fase: 6,

    render: function (host) { dibujar(host); }
  });

  window.TemisImpresion = {
    SECCIONES: SECCIONES,
    tarjeta: tarjeta,
    vincular: vincular,
    refrescarRevision: refrescarRevision,
    imprimir: imprimir,
    revisar: revisar
  };
})();
