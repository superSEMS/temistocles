/* ==========================================================================
   TEMÍSTOCLES · tabla-estrategias.js
   Módulo "Delimitación de estrategias de mejora" (fase 6).

   Un renglón por cada par sub-medio N.M ↔ sub-fin N.M del árbol de
   objetivos. La simetría garantizada desde el árbol de problemas es lo
   que hace que ningún renglón quede huérfano.

   Decisiones propias de esta fase:

   · LO HEREDADO NO SE REPITE. El objetivo central es uno solo: vive en el
     encabezado, no en una columna que lo repita en cada renglón. El medio
     y el fin de cada rama encabezan su grupo de renglones. Así la tabla
     baja de diez columnas a ocho y lo que queda es información, no
     repetición.
   · LÍNEA BASE. Una meta sin línea base no se puede anclar: "llegar a
     80%" no dice nada si no se sabe que hoy se está en 58.6%. El
     indicador de seguimiento se elige del catálogo que la fase 3 ya
     calcula, y con él se llena la base. Se CONGELA al elegirla, junto con
     el periodo del que salió: es el punto de partida del plan, no una
     cifra que deba moverse cuando cambie el periodo de trabajo.
   · SE SINCRONIZA SIN PERDER TRABAJO. Los renglones se identifican por su
     clave de rama ("2.1"), así que al cambiar el árbol lo heredado se
     actualiza solo y lo capturado sobrevive. Sólo se advierte cuando un
     renglón va a desaparecer.
   · UNA RAMA SIN SUB-NIVELES SÍ APORTA UN RENGLÓN, al nivel de su medio.
     De otro modo esa rama no llegaría nunca al plan, o habría que
     inventarle sub-niveles sólo para llenar la tabla.
   ========================================================================== */

