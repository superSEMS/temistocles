/****************************************************************************************
 *  TEMÍSTOCLES — Backend (Google Apps Script)
 *  Estrategias de mejora continua · Supervisión SEMS · Estado de México
 *
 *  Pega TODO este código en:  tu Hoja → Extensiones → Apps Script
 *  Luego cambia la frase secreta de abajo y publícalo como "Aplicación web".
 *  Los pasos completos están en «PASOS - Conectar Temístocles con Google Sheets.md».
 ****************************************************************************************/

/* 🔒 CÁMBIALA. Es la firma con la que se sellan las sesiones.
   Nunca sale de aquí: no viaja al navegador ni aparece en el sitio publicado.
   Si la cambias después, todos tendrán que volver a iniciar sesión (nada más). */
var SECRET = 'PON-AQUI-TU-FRASE-SECRETA';

/* Una celda de Google Sheets admite 50 000 caracteres. El estado de un plantel
   —varios periodos de indicadores, dos árboles, la matriz y el seguimiento—
   puede pasarlos, así que se guarda partido en trozos y se rearma al leer.
   Sin esto la pérdida sería silenciosa: Sheets recorta y no avisa. */
var TROZO = 40000;

/* Número de versión del backend. No cumple ninguna función interna: sirve
   para saber desde fuera qué código está realmente publicado. Guardar el
   código NO lo publica —hay que crear una versión nueva de la implementación—
   y sin este dato la única forma de notarlo era medir el tiempo y deducirlo. */
var VERSION_BACKEND = '1.1';

/* ============================ Punto de entrada ============================ */

function doGet(e) {
  return json_({ ok: true, msg: 'API de Temístocles activa.', version: VERSION_BACKEND });
}

