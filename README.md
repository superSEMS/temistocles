# Temístocles

**Artefacto de Estrategias de Mejora Continua — Supervisión SEMS, Estado de México.**

Sitio para que los planteles supervisados diagnostiquen su situación institucional y
construyan, paso a paso, una estrategia de mejora continua siguiendo la Metodología
de Marco Lógico: **árbol de problemas → árbol de objetivos → tabla de estrategias**.

---

## Estado actual: Fase 7 en revisión

| Fase | Alcance | Estado |
|---|---|---|
| 1 | Estructura de navegación completa + login en modo demostración | ✅ Concluida |
| 2 | Módulo «Datos generales del plantel» | ✅ Concluida |
| 3 | Módulo «Indicadores de desempeño» + gráficas | ✅ Concluida |
| 4 | Módulo «Árbol de problemas» | ✅ Concluida |
| 5 | Módulo «Árbol de objetivos» | ✅ Concluida |
| 6 | «Delimitación de estrategias de mejora» + impresión/exportación | ✅ Concluida |
| 7 | Backend real: Google Sheets + Apps Script | En revisión |

Cada fase se revisa y aprueba antes de avanzar a la siguiente.

---

## Cómo probarlo

Al ser un sitio estático sin pasos de compilación, basta con servir la carpeta:

```bash
python3 -m http.server 8811
```

Después abre `http://localhost:8811`. En GitHub Pages funciona igual, publicando la
rama principal desde la raíz del repositorio.

### Credenciales de demostración (fases 1–6)

Contraseña única: **`demo2026`**. El usuario es el identificador del plantel (o de la
cuenta de supervisión); la pantalla de acceso incluye un panel que llena el
formulario con un clic.

**Cuenta de supervisión**

| Cuenta | Usuario | Cargo |
|---|---|---|
| Eliseo Anaya Dorantes | `eliseo.anaya` | Supervisor SEMS en el Estado de México |

En esta fase la sesión de supervisor aterriza igual que la de un plantel; el
selector para elegir entre los once planteles y el panel comparativo quedan para
una fase posterior.

**Planteles**

| Plantel | Usuario | CCT |
|---|---|---|
| CBTis 29 | `cbtis29` | 15DCT0161W |
| CBTis 133 | `cbtis133` | 15DCT0001I |
| CBTis 180 | `cbtis180` | 15DCT0213L |
| CBTis 203 | `cbtis203` | 15DCT0215J |
| CETis 36 | `cetis36` | 15DCT0004F |
| CETis 95 | `cetis95` | 15DCT0010Q |
| CBTis 289 | `cbtis289` | 15DCT0017J |
| CBTA 128 | `cbta128` | 15DTA0097N |
| CEB Ecatepec | `ceb-ecatepec` | 15DBP00007R |
| CEB Tecámac | `ceb-tecamac` | 15DBP00012C |
| CEB Nicolás Romero | `ceb-nicolas-romero` | 15DBP00011D |

---

## Estructura

```
index.html                 Pantalla de acceso y armazón de la aplicación
css/estilos.css            Identidad visual institucional (paleta SEP Pantone)
assets/logo-sep.js         Logo SEP embebido en base64
js/estado.js               Estado global, catálogos y persistencia
js/logo.js                 Transparencia del logo pixel a pixel (Canvas API)
js/login.js                Acceso y credenciales de demostración
js/app.js                  Navegación, cabecera y sesión
js/datos-generales.js      Módulo — fase 2
js/indicadores.js          Módulo — fase 3
js/arbol-comun.js          Mecánica compartida por los dos árboles
js/arbol-problemas.js      Módulo — fase 4
js/arbol-objetivos.js      Módulo — fase 5
js/tabla-estrategias.js    Módulo «Estrategias de mejora» — fase 6
js/seguimiento.js          Módulo «Seguimiento» — fase 6
js/impresion.js            Módulo «Informe consolidado» y respaldo — fase 6
```

### Cómo se agrega un módulo

Cada archivo de módulo se registra a sí mismo; `js/app.js` construye la navegación a
partir del registro, de modo que ningún archivo necesita conocer a los demás:

```js
Temistocles.registrarModulo({
  id: 'arbol-problemas',
  orden: 3,
  paso: 'III',
  etiqueta: 'Árbol de problemas',   // texto en la barra lateral
  titulo:   'Árbol de problemas',   // encabezado de la pantalla
  subtitulo:'…',
  icono:    'M12 3v5…',             // trazo SVG de 24×24
  fase:     4,
  render: function (host) { /* pinta el módulo dentro de host */ }
});
```

---

## Decisiones de diseño

- **Paleta SEP Pantone oficial**, única válida: verde oscuro `#002F2A` (627C), verde
  medio `#1E5B4F` (626C), guinda `#611232` (7421C), dorado `#A57F2C` (1255C) y crema
  `#E6D194` (7402C). Los colores de las imágenes de referencia de la MML —café,
  amarillo y verdes genéricos— no forman parte de la identidad y no se emplean.
- **Tipografía:** Playfair Display en encabezados; Barlow y Barlow Condensed en
  cuerpo, etiquetas y datos.
- **Logo SEP:** el fondo blanco se elimina pixel a pixel con Canvas API —no con
  `mix-blend-mode`—, para que la transparencia sobreviva a la exportación a PDF de la
  fase 6. Se generan dos variantes desde el mismo procesamiento: color original para
  superficies claras y monocromática en blanco para el verde institucional, donde el
  texto negro del logo original no alcanza contraste suficiente.
- **Menú replegable:** un botón discreto en la barra lateral la repliega a una
  franja delgada y le da al contenido toda la pantalla — importa sobre todo en los
  árboles y en la matriz, que son anchos (gana unos 230 px). Nunca se repliega del
  todo: la franja conserva el botón para que el menú no resulte irrecuperable. La
  preferencia se recuerda entre visitas, y no aplica por debajo de 900 px, donde la
  barra ya es un encabezado horizontal.