(function () {
  'use strict';

  var T = window.Temistocles;
  var indicador = null;
  var programarGuardado = null;

  var CAMPOS_TEXTO = [
    { llave: 'lineaAccion', rotulo: 'Línea de acción', ayuda: 'Qué se hará para alcanzar este sub-medio' },
    { llave: 'responsable', rotulo: 'Responsable',     ayuda: 'Quién lo conduce' },
    { llave: 'evidencia',   rotulo: 'Evidencia',       ayuda: 'Con qué se verificará que ocurrió' }
  ];

  function guardar() {
    T.guardar();
    if (indicador) indicador.guardado();
  }
  function alEditar() {
    if (indicador) indicador.guardando();
    if (!programarGuardado) programarGuardado = window.TemisUI.debounce(guardar, 550);
    programarGuardado();
  }
  function alEditarAhora() {
    if (indicador) indicador.guardando();
    guardar();
  }

  /* ---------------------------------------------------------------------
     Datos
     --------------------------------------------------------------------- */
  function estrategias() {
    var d = T.datos();
    if (!d.estrategias || typeof d.estrategias !== 'object') d.estrategias = { proyecto: '', filas: {} };
    var e = d.estrategias;
    if (typeof e.proyecto !== 'string') e.proyecto = '';
    /* Si viniera del esquema anterior (arreglo), se descarta: no había
       forma de saber a qué rama pertenecía cada renglón. */
    if (!e.filas || typeof e.filas !== 'object' || Array.isArray(e.filas)) e.filas = {};
    /* "plazo" guardaba un ciclo escolar; ahora se compromete una fecha
       concreta en "fechaVerificacion". La llave vieja se descarta para que
       no cuente como captura ni reaparezca en el informe. */
    Object.keys(e.filas).forEach(function (clave) { delete e.filas[clave].plazo; });
    return e;
  }

  function objetivos() {
    var o = T.datos().arbolObjetivos;
    if (!o || typeof o !== 'object') return { central: '', medios: [], fines: [] };
    return {
      central: typeof o.central === 'string' ? o.central : '',
      medios: Array.isArray(o.medios) ? o.medios : [],
      fines: Array.isArray(o.fines) ? o.fines : []
    };
  }

  function generado(o) {
    return o.medios.length > 0 || String(o.central || '').trim();
  }

  /* Los renglones que le tocan al plan según el árbol de objetivos. Cada
     uno lleva su clave estable, la pareja heredada y a qué rama pertenece
     para poder agruparlos. */
  function renglonesDe(o) {
    var filas = [];
    for (var i = 0; i < o.medios.length; i++) {
      var subs = o.medios[i].subs || [];
      if (!subs.length) {
        /* Rama sin sub-niveles: aporta un renglón al nivel del medio, para
           que no quede fuera del plan. */
        filas.push({
          clave: String(i + 1), rama: i, nivel: 1,
          etiqueta: 'Medio ' + (i + 1),
          medio: o.medios[i].texto, fin: o.fines[i].texto
        });
        continue;
      }
      for (var j = 0; j < subs.length; j++) {
        filas.push({
          clave: (i + 1) + '.' + (j + 1), rama: i, nivel: 2,
          etiqueta: (i + 1) + '.' + (j + 1),
          medio: subs[j], fin: (o.fines[i].subs || [])[j] || ''
        });
      }
    }
    return filas;
  }

  function filaDe(e, clave) {
    if (!e.filas[clave]) e.filas[clave] = {};
    return e.filas[clave];
  }

  /* Renglones capturados que ya no corresponden a ninguna rama del árbol:
     el plantel encogió su árbol después de haber trabajado el plan. */
  function huerfanas(e, renglones) {
    var vigentes = {};
    renglones.forEach(function (r) { vigentes[r.clave] = true; });
    return Object.keys(e.filas).filter(function (clave) {
      if (vigentes[clave]) return false;
      return tieneCaptura(e.filas[clave]);
    });
  }

  function tieneCaptura(fila) {
    return Object.keys(fila || {}).some(function (k) {
      return String(fila[k] == null ? '' : fila[k]).trim();
    });
  }

  /* ---------------------------------------------------------------------
     Fechas y cronograma

     `new Date('2027-06-30')` se interpreta como UTC y, según la zona
     horaria, se muestra como el 29: en un cronograma eso corre las barras
     un día entero. Por eso las fechas se construyen siempre por partes.
     --------------------------------------------------------------------- */
  var MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var DIA_MS = 86400000;

  function aFecha(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return null;
    var p = iso.split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function hoy() {
    var d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function fechasInvertidas(f) {
    var i = aFecha(f.fechaInicio), v = aFecha(f.fechaVerificacion);
    return !!(i && v && v < i);
  }

  /* Resultado del ejercicio de verificación (fase 6, módulo Seguimiento).
     El símbolo se dibuja en el hito del cronograma: la barra dice cuándo,
     el hito dice qué pasó. */
  var CUMPLIMIENTOS = [
    { clave: 'realizada',    rotulo: 'Realizada',              simbolo: '✓' },
    { clave: 'parcial',      rotulo: 'Parcialmente realizada', simbolo: '½' },
    { clave: 'no-realizada', rotulo: 'No realizada',           simbolo: '✕' }
  ];

  function cumplimientoDe(clave) {
    for (var i = 0; i < CUMPLIMIENTOS.length; i++) {
      if (CUMPLIMIENTOS[i].clave === clave) return CUMPLIMIENTOS[i];
    }
    return null;
  }

  /* Estado de una acción. Mientras nadie la verifique, se deduce de las
     fechas y del día de hoy —y el último estado es "pendiente de
     verificar", nunca "incumplida": la herramienta sólo sabe que la fecha
     pasó—. En cuanto alguien la verifica, ese juicio manda sobre el
     cálculo, porque ya hay un dato real donde antes había una inferencia. */
  function estadoDe(f) {
    if (fechasInvertidas(f)) return { clave: 'error', rotulo: 'Fechas invertidas' };

    var c = cumplimientoDe(f.cumplimiento);
    if (c) return { clave: c.clave, rotulo: c.rotulo, simbolo: c.simbolo, verificada: true };

    var i = aFecha(f.fechaInicio), v = aFecha(f.fechaVerificacion);
    if (!i && !v) return { clave: 'sin', rotulo: 'Sin programar' };
    if (!i) return { clave: 'sin', rotulo: 'Falta la fecha de inicio' };
    if (!v) return { clave: 'sin', rotulo: 'Falta la fecha de verificación' };

    var h = hoy();
    if (h < i) return { clave: 'por-iniciar', rotulo: 'Por iniciar' };
    if (h <= v) return { clave: 'en-curso', rotulo: 'En curso' };
    return { clave: 'por-verificar', rotulo: 'Pendiente de verificar' };
  }

  function numero(v) {
    var n = Number(String(v == null ? '' : v).replace(',', '.'));
    return (String(v || '').trim() === '' || isNaN(n)) ? null : n;
  }

  /* ¿Se alcanzó la meta? La DIRECCIÓN se deduce de la propia base y meta,
     no de la polaridad del indicador: si la meta es menor que la base, se
     buscaba bajar (abandono, desagrado); si es mayor, subir. Sin base no
     hay dirección conocida y no se emite juicio. */
  function metaAlcanzada(f) {
    var base = numero(f.lineaBase), meta = numero(f.meta), alcanzado = numero(f.valorAlcanzado);
    if (meta === null || alcanzado === null || base === null) return null;
    if (meta > base) return alcanzado >= meta;
    if (meta < base) return alcanzado <= meta;
    return alcanzado === meta;
  }

  /* Una observación es obligatoria cuando la acción no se realizó por
     completo: un "no realizada" sin razón no sirve para el ciclo
     siguiente. */
  function faltaObservacion(f) {
    return !!f.cumplimiento && f.cumplimiento !== 'realizada' && !String(f.observaciones || '').trim();
  }

  /* Rango del eje: del primer día del mes más temprano al último del mes
     más tardío, para que las barras encajen con la retícula mensual. */
  function rangoDe(e, renglones) {
    var min = null, max = null;
    renglones.forEach(function (r) {
      var f = (e.filas || {})[r.clave] || {};
      [aFecha(f.fechaInicio), aFecha(f.fechaVerificacion)].forEach(function (d) {
        if (!d) return;
        if (!min || d < min) min = d;
        if (!max || d > max) max = d;
      });
    });
    if (!min) return null;

    var inicio = new Date(min.getFullYear(), min.getMonth(), 1);
    var fin = new Date(max.getFullYear(), max.getMonth() + 1, 0);
    var meses = [];
    var y = inicio.getFullYear(), m = inicio.getMonth();
    while (y < fin.getFullYear() || (y === fin.getFullYear() && m <= fin.getMonth())) {
      meses.push({ anio: y, mes: m });
      m++; if (m > 11) { m = 0; y++; }
    }
    return { inicio: inicio, fin: fin, meses: meses, dias: (fin - inicio) / DIA_MS + 1 };
  }

  function posicion(rango, fecha) {
    return ((fecha - rango.inicio) / DIA_MS) / rango.dias * 100;
  }

  function barraDe(rango, f) {
    var i = aFecha(f.fechaInicio), v = aFecha(f.fechaVerificacion);
    if (!i || !v || v < i) return null;
    var izq = posicion(rango, i);
    /* +1 día para que una acción de un solo día tenga cuerpo visible. */
    var ancho = posicion(rango, v) - izq + (1 / rango.dias * 100);
    return { izq: izq, ancho: Math.max(ancho, 1.2) };
  }

  function cronogramaHTML(e, o, renglones) {
    var rango = rangoDe(e, renglones);
    if (!rango) {
      return '<div class="vacio">' +
        '<p class="vacio__titulo">Todavía no hay fechas</p>' +
        '<p class="vacio__texto">Captura el periodo de ejecución de al menos una línea de acción y el cronograma se dibuja solo.</p>' +
      '</div>';
    }

    var anioPrevio = null;
    var encabezado = rango.meses.map(function (m) {
      var etiqueta = MESES_CORTOS[m.mes] + (m.anio !== anioPrevio ? ' ' + m.anio : '');
      anioPrevio = m.anio;
      return '<span class="crono__mes">' + T.esc(etiqueta) + '</span>';
    }).join('');

    var h = hoy();
    var lineaHoy = (h >= rango.inicio && h <= rango.fin)
      ? '<span class="crono__hoy" style="left:' + posicion(rango, h).toFixed(3) + '%"><em>hoy</em></span>'
      : '';

    var filas = '';
    var ramaPrevia = -1;

    renglones.forEach(function (r) {
      if (r.rama !== ramaPrevia) {
        ramaPrevia = r.rama;
        filas +=
          '<div class="crono__rama">' +
            '<span class="crono__rama-num">Rama ' + (r.rama + 1) + '</span>' +
            '<span class="crono__rama-texto">' + T.esc(o.medios[r.rama].texto || '—') + '</span>' +
          '</div>';
      }

      var f = (e.filas || {})[r.clave] || {};
      var estado = estadoDe(f);
      var barra = barraDe(rango, f);

      var pista = barra
        ? '<span class="crono__barra crono__barra--' + estado.clave + '" ' +
            'style="left:' + barra.izq.toFixed(3) + '%;width:' + barra.ancho.toFixed(3) + '%" ' +
            'title="' + T.esc(f.fechaInicio + ' → ' + f.fechaVerificacion) + '">' +
            '<i class="crono__hito' + (estado.verificada ? ' crono__hito--verificado' : '') + '" aria-hidden="true">' +
              (estado.simbolo || '') + '</i>' +
          '</span>'
        : '<span class="crono__sin-barra">' + T.esc(estado.rotulo) + '</span>';

      filas +=
        '<div class="crono__fila">' +
          '<div class="crono__ficha">' +
            '<span class="crono__clave">' + T.esc(r.etiqueta) + '</span>' +
            '<span class="crono__accion">' + (String(f.lineaAccion || '').trim() ? T.esc(f.lineaAccion) : '<em>Sin línea de acción</em>') + '</span>' +
            '<span class="crono__responsable">' + (String(f.responsable || '').trim() ? T.esc(f.responsable) : 'Sin responsable') + '</span>' +
            '<span class="crono__estado crono__estado--' + estado.clave + '">' + T.esc(estado.rotulo) + '</span>' +
          '</div>' +
          '<div class="crono__pista">' + pista + '</div>' +
        '</div>';
    });

    return (
      '<div class="crono" style="--meses:' + rango.meses.length + '">' +
        '<div class="crono__cabeza">' +
          '<div class="crono__ficha crono__ficha--titulo">Línea de acción</div>' +
          '<div class="crono__meses">' + encabezado + '</div>' +
        '</div>' +
        '<div class="crono__cuerpo">' +
          /* La retícula se dibuja con elementos reales y no con un
             degradado de fondo: al imprimir, el degradado se rasterizaba
             mal y pintaba toda la pista de negro. */
          '<div class="crono__reticula" aria-hidden="true">' +
            rango.meses.map(function () { return '<span></span>'; }).join('') +
          '</div>' +
          lineaHoy + filas +
        '</div>' +
        '<div class="crono__leyenda">' +
          '<span><i class="crono__muestra crono__muestra--por-iniciar"></i>Por iniciar</span>' +
          '<span><i class="crono__muestra crono__muestra--en-curso"></i>En curso</span>' +
          '<span><i class="crono__muestra crono__muestra--por-verificar"></i>Pendiente de verificar</span>' +
          '<span><i class="crono__muestra crono__muestra--realizada"></i>Realizada</span>' +
          '<span><i class="crono__muestra crono__muestra--parcial"></i>Parcial</span>' +
          '<span><i class="crono__muestra crono__muestra--no-realizada"></i>No realizada</span>' +
        '</div>' +
      '</div>'
    );
  }

  function tarjetaCronograma(e, o, renglones) {
    return (
      '<section class="tarjeta">' +
        '<div class="seccion__cabeza">' +
          '<h3 class="seccion__titulo">Cronograma</h3>' +
          '<span class="pill pill--ciclo">Vista del plan</span>' +
        '</div>' +
        '<p class="seccion__ayuda">Las mismas líneas de acción de la matriz, ordenadas en el tiempo. La barra es el <strong>periodo de ejecución</strong> y el rombo marca la <strong>verificación</strong>. La línea vertical señala el día de hoy. Mientras nadie verifique, el color sale del calendario y una fecha vencida aparece como <em>pendiente de verificar</em> —la herramienta sabe que la fecha pasó, no si la acción se realizó—. En cuanto se verifica en el paso <strong>Seguimiento</strong>, el color pasa a decir el resultado y el hito lleva su símbolo: ✓ realizada, ½ parcial, ✕ no realizada.</p>' +
        '<div data-cronograma>' + cronogramaHTML(e, o, renglones) + '</div>' +
      '</section>'
    );
  }

  /* ---------------------------------------------------------------------
     Indicador de seguimiento y línea base
     --------------------------------------------------------------------- */
  function catalogo() {
    return (window.TemisIndicadores && window.TemisIndicadores.catalogo()) || [];
  }

  function opcionesIndicador(seleccion) {
    var html = '<option value=""' + (seleccion ? '' : ' selected') + '>Sin indicador</option>';
    catalogo().forEach(function (g) {
      html += '<optgroup label="' + T.esc(g.grupo) + '">';
      g.opciones.forEach(function (op) {
        html += '<option value="' + T.esc(op.clave) + '"' + (op.clave === seleccion ? ' selected' : '') + '>' +
          T.esc(op.rotulo) + '</option>';
      });
      html += '</optgroup>';
    });
    html += '<option value="otro"' + (seleccion === 'otro' ? ' selected' : '') + '>Otro (especificar)</option>';
    return html;
  }

  function fmtValor(valor, unidad) {
    if (valor === null || valor === undefined || valor === '' || isNaN(Number(valor))) return '';
    return Number(valor).toFixed(1);
  }

  /* ---------------------------------------------------------------------
     Plantilla
     --------------------------------------------------------------------- */
  function plantilla() {
    var o = objetivos();
    if (!generado(o)) return '<div class="modulo">' + tarjetaSinOrigen() + '</div>';

    var e = estrategias();
    var renglones = renglonesDe(o);

    return (
      '<div class="modulo modulo--amplio">' +
        tarjetaProyecto(e, o, renglones) +
        tarjetaMatriz(e, o, renglones) +
        tarjetaCronograma(e, o, renglones) +
      '</div>'
    );
  }

  function tarjetaSinOrigen() {
    return (
      '<section class="tarjeta">' +
        '<h3 class="seccion__titulo">Delimitación de estrategias de mejora</h3>' +
        '<p class="seccion__ayuda">Cada renglón de esta matriz nace de un par sub-medio ↔ sub-fin del árbol de objetivos, así que primero hay que construirlo.</p>' +
        '<div class="vacio">' +
          '<p class="vacio__titulo">Todavía no hay un árbol de objetivos</p>' +
          '<p class="vacio__texto">Genera el árbol de objetivos a partir del de problemas y reescribe sus enunciados en positivo. En cuanto exista, esta matriz se arma sola con sus ramas.</p>' +
        '</div>' +
        '<div style="margin-top:16px"><button type="button" class="btn btn--linea btn--sm" id="btn-ir-objetivos">Ir al árbol de objetivos</button></div>' +
      '</section>'
    );
  }

  /* --- Proyecto escolar y objetivo central heredado --- */
  function tarjetaProyecto(e, o, renglones) {
    var sobrantes = huerfanas(e, renglones);
    var aviso = sobrantes.length
      ? '<p class="nota-suave nota-suave--dorada">Hay <strong>' + sobrantes.length + '</strong> ' +
        (sobrantes.length === 1 ? 'renglón capturado que ya no corresponde' : 'renglones capturados que ya no corresponden') +
        ' a ninguna rama del árbol de objetivos (' + T.esc(sobrantes.join(', ')) + '), porque el árbol se redujo después. ' +
        'Su contenido sigue guardado pero no aparece en la matriz ni en el informe.</p>'
      : '';

    return (
      '<section class="tarjeta">' +
        '<h3 class="seccion__titulo">Proyecto escolar</h3>' +
        '<p class="seccion__ayuda">El nombre con el que el plantel identifica su proyecto de mejora, y el objetivo central que persigue —heredado del árbol de objetivos, no se edita aquí—.</p>' +
        '<label class="campo-mod campo-mod--ancho">' +
          '<span>Nombre del proyecto</span>' +
          '<input type="text" id="proyecto" value="' + T.esc(e.proyecto) + '" placeholder="Ej. Acompañamiento para la acreditación plena">' +
        '</label>' +
        '<div class="objetivo-heredado">' +
          '<span class="objetivo-heredado__rotulo">Objetivo central</span>' +
          '<p class="objetivo-heredado__texto">' + (String(o.central || '').trim() ? T.esc(o.central) : 'Sin redactar en el árbol de objetivos') + '</p>' +
        '</div>' +
        aviso +
      '</section>'
    );
  }

  /* --- La matriz --- */
  var COLUMNAS = 7;

  /* El encabezado de columnas se repite bajo la franja de cada rama: se
     lee mejor "rama → qué se pide de ella" que un encabezado único allá
     arriba, lejos de los renglones que gobierna. */
  function encabezadoColumnas() {
    return (
      '<tr class="fila-columnas">' +
        '<th scope="col">Sub-medio</th><th scope="col">Sub-fin</th>' +
        '<th scope="col">Línea de acción</th>' +
        '<th scope="col">Indicador de seguimiento · línea base y meta</th>' +
        '<th scope="col">Evidencia</th><th scope="col">Responsable</th>' +
        '<th scope="col">Periodo de ejecución</th>' +
      '</tr>'
    );
  }

  function tarjetaMatriz(e, o, renglones) {
    var cuerpo = '';
    var ramaPrevia = -1;

    renglones.forEach(function (r) {
      if (r.rama !== ramaPrevia) {
        ramaPrevia = r.rama;
        cuerpo +=
          /* El contenido va en un div: un <td> con display:flex queda
             fuera del algoritmo de tabla y su colspan deja de valer. */
          '<tr class="fila-grupo fila-rama"><td colspan="' + COLUMNAS + '"><div class="fila-rama__caja">' +
            '<span class="fila-rama__num">Rama ' + (r.rama + 1) + '</span>' +
            '<span class="fila-rama__par"><em>Medio</em> ' + T.esc(o.medios[r.rama].texto || '—') + '</span>' +
            /* La flecha hace visible el tránsito del medio al fin. */
            '<span class="fila-rama__flecha" aria-hidden="true">→</span>' +
            '<span class="fila-rama__par"><em>Fin</em> ' + T.esc(o.fines[r.rama].texto || '—') + '</span>' +
          '</div></td></tr>' +
          encabezadoColumnas();
      }
      cuerpo += filaMatriz(e, r);
    });

    var conteo = renglones.length;

    return (
      '<section class="tarjeta">' +
        '<div class="seccion__cabeza">' +
          '<h3 class="seccion__titulo">Matriz de estrategias</h3>' +
          '<span class="pill pill--ciclo">' + conteo + ' ' + (conteo === 1 ? 'renglón' : 'renglones') + '</span>' +
        '</div>' +
        '<p class="seccion__ayuda">Un renglón por cada sub-medio con su sub-fin. El medio y el fin de cada rama encabezan su grupo y no se repiten renglón a renglón. Al elegir un indicador de seguimiento del catálogo, su <strong>línea base</strong> se toma del diagnóstico y queda fija: es el punto de partida del plan, no una cifra que deba moverse después.</p>' +
        '<div class="tabla-mod-envoltura"><table class="tabla-mod tabla-mod--densa tabla-matriz">' +
          '<tbody>' + cuerpo + '</tbody></table></div>' +
      '</section>'
    );
  }

  function filaMatriz(e, r) {
    var f = filaDe(e, r.clave);
    var esLibre = f.indicador === 'otro';
    var op = (f.indicador && !esLibre && window.TemisIndicadores)
      ? window.TemisIndicadores.porClave(f.indicador) : null;
    var unidad = esLibre ? (f.unidad || '') : (op ? op.unidad : '');

    var sufijo = unidad ? '<span class="matriz__unidad">' + T.esc(unidad) + '</span>' : '';
    var notaBase = f.lineaBasePeriodo
      ? '<span class="matriz__nota">Línea base tomada del diagnóstico ' + T.esc(f.lineaBasePeriodo) + '</span>'
      : '';

    /* Línea base y meta van bajo el selector del indicador al que se
       refieren, y en una sola línea: "de X a Y" es lo que hay que leer de
       un golpe, y así se ahorra una columna para la línea de acción. */
    var celdaIndicador =
      '<select data-fila="' + T.esc(r.clave) + '" data-c="indicador">' + opcionesIndicador(f.indicador || '') + '</select>' +
      (esLibre
        ? '<input type="text" class="matriz__libre" data-fila="' + T.esc(r.clave) + '" data-c="indicadorLibre" value="' + T.esc(f.indicadorLibre || '') + '" placeholder="Nombre del indicador">' +
          '<input type="text" class="matriz__libre" data-fila="' + T.esc(r.clave) + '" data-c="unidad" value="' + T.esc(f.unidad || '') + '" placeholder="Unidad de medida">'
        : '') +
      '<div class="matriz__base-meta">' +
        '<label><span>Línea base</span><input type="text" inputmode="decimal" data-fila="' + T.esc(r.clave) + '" data-c="lineaBase" value="' + T.esc(f.lineaBase || '') + '" placeholder="—"></label>' +
        '<span class="matriz__flecha" aria-hidden="true">→</span>' +
        '<label><span>Meta</span><input type="text" inputmode="decimal" data-fila="' + T.esc(r.clave) + '" data-c="meta" value="' + T.esc(f.meta || '') + '" placeholder="—"></label>' +
        sufijo +
      '</div>' + notaBase;

    return (
      '<tr data-renglon="' + T.esc(r.clave) + '">' +
        '<td class="matriz__heredado"><span class="matriz__clave">' + T.esc(r.etiqueta) + '</span>' + T.esc(r.medio || '—') + '</td>' +
        '<td class="matriz__heredado">' + T.esc(r.fin || '—') + '</td>' +
        '<td class="matriz__accion"><textarea rows="3" data-fila="' + T.esc(r.clave) + '" data-c="lineaAccion" placeholder="¿Qué se hará?">' + T.esc(f.lineaAccion || '') + '</textarea></td>' +
        '<td class="matriz__indicador">' + celdaIndicador + '</td>' +
        '<td class="matriz__evidencia"><textarea rows="3" data-fila="' + T.esc(r.clave) + '" data-c="evidencia" placeholder="¿Con qué se verifica?">' + T.esc(f.evidencia || '') + '</textarea></td>' +
        '<td class="matriz__responsable"><textarea rows="3" data-fila="' + T.esc(r.clave) + '" data-c="responsable" placeholder="¿Quién?">' + T.esc(f.responsable || '') + '</textarea></td>' +
        '<td class="matriz__fechas">' + celdaFechas(r, f) + '</td>' +
      '</tr>'
    );
  }

  /* Fechas concretas, no ciclos escolares: obligan a comprometerse. Van
     apiladas y no lado a lado como la línea base y la meta, porque un
     campo de fecha es mucho más ancho que un número y en horizontal
     forzaría a la tabla a desplazarse otra vez. */
  function celdaFechas(r, f) {
    var invertidas = fechasInvertidas(f);
    var marca = invertidas ? ' class="campo-invalido" title="La verificación no puede ser anterior al inicio"' : '';

    return (
      '<label class="matriz__fecha-campo"><span>Inicio</span>' +
        '<input type="date" data-fila="' + T.esc(r.clave) + '" data-c="fechaInicio"' + marca + ' value="' + T.esc(f.fechaInicio || '') + '"></label>' +
      '<label class="matriz__fecha-campo"><span>Verificación</span>' +
        '<input type="date" data-fila="' + T.esc(r.clave) + '" data-c="fechaVerificacion"' + marca + ' value="' + T.esc(f.fechaVerificacion || '') + '"></label>' +
      (invertidas ? '<span class="matriz__nota matriz__nota--error">La verificación es anterior al inicio</span>' : '')
    );
  }

  /* ---------------------------------------------------------------------
     Vinculación
     --------------------------------------------------------------------- */
  function vincular(host) {
    var e = estrategias();

    var irObjetivos = host.querySelector('#btn-ir-objetivos');
    if (irObjetivos) irObjetivos.addEventListener('click', function () { location.hash = '#arbol-objetivos'; });

    var proyecto = host.querySelector('#proyecto');
    if (proyecto) proyecto.addEventListener('input', function () {
      e.proyecto = proyecto.value;
      alEditar();
    });

    host.querySelectorAll('textarea[data-fila], input[data-fila]').forEach(function (el) {
      el.addEventListener('input', function () {
        var f = filaDe(e, el.getAttribute('data-fila'));
        var campo = el.getAttribute('data-c');
        f[campo] = el.value;
        /* Si la base se escribe a mano deja de ser la cifra del
           diagnóstico, y decir que lo es sería falso. */
        if (campo === 'lineaBase') f.lineaBasePeriodo = '';
        alEditar();
        /* El cronograma es una vista de estos mismos datos: se redibuja
           solo, en su propio contenedor, sin tocar la matriz. */
        if (campo === 'fechaInicio' || campo === 'fechaVerificacion' ||
            campo === 'lineaAccion' || campo === 'responsable') {
          refrescarCronograma(host);
        }
      });
    });

    /* Elegir un indicador trae su línea base del diagnóstico y la congela
       junto con el periodo del que salió. CAMBIAR de indicador la vuelve a
       calcular: la base pertenece al indicador, así que conservar la del
       anterior daría una meta anclada a algo que ya no se está midiendo.
       Si el indicador nuevo no tiene valor capturado, se limpia para
       escribirla a mano en vez de heredar una cifra ajena. */
    host.querySelectorAll('select[data-fila][data-c="indicador"]').forEach(function (el) {
      el.addEventListener('change', function () {
        var f = filaDe(e, el.getAttribute('data-fila'));
        f.indicador = el.value;
        f.lineaBase = '';
        f.lineaBasePeriodo = '';

        if (!el.value || el.value === 'otro') {
          f.unidad = el.value === 'otro' ? (f.unidad || '') : '';
        } else {
          var op = window.TemisIndicadores.porClave(el.value);
          f.unidad = op ? op.unidad : '';
          if (op && op.valor !== null) {
            f.lineaBase = fmtValor(op.valor, op.unidad);
            f.lineaBasePeriodo = T.periodo();
          }
        }
        alEditarAhora();
        rerenderizar(host);
      });
    });
  }

  function refrescarCronograma(host) {
    var caja = host.querySelector('[data-cronograma]');
    if (!caja) return;
    var e = estrategias(), o = objetivos();
    caja.innerHTML = cronogramaHTML(e, o, renglonesDe(o));
    /* Las fechas invertidas se marcan en la propia celda de la matriz, con
       su aviso: sólo teñir los campos deja al usuario adivinando. */
    host.querySelectorAll('tr[data-renglon]').forEach(function (tr) {
      var f = (e.filas || {})[tr.getAttribute('data-renglon')] || {};
      var mal = fechasInvertidas(f);
      var celda = tr.querySelector('.matriz__fechas');
      if (!celda) return;

      celda.querySelectorAll('input').forEach(function (i) {
        i.classList.toggle('campo-invalido', mal);
        i.title = mal ? 'La verificación no puede ser anterior al inicio' : '';
      });

      var aviso = celda.querySelector('.matriz__nota--error');
      if (mal && !aviso) {
        celda.insertAdjacentHTML('beforeend', '<span class="matriz__nota matriz__nota--error">La verificación es anterior al inicio</span>');
      } else if (!mal && aviso) {
        aviso.remove();
      }
    });
  }

  function rerenderizar(host) {
    host.innerHTML = plantilla();
    vincular(host);
  }

  /* ---------------------------------------------------------------------
     Registro del módulo
     --------------------------------------------------------------------- */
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
      indicador = window.TemisUI.indicadorGuardado();
      host.innerHTML = plantilla();
      vincular(host);
    }
  });

  /* El informe consolidado necesita recorrer los mismos renglones. */
  window.TemisEstrategias = {
    renglones: function () { return renglonesDe(objetivos()); },
    datos: estrategias,
    /* El cronograma ya es de sólo lectura, así que el informe reutiliza el
       mismo dibujo en vez de duplicarlo. */
    cronograma: function () {
      var o = objetivos();
      return cronogramaHTML(estrategias(), o, renglonesDe(o));
    },
    estadoDe: estadoDe,
    fechasInvertidas: fechasInvertidas,
    aFecha: aFecha,
    CUMPLIMIENTOS: CUMPLIMIENTOS,
    metaAlcanzada: metaAlcanzada,
    faltaObservacion: faltaObservacion,
    numero: numero,
    filaDe: function (clave) { return filaDe(estrategias(), clave); },
    medioDe: function (rama) { return (objetivos().medios[rama] || {}).texto || ''; },
    finDe: function (rama) { return (objetivos().fines[rama] || {}).texto || ''; }
  };
})();