function doPost(e) {
  /* El candado serializa los guardados. Antes se pedía sin mirar si se había
     obtenido: si dos planteles guardaban a la vez y uno no lo conseguía,
     escribía igual y podía dejar la hoja inconsistente. */
  var lock = LockService.getScriptLock();
  var conCandado = false;
  try { conCandado = lock.tryLock(25000); } catch (_) { conCandado = false; }

  try {
    var req = JSON.parse(e.postData.contents);
    if (!conCandado && req.accion === 'push') {
      return json_({ ok: false, error: 'El servidor estaba ocupado. Se reintentará en unos segundos.', ocupado: true });
    }
    asegurarHojas_();

    switch (req.accion) {
      case 'ping':
        return json_({ ok: true, cuentas: contarUsuarios_(), version: VERSION_BACKEND });

      case 'login':
        return json_(login_(req));

      case 'pull':
        return json_(conSesion_(req, function (u) {
          return { ok: true, datos: leerDatos_(u.usuario) };
        }));

      case 'push':
        return json_(conSesion_(req, function (u) {
          guardarDatos_(u.usuario, req.datos);
          try { volcarTablas_(u.usuario, req.datos); }
          catch (err) { /* Las tablas de consulta son un extra: si fallan, el
                           respaldo real ya quedó escrito y no se pierde nada. */ }
          return { ok: true, ts: new Date() };
        }));

      default:
        return json_({ ok: false, error: 'Acción no reconocida: ' + req.accion });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ============================ Estructura de la hoja ============================ */

function hoja_(nombre, encabezados) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(nombre);
  if (!sh) {
    sh = ss.insertSheet(nombre);
    if (encabezados) sh.appendRow(encabezados);
    sh.setFrozenRows(1);
  } else if (encabezados && sh.getLastRow() === 0) {
    sh.appendRow(encabezados);
    sh.setFrozenRows(1);
  }
  return sh;
}

function asegurarHojas_() {
  /* Fuente de verdad */
  hoja_('usuarios', ['usuario', 'nombre', 'rol', 'supervisor', 'salt', 'hash', 'activo', 'creado']);
  hoja_('datos',    ['usuario', 'parte', 'contenido', 'actualizado']);

  /* Tablas de consulta: se regeneran solas en cada guardado. NO se editan
     a mano — lo que se escriba aquí se pierde en el siguiente guardado. */
  hoja_('panel',       ['plantel', 'cct', 'subsistema', 'supervisor', 'director', 'proyecto',
                        'periodo', 'problema central', 'objetivo central', 'líneas de acción',
                        'verificadas', 'avance %', 'actualizado']);
  hoja_('estrategias', ['plantel', 'clave', 'medio', 'fin', 'línea de acción', 'indicador',
                        'línea base', 'meta', 'evidencia', 'responsable', 'inicio',
                        'fecha de verificación', 'cumplimiento', 'valor alcanzado', 'observaciones']);
  hoja_('arbol',       ['plantel', 'árbol', 'nivel', 'clave', 'texto']);

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ['Hoja 1', 'Hoja1', 'Sheet1'].forEach(function (n) {
    var d = ss.getSheetByName(n);
    if (d && ss.getSheets().length > 1 && d.getLastRow() === 0) ss.deleteSheet(d);
  });
}

/* ============================ Seguridad ============================ */

function sha256_(s) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
}
function hmac_(s) {
  return Utilities.base64Encode(Utilities.computeHmacSha256Signature(s, SECRET));
}
function nuevaSal_() { return Utilities.getUuid().replace(/-/g, ''); }
function hashPass_(sal, pass) { return sha256_(sal + '|' + pass); }

/* El token se deriva del hash de la contraseña: cambiarla invalida las
   sesiones abiertas sin necesidad de llevar una lista de sesiones. */
function token_(usuario, hash) { return hmac_(usuario + '|' + hash); }

/* ============================ Usuarios ============================ */

function contarUsuarios_() { return Math.max(0, hoja_('usuarios').getLastRow() - 1); }

function buscarUsuario_(usuario) {
  var r = hoja_('usuarios').getDataRange().getValues();
  for (var i = 1; i < r.length; i++) {
    if (String(r[i][0]).toLowerCase() === String(usuario).toLowerCase()) {
      return {
        fila: i + 1, usuario: String(r[i][0]), nombre: r[i][1], rol: String(r[i][2] || 'plantel'),
        supervisor: r[i][3], salt: r[i][4], hash: r[i][5], activo: String(r[i][6] || 'sí')
      };
    }
  }
  return null;
}

function crearUsuario_(n) {
  if (!n || !n.usuario || !n.contrasena) return { ok: false, error: 'Faltan usuario o contraseña.' };
  if (buscarUsuario_(n.usuario)) return { ok: false, error: 'El usuario «' + n.usuario + '» ya existe.' };
  var sal = nuevaSal_();
  hoja_('usuarios').appendRow([
    n.usuario, n.nombre || '', n.rol || 'plantel', n.supervisor || '',
    sal, hashPass_(sal, n.contrasena), 'sí', new Date()
  ]);
  return { ok: true };
}

function login_(req) {
  var u = buscarUsuario_(req.usuario);
  /* Mismo mensaje para usuario inexistente y contraseña equivocada: decir
     cuál de los dos falló le confirma a un extraño qué cuentas existen. */
  var negado = { ok: false, error: 'Usuario o contraseña incorrectos.' };
  if (!u) return negado;
  if (u.activo.toLowerCase() === 'no') return { ok: false, error: 'Esta cuenta está desactivada. Contacta a tu supervisor.' };
  if (hashPass_(u.salt, req.contrasena) !== u.hash) return negado;
  return {
    ok: true,
    token: token_(u.usuario, u.hash),
    perfil: { usuario: u.usuario, nombre: u.nombre, rol: u.rol, supervisor: u.supervisor }
  };
}

function conSesion_(req, fn) {
  var u = buscarUsuario_(req.usuario);
  if (!u || token_(u.usuario, u.hash) !== req.token) {
    return { ok: false, error: 'La sesión ya no es válida. Vuelve a entrar.', autenticacion: true };
  }
  if (u.activo.toLowerCase() === 'no') {
    return { ok: false, error: 'Esta cuenta está desactivada.', autenticacion: true };
  }
  return fn(u);
}

/* ============================ Datos por plantel ============================ */

/* Sustituye de golpe todas las filas de un plantel en una hoja.

   Antes esto borraba fila por fila, y ahí estaba el problema: cada borrado
   es una operación independiente contra Google. Un plantel con su árbol
   completo son unas cuarenta y tantas filas, y el guardado se iba a 15-20
   segundos —tanto que el navegador llegaba a rendirse y avisaba «sin
   conexión» con la red en perfecto estado.

   Ahora se lee la hoja una vez, se arma en memoria cómo debe quedar y se
   escribe de una sola vez. Tres operaciones en lugar de cuarenta y seis. */
function reemplazarBloque_(sh, usuario, nuevas, columnas) {
  var v = sh.getDataRange().getValues();
  var filasAntes = Math.max(0, v.length - 1);
  var objetivo = String(usuario).toLowerCase();

  /* Se conservan intactas las filas de los demás planteles. */
  var cuerpo = [];
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]).toLowerCase() !== objetivo) cuerpo.push(ajustar_(v[i], columnas));
  }
  for (var j = 0; j < nuevas.length; j++) cuerpo.push(ajustar_(nuevas[j], columnas));

  if (cuerpo.length) sh.getRange(2, 1, cuerpo.length, columnas).setValues(cuerpo);

  /* Si ahora hay menos filas que antes, el sobrante se elimina en una sola
     llamada en vez de una por fila. */
  var sobrante = filasAntes - cuerpo.length;
  if (sobrante > 0) sh.deleteRows(2 + cuerpo.length, sobrante);
}