- **Persistencia:** cada plantel trabaja aislado bajo la llave
  `temistocles:v7:<usuario>` de `localStorage`, que desde la fase 7 es la **copia de
  trabajo** y ya no el único lugar donde vive la información: el respaldo real está en
  Google Sheets. Ningún módulo de interfaz sabe de esto —siguen llamando a
  `T.guardar()`—, porque toda la conversación con la red vive en `js/nube.js` y
  `js/estado.js`.

### Historial por periodo lectivo

Seis ciclos escolares soportados —`2025-2026` a `2030-2031`—, cada uno con **dos
periodos lectivos**: `2025-2026 (1)` para los semestres nones —1.º, 3.º y 5.º— y
`2025-2026 (2)` para los pares —2.º, 4.º y 6.º—. El periodo lectivo, no el ciclo,
es la unidad de captura de toda la herramienta: es lo que permite comparar un
semestre contra el inmediato superior.

Toda la información que evoluciona periodo a periodo se indexa primero por él,
para que el plantel capture únicamente el periodo nuevo y conserve los anteriores
como referencia. El periodo de trabajo es contexto de sesión —se elige en la barra
lateral, junto al plantel— y se recuerda entre visitas.

Los módulos nunca tocan esa estructura a mano; leen y escriben a través de
`js/estado.js`:

```js
Temistocles.periodo();                       // periodo de trabajo actual
Temistocles.semestresDe();                   // [1,3,5] o [2,4,6]
Temistocles.porPeriodo('matricula');         // datos de la sección en ese periodo
Temistocles.periodoSiguiente();              // el inmediato superior
Temistocles.periodoComparableAnterior(id);   // mismo semestre, un año antes
Temistocles.periodosCapturados('matricula'); // los que ya tienen información
```

Esto aplica a **matrícula, personal, infraestructura, equipo de cómputo e
indicadores**. La identificación del plantel, sus responsables y sus carreras
técnicas no llevan historial: son oferta educativa estable.

#### Herencia de un periodo (1) a su (2)

Al tocar por primera vez un periodo (2), `porPeriodo()` lo llena con lo capturado
en el (1) del mismo ciclo —matrícula, personal, infraestructura y equipo de
cómputo—, para que el plantel actualice en vez de partir de cero. La primera vez
que el sub-objeto se crea queda como copia independiente: editar el (2) después no
toca al (1), ni viceversa.

La matrícula es un caso especial: sus columnas son semestres, y los semestres de
un periodo (2) —2.º, 4.º, 6.º— no son los del (1) —1.º, 3.º, 5.º—. Copiar la cifra
tal cual la dejaría invisible, en una columna que ya no existe. En vez de eso se
**desplaza un semestre**: quien estaba en 1.º aparece como punto de partida en
2.º, quien estaba en 3.º en 4.º, y así sucesivamente — el plantel ajusta esa
cifra según quién se promovió. Cuando aplica, un aviso en el módulo lo explica.

### Datos generales: subtotales, infraestructura y equipo de cómputo

- **Matrícula y personal** muestran subtotal por fila (turno), subtotal por
  columna (semestre o categoría) y un total general —alumnos o personal en todo
  el plantel— que se recalcula en vivo mientras se captura, sin perder el foco del
  campo que se está editando.
- **Personal asignado** captura docentes y administrativos; se retiró la columna
  "Directivos" para evitar capturas ambiguas.
- **Infraestructura escolar** evalúa cada espacio en dos dimensiones
  independientes —**Estado físico** y **Equipamiento**—, porque un espacio puede
  estar bien conservado y mal equipado, o viceversa. El catálogo antepone
  "Edificios" como continente de todo lo demás, y ya no incluye "Oficinas": el
  inventario se centra en los espacios que usan los estudiantes prioritariamente.
- **Equipo de cómputo con acceso a internet** es una tabla nueva, con dos
  categorías de uso —equipos para estudiantes y para docentes—, cada una evaluada
  por su funcionalidad (que no presente fallas) y por la calidad de su
  conectividad (accesible, permanente y fluida).
- **Matrícula por carrera técnica** es una tabla nueva (sólo DGETI/DGETAyCM con
  carreras registradas): no toda la matrícula de un turno cursa la misma
  especialidad, así que este desglose —no la matrícula total del turno— es el
  denominador correcto de su aprobación en Indicadores. Mismo patrón de subtotal
  por carrera y por turno; no aplica en 1.º semestre. Hereda de un periodo (1) a
  su (2) con el mismo desplazamiento semestral que la matrícula general.

### Cómo se calcula cada indicador

El plantel captura **cifras absolutas**; el sistema deriva los porcentajes. La
tabla «Matrícula por turno y semestre» —donde se capturan «Acreditaron todo»,
«Promovidos», «Abandonos» y «Portabilidades»— muestra el subtotal de cada turno
(suma de sus semestres) y, debajo de ambas tablas, el total institucional del
periodo, actualizados en vivo mientras se escribe.

| Indicador | Cálculo | Captura que lo alimenta |
|---|---|---|
| Aprobación | acreditaron el 100% de sus asignaturas ÷ matrícula | «Acreditaron todo», por turno y semestre |
| Aprobación por asignatura | aprobados ÷ inscritos, **por turno** | Por asignatura, turno y semestre. Inscritos: matrícula del turno (tronco común) o matrícula por carrera (carreras técnicas) |
| Promoción | promovidos ÷ matrícula | «Promovidos», por turno y semestre |
| Abandono escolar | abandonos ÷ **matrícula de inicio del ciclo** | «Abandonos», por turno y semestre |
| Abandono por portabilidad | portabilidades ÷ **abandonos** | Proporción **del abandono escolar**, no de la matrícula |
| Eficiencia terminal | egresados ÷ nuevo ingreso de la generación | **Suspendida en la interfaz** (10 de agosto de 2026) — ver nota abajo |
| Crecimiento de matrícula | (matrícula actual − comparable) ÷ comparable | **Ninguna**: se deriva de la matrícula ya capturada |