/* Iguala el ancho de una fila al de la hoja: si alguien añadió una columna a
   mano, `setValues` fallaría por desajuste de dimensiones. */
function ajustar_(fila, columnas) {
  var out = [];
  for (var i = 0; i < columnas; i++) out.push(fila[i] === undefined ? '' : fila[i]);
  return out;
}

function leerDatos_(usuario) {
  var v = hoja_('datos').getDataRange().getValues(), trozos = [];
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]).toLowerCase() === String(usuario).toLowerCase()) {
      trozos.push({ parte: Number(v[i][1]) || 0, texto: String(v[i][2] || '') });
    }
  }
  if (!trozos.length) return null;
  trozos.sort(function (a, b) { return a.parte - b.parte; });
  var texto = trozos.map(function (t) { return t.texto; }).join('');
  try { return JSON.parse(texto); }
  catch (e) { return null; }
}

function guardarDatos_(usuario, datos) {
  var texto = JSON.stringify(datos || {});
  var ahora = new Date();

  var nuevas = [];
  for (var i = 0, parte = 1; i < texto.length; i += TROZO, parte++) {
    nuevas.push([usuario, parte, texto.substr(i, TROZO), ahora]);
  }
  if (!nuevas.length) nuevas.push([usuario, 1, '{}', ahora]);

  reemplazarBloque_(hoja_('datos'), usuario, nuevas, 4);
}

/* ============================ Tablas de consulta ============================
   Se regeneran a partir del JSON en cada guardado. Son de SÓLO LECTURA: el
   respaldo real vive en la pestaña «datos», así que si algo aquí sale mal no
   se pierde información, sólo la comodidad de mirarla en columnas.
   ========================================================================== */

function txt_(v) { return v === null || v === undefined ? '' : String(v); }

function reemplazarFilas_(nombre, usuario, filas, columnas) {
  reemplazarBloque_(hoja_(nombre), usuario, filas, columnas);
}