**Abandono escolar, contra la matrícula de inicio del ciclo.** El abandono no se
calcula contra la matrícula del periodo que se esté viendo, sino siempre contra la
del periodo (1) del mismo ciclo —la matrícula de inicio—, vía
`Temistocles.periodoInicioCiclo()`. Dividir entre una matrícula que ya perdió a
quienes se busca contar infla el resultado; con la matrícula de inicio como
referencia estable, el abandono del **ciclo completo** se vuelve visible en cuanto
se reporta el periodo (2), sin necesidad de ningún cálculo adicional.

**Abandono escolar vs. abandono por portabilidad.** «Portabilidades» es un
**subconjunto** de «Abandonos», no una categoría aparte: de todos los que no se
reinscriben (Abandonos, el total), algunos lo hacen con trámite oficial de
portabilidad (Portabilidades). Por eso el abandono escolar es directamente
`abandonos ÷ matrícula de inicio` —sumar portabilidades encima contaría dos veces
a los mismos alumnos—, y el abandono por portabilidad es `portabilidades ÷
abandonos`: qué proporción del total se explica por trámite oficial y no por
abandono real. La tabla de captura marca en guinda si se registran más
portabilidades que abandonos en el mismo semestre, porque esa combinación es
imposible por definición.

Las asignaturas son el componente de formación fundamental del Marco Curricular
Común, más las **carreras técnicas** que cada plantel registre en datos generales.
La DGB no imparte carreras técnicas, así que en sus planteles esa sección no
aparece. Conforme a la malla curricular vigente, las carreras técnicas inician en
**2.º semestre**: en 1.º no se evalúan.

La captura de aprobación es **por turno**: cada asignatura muestra sus columnas de
Matutino y Vespertino por separado, y —sólo en planteles con ambos turnos— una
columna **Promedio** con la media simple entre los dos (o el único valor
disponible, si el otro turno está marcado «No aplica»). Cada turno tiene su propio
selector de dos opciones: el número exacto de inscritos, tomado de su matrícula
del semestre, o **«No aplica»** — porque las mallas curriculares varían
ligeramente entre subsistemas, y no toda asignatura corresponde a todo semestre en
todo turno. Al marcar «No aplica», los demás campos capturables de esa celda
(aprobados, aprobación) se deshabilitan y se muestran con una línea.

### Percepción estudiantil

Nueva tarjeta (10 de agosto de 2026), justo después de «Aprobación por asignatura»:
14 campos que capturan cifras absolutas de la encuesta de satisfacción que el
plantel aplica a sus estudiantes —igual que el resto del módulo, el plantel nunca
captura un porcentaje a mano—. Es del **periodo completo, sin desagregar por
semestre**: ese nivel de detalle se entrega directamente a cada plantel en la
retroalimentación, no hace falta para el diagnóstico institucional previo al árbol
de problemas. Sigue la lógica de turno del resto del módulo, con columna
**Promedio** entre turnos en los planteles con Matutino y Vespertino.

**Panel «Muestra de la encuesta».** Deliberadamente separado de la tabla de
indicadores —con acento dorado y campos de captura grandes—, porque es el dato que
gobierna todos los porcentajes de abajo, no un renglón más de la encuesta. Captura
los estudiantes encuestados por turno y expone, ya derivados:
- **Muestra total** y **matrícula del periodo** (esta última, ya conocida — se toma
  de los datos generales, no se vuelve a pedir).
- **Cobertura de la muestra**: qué proporción de la matrícula total respondió la
  encuesta.
- **Margen de error** (95% de confianza), con corrección por población finita,
  asumiendo el escenario más conservador (50/50) para cada pregunta —porque no se
  sabe de antemano qué proporción real tiene cada una—. Con una muestra que cubre a
  toda la matrícula, el margen es 0.

Si se captura un número de estudiantes mayor que la muestra del turno (en el panel)
o que la muestra en un indicador, el campo se marca en guinda —esa combinación es
imposible por definición—; lo mismo si la cobertura resultante supera el 100%.

Los 14 campos: Estudiantes que han considerado abandonar, Desagrado por la escuela,
Desagrado por la carrera, Desagrado por el ambiente, Desagrado por la enseñanza,
Trato cordial de docentes, Seguridad interior, Seguridad exterior, Desagrado con
espacios físicos, Desagrado con limpieza e higiene, Desagrado con equipamiento,
Utilidad de lo aprendido, Relación entre asignaturas y Dificultad para aprender.

**La alerta se enciende por polaridad, no siempre por el mismo lado.** Los campos
que expresan desagrado o una situación de por sí indeseable (los cinco «Desagrado
con…», «Estudiantes que han considerado abandonar» y «Dificultad para aprender»)
alertan cuando el valor es **alto** (por encima de 30). El resto —Trato cordial,
Seguridad interior/exterior, Utilidad de lo aprendido, Relación entre
asignaturas— alertan cuando el valor es **bajo** (por debajo de 70), igual que
aprobación. El umbral de 70/30 reutiliza el mismo criterio que ya usa el resto del
módulo (aprobación por asignatura, retención de generación en curso); no fue
un número que pidiera el usuario, así que puede ajustarse si con datos reales
resulta demasiado sensible o demasiado laxo.

**Eficiencia terminal: «Generaciones concluidas» + «Generación en curso» — suspendidas
en la interfaz (10 de agosto de 2026).** El usuario pidió ocultar las tres piezas de
este rediseño (las dos tarjetas y el tile «Eficiencia terminal» del resumen) mientras
reflexiona qué hacer con las eficiencias terminales de sus 11 planteles. El código
completo sigue en `js/indicadores.js` —`tarjetaGeneracionesConcluidas()`,
`tarjetaGeneracionesEnCurso()`, `eficienciaTerminal()` y todo su soporte—, sólo sin
invocar desde `plantilla()`/`tarjetaResumen()`, igual que «Evolución histórica» más
abajo. El diseño que sigue describe cómo funciona el mecanismo para cuando se retome:

- **Generaciones concluidas** es una tabla de captura manual —etiqueta, nuevo
  ingreso a 1.º, egresados— para el dato oficial de eficiencia terminal, incluida la
  historia anterior al uso de esta herramienta. El tile «Eficiencia terminal» del
  resumen toma la última generación de esta tabla.
- **Generación en curso** no se declara: en cuanto el plantel captura matrícula de
  1.er semestre en un periodo non, esa generación aparece sola aquí y se sigue cada
  periodo hasta que concluye —sin límite de cuántas generaciones simultáneas, y sin
  que el plantel tenga que hacer nada para que empiece o deje de aparecer—. Cada
  tarjeta muestra el semestre que le toca hoy (1.º a 6.º) y su **retención
  proyectada**: matrícula del semestre actual entre su ingreso a 1.º. Esto **no es
  la eficiencia terminal oficial** —es una señal de tendencia, aproximada porque
  compara semestres completos y no el mismo alumno uno por uno—; se recalcula sola
  en cada periodo, sin captura adicional. El ingreso a 1.º se toma automáticamente
  de la matrícula ya capturada, con opción de ajustarlo a mano si el dato real
  difiere (por ejemplo, un alumno que se incorporó después del corte). Cuando la
  generación llega a 6.º semestre, aparece un campo para capturar sus egresados: al
  hacerlo, la generación se cierra y pasa a «Generaciones concluidas» con su
  eficiencia terminal real, desapareciendo de «Generación en curso».

La antigua mención «valor proyectado temporal», exclusiva de los cuatro planteles de
nueva creación (CBTis 289, CEB Ecatepec, CEB Tecámac y CEB Nicolás Romero), quedó
reemplazada por este mecanismo — que ahora aplica a **cualquier** plantel con una
generación sin concluir, no sólo a los cuatro de nueva creación.

### Estudiantes por recurso

Tres proporciones —estudiantes por aula, por computadora con acceso a internet
(sólo el equipo destinado a estudiantes, no el de docentes) y por docente—, para
ver el aprovechamiento de los recursos del plantel en la atención a los
estudiantes. No requieren captura propia: se derivan de la matrícula, la
infraestructura, el equipo de cómputo y el personal ya capturados en el periodo.
Se muestran con estilo neutro (gris, no verde/guinda): son proporciones de
aprovechamiento, no un resultado de desempeño que se lea en bueno/malo.

### Evolución histórica — suspendida

La sección de gráficas está **suspendida desde el 9 de agosto de 2026** a pedido
del usuario, mientras redefine qué necesita graficar; no aparece en la interfaz.
El código sigue completo en `js/indicadores.js` —`tarjetaGraficas`, `construirGrafica`,
`activarInteraccionGraficas` y funciones auxiliares—, sólo sin invocarse desde
`plantilla()`. Antes de suspenderse llegó a tener: una sola gráfica combinada para
los indicadores porcentuales (para relacionar sus fluctuaciones) más una aparte
para la matrícula (por ser conteo, no porcentaje —combinar magnitudes distintas en
un eje es el anti-patrón de "eje doble"—); color por indicador y trazo
sólido/discontinuo por turno; paleta validada con la skill `dataviz`; cruce
interactivo con tarjeta emergente; y un enlace «Ver como tabla» por gráfica. Para
reactivarla, volver a llamar `tarjetaGraficas()` desde `plantilla()`.

## Árbol de problemas (fase 4)

Dos secciones: **estructura del árbol** (selectores) y **el árbol** (superficie de
escritura). El módulo es también material didáctico —el supervisor lo usa para
enseñar el método a los equipos directivos—, así que cada decisión favorece la
comprensión de quien nunca ha hecho un árbol de problemas sobre la densidad de
información.

**Se escribe directamente sobre el dibujo.** No hay formulario aparte: cada nodo del
árbol contiene su propio campo, que crece con el texto. Quien redacta ve, mientras
lo hace, que está escribiendo dentro de una estructura con un arriba —lo que el
problema provoca— y un abajo —lo que lo origina—. Los campos vacíos preguntan en vez
de describir: *«¿Por qué ocurre?»*, *«¿Qué provoca?»*, *«¿Y por qué ocurre eso?»*.

**Primero la forma, luego el contenido.** Los selectores de estructura fijan cuántas
causas y efectos habrá —hasta **5**, un límite deliberado: más allá el diagrama deja
de leerse en pantalla y no cabe en una hoja— y cuántos sub-niveles tendrá **cada
rama, de forma independiente**. Reducir un selector borra trabajo, así que antes se
confirma nombrando exactamente los enunciados que se perderían; los vacíos no se
mencionan y cancelar devuelve el selector a su valor.

**La simetría se garantiza por construcción, no por validación.** Es la regla que
sostiene las dos fases siguientes: hay tantos efectos como causas, y el Efecto N
tiene tantos sub-efectos como sub-causas tenga la Causa N. Toda operación de
estructura actúa sobre ambos lados a la vez, así que ningún renglón de la matriz de
estrategias puede quedar huérfano. Un resumen lo hace explícito: *«5 sub-niveles en
total · la matriz de estrategias tendrá 5 renglones»*. `normalizarSimetria()` la
restituye de forma defensiva al cargar, por si el dato viniera de un esquema previo.

Como en el dibujo la Causa N y el Efecto N quedan lejos —una abajo, otro arriba—,
**al pararse en cualquier nodo se resalta su rama completa**, arriba y abajo, junto
con su selector de sub-niveles. La correspondencia se vuelve visible justo cuando se
la está explicando.