function volcarTablas_(usuario, d) {
  if (!d || typeof d !== 'object') return;
  var p  = d.plantel || {};
  var ap = d.arbolProblemas || {};
  var ao = d.arbolObjetivos || {};
  var es = d.estrategias || {};
  var filas = es.filas || {};
  var nombre = txt_(p.nombre) || usuario;

  /* --- estrategias: una fila por línea de acción --- */
  var claves = Object.keys(filas).sort(function (a, b) {
    var A = a.split('.').map(Number), B = b.split('.').map(Number);
    return (A[0] - B[0]) || ((A[1] || 0) - (B[1] || 0));
  });
  var medios = ao.medios || [], fines = ao.fines || [];
  var fEstr = [], hechas = 0;

  claves.forEach(function (clave) {
    var f = filas[clave] || {};
    var partes = clave.split('.');
    var i = Number(partes[0]) - 1, j = Number(partes[1]) - 1;
    var m = medios[i] || {}, fi = fines[i] || {};
    var medio = partes.length > 1 ? txt_((m.subs || [])[j]) : txt_(m.texto);
    var fin   = partes.length > 1 ? txt_((fi.subs || [])[j]) : txt_(fi.texto);
    if (txt_(f.cumplimiento) === 'realizada') hechas++;

    fEstr.push([nombre, clave, medio, fin, txt_(f.lineaAccion),
      txt_(f.indicadorLibre || f.indicador), txt_(f.lineaBase), txt_(f.meta),
      txt_(f.evidencia), txt_(f.responsable), txt_(f.fechaInicio), txt_(f.fechaVerificacion),
      txt_(f.cumplimiento), txt_(f.valorAlcanzado), txt_(f.observaciones)]);
  });
  reemplazarFilas_('estrategias', nombre, fEstr, 15);

  /* --- árbol: una fila por nodo, en los dos árboles --- */
  var fArbol = [];
  function volcarRamas_(etiqueta, nivel1, lista) {
    (lista || []).forEach(function (n, i) {
      fArbol.push([nombre, etiqueta, nivel1, String(i + 1), txt_(n.texto)]);
      (n.subs || []).forEach(function (sub, j) {
        fArbol.push([nombre, etiqueta, 'sub ' + nivel1, (i + 1) + '.' + (j + 1), txt_(sub)]);
      });
    });
  }
  if (txt_(ap.central)) fArbol.push([nombre, 'problemas', 'central', '', txt_(ap.central)]);
  volcarRamas_('problemas', 'causa', ap.causas);
  volcarRamas_('problemas', 'efecto', ap.efectos);
  if (txt_(ao.central)) fArbol.push([nombre, 'objetivos', 'central', '', txt_(ao.central)]);
  volcarRamas_('objetivos', 'medio', ao.medios);
  volcarRamas_('objetivos', 'fin', ao.fines);
  reemplazarFilas_('arbol', nombre, fArbol, 5);

  /* --- panel: una sola fila por plantel, para verlos todos de un vistazo --- */
  var u = buscarUsuario_(usuario) || {};
  var total = claves.length;
  var avance = total ? Math.round(hechas * 1000 / total) / 10 : '';
  reemplazarFilas_('panel', nombre, [[
    nombre, txt_(p.cct), txt_(p.subsistema), txt_(u.supervisor), txt_(p.director),
    txt_(es.proyecto), txt_(d.periodo), txt_(ap.central), txt_(ao.central),
    total, hechas, avance, txt_(d.actualizado)
  ]], 13);
}

/****************************************************************************************
 *  ALTA DE CUENTAS — se ejecuta UNA sola vez
 *
 *  1. Pega debajo, en CUENTAS, la lista que te entregó Temístocles.
 *  2. Menú «▶ Ejecutar» con la función  darDeAltaCuentas  seleccionada.
 *     El resultado sale abajo, en «Registro de ejecución». No abre ninguna
 *     ventana: si la abriera, lo haría en la pestaña de la hoja y la
 *     ejecución se quedaría esperando ahí.
 *  3. Cuando termine, BORRA el contenido de CUENTAS y guarda.
 *     Las contraseñas quedan cifradas en la hoja; aquí ya no hacen falta.
 *
 *  Volver a ejecutarla es inofensivo: respeta las cuentas que ya existen y
 *  sólo da de alta las que falten. Nunca cambia una contraseña.
 ****************************************************************************************/