**Señales del diagnóstico.** Un panel plegable convierte lo capturado en la fase 3 en
enunciados listos para insertarse: se hace clic en un recuadro del árbol y luego en
una señal. Así el árbol se construye sobre evidencia y no sobre impresiones. Sólo se
marcan en guinda los indicadores que ya tienen un umbral establecido en la
herramienta —aprobación (70), percepción (según su polaridad) y crecimiento
negativo—; abandono y portabilidad se ofrecen como cifra de contexto, porque no hay
un umbral oficial acordado y no corresponde inventarlo. **Una señal sólo aparece si
su cifra fue capturada de verdad:** un campo en blanco vale 0 en los cálculos, y ese
0 se leería aquí como un resultado catastrófico —«Seguridad interior: 0.0%»— cuando
en realidad nadie respondió esa pregunta.

**Teclado.** `Enter` agrega un sub-nivel a la rama donde está el cursor y salta a él;
`Mayús+Enter` deja un salto de línea. En una sesión en vivo evita ir cazando botones.

**Disposición y pantallas angostas.** Guinda para lo que el problema provoca, dorado
para lo que lo origina, verde institucional para el problema central. Las ramas van
siempre en una sola fila —si se envolvieran dejaría de leerse como árbol—: cuando no
caben, el diagrama se desplaza en horizontal dentro de su caja, como las tablas
anchas. Por debajo de 700 px escribir dentro de un lienzo que se desplaza no es
utilizable, así que las ramas se apilan en una sola columna: se pierde la figura, no
el contenido ni la estructura, porque cada recuadro conserva su etiqueta (Causa 1,
Sub-causa 1.1).

**Este módulo usa más ancho que los demás.** `.modulo` está topado en 1040 px para
cuidar la longitud de línea en los módulos de captura, pero un diagrama no se lee por
líneas de texto: el árbol usa `.modulo--amplio`, **sin tope**, para aprovechar toda la
superficie disponible —que crece al replegar el menú—. El largo de línea de la prosa
ya está acotado donde importa (`.seccion__ayuda`, 70ch). Con ese ancho los **sub-niveles
van lado a lado**, no apilados, y se leen mejor; el ancho mínimo de cada columna
depende de cuántos sub-niveles tenga (`--subs`, que fija el módulo al dibujar). Con 3
o 4 ramas el árbol cabe completo; con 5 usa su desplazamiento horizontal.

**Los campos se remiden cuando cambia el ancho.** Cada campo crece con su contenido,
pero su alto se calcula con el ancho que tiene en ese instante. Si el ancho cambia
después —al redimensionar la ventana o al variar el número de columnas— el alto se
queda corto y, como el desbordamiento va oculto, el texto se vería **recortado sin
aviso**. Un `ResizeObserver` sobre el contenedor los recalcula ante cualquier cambio
de ancho (ignorando los de alto, que los provoca el propio ajuste).

**No se indexa por periodo lectivo.** A diferencia de la matrícula o los
indicadores, el árbol es un ejercicio de diagnóstico que el plantel trabaja y
refina a lo largo del tiempo, no una cifra que se reporte cada semestre; vive en
`datos.arbolProblemas`, junto al resto de la información sin historial.

```js
arbolProblemas: {
  central: '',
  causas:  [ { texto: '', subs: [''] } ],   // misma longitud que efectos,
  efectos: [ { texto: '', subs: [''] } ]    // y subs pareados uno a uno
}
```

## Árbol de objetivos (fase 5)

El espejo en positivo del árbol de problemas: problema central → objetivo central,
causas → medios, efectos → fines, con los sub-niveles correspondientes. Hereda de la
fase 4 todo lo que ya se decidió allá —se escribe directamente sobre el dibujo,
campos que crecen, resaltado de rama, ancho amplio, sub-niveles lado a lado— y suma
lo propio de esta fase.

**La estructura no se elige aquí.** Viene del árbol de problemas y es fija: por eso
este módulo no tiene selectores. Ésa es justamente la garantía de que la matriz de
estrategias no tendrá renglones huérfanos.

**La generación es explícita.** Nunca ocurre sola —sobrescribiría redacciones ya
trabajadas—: se pide con un botón y, si ya hay enunciados reescritos, se advierte
cuántos se van a perder antes de sustituirlos.

**Los enunciados se copian tal cual y se reescriben aquí.** Traducir "en positivo"
automáticamente no es fiable en español, y además reescribir es justo el trabajo que
enseña el método. Cada recuadro que aún dice lo mismo que su origen lleva una marca
**«pendiente»** junto a su etiqueta, y arriba se lleva la cuenta: *«4 de 17
enunciados reescritos en positivo»*. Es una marca compacta y no un párrafo porque,
recién generado, **todos** están pendientes: diecisiete avisos idénticos harían
ilegible el árbol justo cuando hay que leerlo entero.

**Dos ayudas didácticas más.** Un enunciado ya reescrito pero que sigue conteniendo
palabras en negativo recibe el consejo *«Parece seguir en negativo. Describe la
situación lograda»* —advertencia, nunca bloqueo, como en la fase 4—. Y el
interruptor **«Mostrar el enunciado de origen»** despliega bajo cada recuadro el
texto del árbol de problemas del que proviene; se omite en los pendientes, donde
repetiría el mismo texto.

**Si el árbol de problemas cambia después.** El módulo compara la forma de ambos
árboles (cuántas ramas y cuántos sub-niveles cada una) y, si difieren, avisa en
dorado indicando el desfase exacto e invitando a regenerar.

**Colores.** La mitad de abajo conserva el dorado —son las raíces en los dos
árboles: causas allá, medios aquí— y la de arriba pasa de guinda a verde: deja de
ser lo que el problema provoca y se vuelve lo que el objetivo logra.

### Mecánica compartida entre los dos árboles

`js/arbol-comun.js` (`window.TemisArbol`) concentra lo que ambos módulos necesitan
igual: el ajuste de alto de los campos y su remedido ante cambios de ancho, el foco
delegado, el resaltado de rama y el armado de cada recuadro. Se comparte porque son
las piezas con sutilezas que no conviene tener duplicadas —ahí aparecieron los dos
defectos de la fase 4—. Lo que cambia entre los árboles es el significado (qué se
pregunta, qué se advierte, de dónde sale la estructura), y eso vive en cada módulo.

Como los dos se dibujan dentro del mismo contenedor, las escuchas se instalan una
sola vez y despachan al módulo activo: `delegarFoco(host, manejador)` reemplaza el
manejador en cada render en lugar de añadir otra escucha.

## Delimitación de estrategias de mejora (fase 6)

Un renglón por cada par sub-medio ↔ sub-fin del árbol de objetivos. La simetría
garantizada desde el árbol de problemas es lo que impide que un renglón quede
huérfano.

**Lo heredado no se repite.** El objetivo central es uno solo: vive en el encabezado
del módulo, no en una columna que lo repita en cada renglón. El medio y el fin de
cada rama encabezan su grupo de renglones, con una **flecha entre ambos** que hace
visible el tránsito del medio al fin. Así la tabla baja de diez columnas a siete y lo
que queda es información, no repetición.

**El ancho sobrante va a los campos que se escriben.** Las columnas de captura
—línea de acción, indicador, evidencia y responsable— reparten el espacio disponible;
las heredadas quedan acotadas, porque son referencia y no captura. Los `min-width`
son sólo un piso para que la tabla no se estruje en pantallas chicas: con el menú
replegado en un monitor de 1500 px la matriz cabe completa, y en uno de 2000 px las
columnas de texto casi duplican su ancho.

**El encabezado de columnas se repite bajo cada rama.** Primero la franja dorada que
nombra la rama (medio → fin) y enseguida la verde con lo que se le pide. Se lee mejor
que un encabezado único allá arriba, lejos de los renglones que gobierna; el costo es
algo de repetición y de alto, que vale la pena.

**Línea base.** Una meta sin línea base no se puede anclar: «llegar a 80%» no dice
nada si no se sabe que hoy se está en 58.6%. El **indicador de seguimiento** se elige
de un catálogo que arma la fase 3 con sus propios cálculos —desempeño del periodo,
aprobación por asignatura, percepción estudiantil y aprovechamiento de recursos— más
la opción «Otro» para lo que no esté. Al elegir uno del catálogo:

- La **línea base** se llena con su valor actual y **queda congelada**, junto con el
  periodo del que salió (se muestra: *«Diagnóstico 2026-2027 (1)»*). Es el punto de
  partida del plan, no una cifra que deba moverse cuando cambie el periodo de
  trabajo.
- La **unidad** se toma del indicador; sólo se pide a mano en los indicadores libres.
- **Cambiar de indicador recalcula la base.** La línea base pertenece al indicador:
  conservar la del anterior dejaría la meta anclada a algo que ya no se está midiendo.
  Si el indicador nuevo no tiene valor capturado, la base se limpia para escribirla a
  mano en vez de heredar una cifra ajena.
- Escribir la base a mano borra la nota «tomada del diagnóstico»: deja de serlo.

La **línea base y la meta viven bajo el selector del indicador al que se refieren**,
en una sola línea («de X a Y» es lo que hay que leer de un golpe). Eso libera una
columna, que se le dio a la línea de acción para que quepa una frase sin partirse.

Como en las señales del diagnóstico, un indicador **sin capturar no vale cero**: el
catálogo lo ofrece igual, pero deja la base en blanco para escribirla a mano.

**Responsable y periodo de ejecución.** Son lo que convierte una matriz en un plan.
Se capturan **fecha de inicio** y **fecha de verificación** —días concretos, no ciclos
escolares: obligan a comprometerse con algo verificable—. Van apiladas en una sola
columna y no lado a lado como la línea base y la meta, porque un campo de fecha es
mucho más ancho que un número y en horizontal forzaría a la tabla a desplazarse.

**Una rama sin sub-niveles sí aporta un renglón**, al nivel de su medio. De otro modo
esa rama nunca llegaría al plan, o habría que inventarle sub-niveles sólo para llenar
la tabla.

**Se sincroniza sin perder trabajo.** Los renglones se identifican por su clave de
rama (`2.1`), no por posición, así que al cambiar el árbol de objetivos lo heredado
se actualiza **solo y en silencio** y lo capturado sobrevive. Ésta es la diferencia
deliberada con la fase 5: allá regenerar sustituye textos que son trabajo en curso;
aquí las columnas de captura son trabajo propio que no se puede reconstruir. Sólo se
advierte cuando un renglón deja de corresponder a alguna rama —su contenido se
conserva, simplemente no aparece—.

### Cronograma

Debajo de la matriz, las mismas líneas de acción ordenadas en el tiempo: un diagrama
de barras sobre retícula mensual, agrupado por rama igual que la matriz. No añade
captura —deriva de las fechas— y se redibuja solo al editarlas.

- **La barra es el periodo de ejecución y el rombo marca la verificación.** Verificar
  no es concluir: la convención de hito distingue *hacer* de *comprobar*, y es un
  punto que conviene enfatizar al capacitar.
- **Línea de «hoy»** en guinda, lo que vuelve el cronograma un instrumento de
  seguimiento y no sólo un dibujo.
- **Estado derivado** de las fechas: por iniciar · en curso · pendiente de verificar.
  La herramienta **no sabe si la acción se cumplió**, sólo que su fecha pasó — por eso
  el último estado nunca dice «incumplida». En manos de un supervisor esa diferencia
  pesa.
- **Responsable junto a cada barra**, porque la pregunta operativa en una reunión es
  quién hace qué y cuándo.