var CUENTAS = [
  // { usuario: 'cbtis29', nombre: 'CBTis 29', rol: 'plantel', supervisor: 'eliseo.anaya', contrasena: '...' },
];

function darDeAltaCuentas() {
  asegurarHojas_();
  var altas = 0, existentes = 0, fallas = [];

  CUENTAS.forEach(function (c) {
    var r = crearUsuario_(c);
    if (r.ok) altas++;
    else if (r.error.indexOf('ya existe') >= 0) existentes++;
    else fallas.push(c.usuario + ': ' + r.error);
  });

  var msg = 'Cuentas nuevas: ' + altas + '\nYa existían: ' + existentes;
  if (fallas.length) msg += '\n\nNo se pudieron crear:\n' + fallas.join('\n');
  if (!CUENTAS.length) msg = 'La lista CUENTAS está vacía: pega ahí las cuentas y vuelve a ejecutar.';

  /* Sólo al registro. Un `alert` aquí sería una trampa: al ejecutar desde el
     editor, el diálogo se abre en la pestaña de la HOJA y la ejecución se
     queda detenida esperando un botón que nadie está viendo. El aviso en
     pantalla lo da menuDarDeAltaCuentas_, que sí corre desde la hoja. */
  Logger.log(msg);
  return msg;
}

function menuDarDeAltaCuentas_() {
  var msg = darDeAltaCuentas();
  SpreadsheetApp.getUi().alert(msg);
}

/* Menú de administración dentro de la propia hoja. */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Temístocles')
    .addItem('Dar de alta las cuentas', 'menuDarDeAltaCuentas_')
    .addItem('Cambiar la contraseña de una cuenta', 'menuCambiarPass_')
    .addItem('Activar o desactivar una cuenta', 'menuActivar_')
    .addToUi();
}

function menuCambiarPass_() {
  var ui = SpreadsheetApp.getUi();
  var u = ui.prompt('Cambiar contraseña', 'Usuario (por ejemplo: cbtis29)', ui.ButtonSet.OK_CANCEL);
  if (u.getSelectedButton() !== ui.Button.OK) return;
  var p = ui.prompt('Nueva contraseña', 'Mínimo 6 caracteres:', ui.ButtonSet.OK_CANCEL);
  if (p.getSelectedButton() !== ui.Button.OK) return;

  asegurarHojas_();
  var usuario = buscarUsuario_(u.getResponseText().trim());
  if (!usuario) { ui.alert('Ese usuario no existe.'); return; }
  if (String(p.getResponseText()).length < 6) { ui.alert('La contraseña debe tener al menos 6 caracteres.'); return; }

  var sal = nuevaSal_(), sh = hoja_('usuarios');
  sh.getRange(usuario.fila, 5).setValue(sal);
  sh.getRange(usuario.fila, 6).setValue(hashPass_(sal, p.getResponseText()));
  ui.alert('Listo. Esa cuenta tendrá que volver a entrar con la contraseña nueva.');
}

function menuActivar_() {
  var ui = SpreadsheetApp.getUi();
  var u = ui.prompt('Activar o desactivar', 'Usuario:', ui.ButtonSet.OK_CANCEL);
  if (u.getSelectedButton() !== ui.Button.OK) return;

  asegurarHojas_();
  var usuario = buscarUsuario_(u.getResponseText().trim());
  if (!usuario) { ui.alert('Ese usuario no existe.'); return; }
  var activar = usuario.activo.toLowerCase() === 'no';
  hoja_('usuarios').getRange(usuario.fila, 7).setValue(activar ? 'sí' : 'no');
  ui.alert('La cuenta quedó ' + (activar ? 'ACTIVA' : 'DESACTIVADA') + '.');
}