- Las acciones **sin fechas también aparecen**, marcadas «sin programar»: esconderlas
  daría una falsa sensación de plan completo.
- Si la verificación es anterior al inicio, ambos campos se marcan en guinda con su
  aviso, y el cronograma muestra el estado «fechas invertidas» en lugar de una barra
  al revés.

**Las fechas se construyen siempre por partes.** `new Date('2027-06-30')` se
interpreta como UTC y, según la zona horaria, se muestra como el 29: en un cronograma
eso corre las barras un día entero. Es el tipo de error que pasa inadvertido hasta que
alguien nota que una fecha «se movió».

El eje va del primer día del mes más temprano al último del más tardío, para que las
barras encajen con la retícula. Como los planes se autorizan por semestre o por año,
el eje mensual siempre cabe (12–13 columnas); si el plan excede el año, la **revisión
de coherencia lo señala** con las fechas exactas en vez de deformar el diagrama.

Por debajo de 700 px el diagrama no es utilizable: cae a una lista de acción ·
responsable · estado. Se pierde la figura, no la información.

### Seguimiento y verificación (paso VI)

El ejercicio de verificar, en su propio paso: la matriz es el plan, esto ocurre meses
después, y mezclarlos obligaría a imprimir columnas vacías mientras se planea.

**Cumplir no es lograr**, y por eso se capturan las dos cosas:

- **Cumplimiento** — ¿se ejecutó la línea de acción? (realizada · parcialmente
  realizada · no realizada)
- **Valor alcanzado** — ¿el indicador se movió hacia la meta?

Su cruce es lo que enseña: *«se hizo completa y el indicador no se movió»* dice que la
acción no era la correcta; *«se hizo a medias y aun así mejoró»* dice otra cosa.
Fundirlas en un solo campo perdería justo eso.

**La dirección de la meta se deduce de la propia base y meta**, no de la polaridad del
indicador: si la meta es menor que la base se buscaba bajar (abandono, desagrado), y
bajar el abandono de 12% a 7.2% con meta de 8% cuenta como alcanzada. Sin línea base
no hay dirección conocida y no se emite juicio.

El **valor alcanzado** se captura siempre a mano: es un dato que alguien verifica, no
algo que la herramienta pueda sugerir. Su campo va centrado en la columna, con la
unidad fuera del centrado para que las cajas se alineen entre renglones aunque las
unidades difieran («%» contra «alumnos»).

**La observación es obligatoria cuando el cumplimiento no fue total.** Es la única
fricción deliberada de toda la herramienta: un «no realizada» sin razón no le sirve al
ciclo siguiente. Se marca en guinda y la revisión de coherencia la cuenta.

Un filtro **«sólo lo que ya venció»** evita recorrer el plan entero cuando sólo se va
a verificar lo que toca.

**El cronograma se vuelve un tablero.** Mientras nadie verifique, el color de la barra
sale del calendario. En cuanto se verifica, el color pasa a decir el resultado y el
hito lleva su símbolo: **✓** realizada, **½** parcial, **✕** no realizada. La barra
dice cuándo; el hito, qué pasó.

Los tres estados de verificación usan **colores deliberadamente más vivos** —verde
brillante, ámbar y rojo de alarma— que los tres del calendario, que son apagados
(verde institucional, dorado y gris). Es señalética de estatus, no identidad
institucional: se busca que el cambio salte a la vista. Es la única parte de la
herramienta que sale de la paleta SEP, y lo hace a propósito.

### Informe consolidado (paso VII)

Tiene su propia entrada en el menú: «Estrategias de mejora» quedó sólo con el nombre
del proyecto y la matriz.

**Revisión de coherencia** antes de entregar: qué enunciados del árbol de objetivos
siguen sin reescribir; qué renglones no tienen línea de acción, meta, responsable o
periodo completo; cuántos tienen las fechas invertidas; cuántas acciones ya pasaron su
verificación sin verificarse; y si el plan abarca más de un año. Se actualiza mientras se captura, que es cuando sirve. No bloquea la
impresión: un informe de avance parcial también es legítimo.

**Secciones configurables** con casillas —a veces se entrega el expediente completo y
a veces sólo el plan—. Por omisión, la cadena metodológica.

**La exportación es imprimir a PDF desde el navegador.** El esbozo original preveía
`html2canvas` + `jsPDF`; se descartó porque este sitio es estático y sin compilación
—cargarlas por CDN lo haría depender de la red— y porque rasterizar la página produce
un PDF de imágenes: pesado y sin texto seleccionable ni buscable. Con CSS de
impresión el PDF sale vectorial.

El informe **no es la pantalla recortada**: se arma aparte a partir de los datos. Por
eso los árboles se dibujan ahí en versión estática — en la aplicación cada nodo es un
campo de captura, y un `textarea` impreso sale como una caja recortada. El logo usa la
variante a color sobre transparente, no la monocromática en blanco que la aplicación
usa sobre verde.

**Todo el documento va en horizontal** (`@page{size:A4 landscape}`). Antes se mezclaban
orientaciones —vertical para el texto, horizontal para los diagramas—; se unificó
porque los navegadores manejan de forma dispareja los cambios de orientación dentro de
un mismo PDF, y porque los árboles, la matriz y el cronograma son lo que domina el
documento.

**Maquetación del documento:**

- **Portada propia**, con el peso repartido en tres bloques —marca, título, identidad—.
  Su altura va en milímetros y no en `vh`, que al imprimir se resuelve de forma
  dispareja. No lleva `break-after`: la primera sección ya trae `break-before:page`, y
  dos saltos forzados seguidos pueden dejar una hoja en blanco.
- **Cada sección empieza en página nueva** y su título no se separa de su contenido
  (`break-after:avoid`), que era el defecto más visible del primer informe.
- **El encabezado de las tablas se repite** en cada página que ocupen
  (`display:table-header-group`): antes, la continuación quedaba sin nombres de columna.
- **Pie corrido** con plantel, CCT, proyecto y **fecha de emisión**, repetido en todas
  las páginas mediante un elemento fijo. La fecha queda presente sin robar protagonismo.
- **Firmas de cierre** del director —con nombre, cargo y plantel— y del supervisor, en
  un bloque que nunca se parte entre páginas.
- Las fechas de periodo usan formato breve con flecha (`3 ago 2026 → 18 dic 2026`): dos
  fechas largas apiladas no dejaban ver cuál era el inicio y cuál la verificación.

### Respaldo de la información

Con Google conectado el respaldo ya no es la única red de seguridad, pero sigue siendo
útil: es lo que permite llevarse una copia fuera del sistema o rescatar el trabajo de un
plantel que capturó sin señal. **Descargar respaldo** guarda un `.json` con todo lo
capturado; **restaurar** lo repone. Restaurar advierte siempre antes de reemplazar, y
si el archivo pertenece a otro plantel lo dice con ambos nombres — mezclar información
de dos escuelas es justo lo que hay que evitar. `Temistocles.reemplazarDatos()` pasa el
respaldo por `fusionar()` contra el estado inicial, de modo que un archivo exportado
con una versión anterior recupere las llaves que aún no existían; la identidad del
plantel se toma siempre de la sesión, no del archivo.

## Respaldo en Google Sheets (fase 7)

La puesta en marcha está en **«Conexión Google/PASOS - Conectar Temístocles con Google
Sheets.md»**, escrita para seguirse sin conocimiento previo. Lo que sigue es el diseño.

### Modo local y modo conectado

`assets/config.js` tiene una sola línea significativa: la dirección de la Aplicación web
de Apps Script. **Vacía, Temístocles funciona igual que en las fases 1–6**: credenciales
de demostración y almacenamiento sólo en el navegador. Llena, pide contraseñas reales,
esconde la lista de credenciales de prueba y respalda en Google. Esa doble vida no es un
accidente: permite enseñar y probar la herramienta sin servidor, y publicar el sitio
antes de tener la hoja lista.

### El navegador captura, Google respalda

Se escribe **siempre primero en el navegador** —capturar nunca depende de la red— y
después se envía, con 3 s de espera para agrupar la escritura seguida. Si el envío falla,
el trabajo queda marcado como pendiente y se reintenta al volver la conexión (evento
`online`), al siguiente cambio o al volver a entrar.

Esa espera de 3 s está calibrada contra la realidad medida: un envío a Apps Script tarda
**4–5 segundos**, más que el intervalo con que alguien teclea. Los cambios que llegan
mientras un envío está en vuelo no se pierden ni esperan al cambio siguiente: quedan
marcados y se mandan en un segundo envío en cuanto el primero confirma. Sin eso, el
indicador se quedaba clavado en «Cambios sin enviar» durante la captura normal.

De esa marca se sigue la regla que evita la pérdida de trabajo más probable: **mientras
haya algo pendiente no se trae la copia de Google**, porque sobrescribiría captura más
reciente que aún no se ha podido enviar. Un director que capturó sin señal y cerró el
navegador recupera su trabajo y lo envía; no lo pierde bajo una copia vieja del servidor.

La barra lateral dice en qué estado está el respaldo —`Guardado en Google`, `Cambios sin
enviar`, `Sin conexión — guardado en este equipo`, `La sesión caducó`—. No duplica el
indicador de «Cambios guardados» de cada módulo: aquél habla del navegador, éste del
servidor.

### Cómo se guarda en la hoja

Modelo **híbrido**. La pestaña `datos` es la fuente de verdad y guarda el estado
completo como JSON; las pestañas `panel`, `estrategias` y `arbol` son tablas planas de
**sólo lectura** que el backend regenera en cada guardado, para poder filtrar y comparar
los 21 planteles desde la propia hoja. Ninguna lectura depende de esas tablas: si su
generación falla, el respaldo ya quedó escrito y no se pierde nada.

El JSON va **partido en trozos de 40 000 caracteres**, uno por fila. Una celda de Sheets
admite 50 000 y el estado de un plantel puede pasarlos: sin partirlo, Sheets recorta sin
avisar y la pérdida aparecería meses después.

### Autenticación

Contraseña con `salt` + SHA-256 en la hoja; el token de sesión es un HMAC de
`usuario|hash` firmado con una frase secreta que vive únicamente dentro del Apps Script.
Derivarlo del hash tiene una consecuencia útil: cambiar una contraseña invalida sus
sesiones abiertas sin llevar registro de sesiones. El token no caduca por sí solo, y el
transporte usa `fetch` **sin cabecera `Content-Type`** —así la petición es «simple» y no
dispara la consulta previa de CORS, que Apps Script no sabe responder— con
`redirect:'follow'`, porque la respuesta llega tras un desvío.

### Catálogo

21 planteles con nombre, CCT y subsistema, y dos cuentas de supervisión: once planteles
de Eliseo Anaya Dorantes y diez de Alberto Morales Hernández. Cada plantel declara a qué
supervisión pertenece; la vista comparativa por supervisión sigue fuera de alcance de la
v1.

El `usuario` de cada cuenta es la llave contra la hoja, pero **no** entra en el cálculo de
la contraseña —el hash es `sha256(salt|contraseña)`—, así que renombrar una cuenta es
cambiar una celda y nada más: la contraseña se conserva.

Las contraseñas en claro **no están en el repositorio** —el sitio es público—: viven en
`CREDENCIALES - NO SUBIR.md`, listado en `.gitignore`.

## Fuera de alcance en la versión 1

- Panel consolidado del supervisor con vista comparativa de los once planteles.
- Integración con el catálogo de planteles del Sistema de Supervisión SEMS para
  evitar la doble captura de los datos de identidad.
