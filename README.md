# Temístocles

**Artefacto de Estrategias de Mejora Continua — Supervisión SEMS, Estado de México.**

Sitio para que los planteles supervisados diagnostiquen su situación institucional y
construyan, paso a paso, una estrategia de mejora continua siguiendo la Metodología
de Marco Lógico: **árbol de problemas → árbol de objetivos → tabla de estrategias**.

---

## Estado actual: Fase 1 concluida

| Fase | Alcance | Estado |
|---|---|---|
| 1 | Estructura de navegación completa + login en modo demostración | ✅ Concluida |
| 2 | Módulo «Datos generales del plantel» | ✅ Concluida |
| 3 | Módulo «Indicadores de desempeño» + gráficas | ✅ Concluida |
| 4 | Módulo «Árbol de problemas» | Pendiente |
| 5 | Módulo «Árbol de objetivos» | Pendiente |
| 6 | «Delimitación de estrategias de mejora» + impresión/exportación | Pendiente |
| 7 | Backend real: Google Sheets + Apps Script | Pendiente |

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
js/arbol-problemas.js      Módulo — fase 4
js/arbol-objetivos.js      Módulo — fase 5
js/tabla-estrategias.js    Módulo — fase 6
js/impresion.js            Informe consolidado — fase 6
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
- **Persistencia por etapas:** en las fases 1–6 los datos viven en `localStorage`
  bajo la llave `temistocles:v2:<usuario>`, de modo que cada plantel trabaja aislado
  de los demás. En la fase 7, `js/estado.js` enrutará hacia Google Sheets + Apps
  Script sin que los módulos de interfaz cambien.

### Historial por periodo lectivo

Cada ciclo escolar se compone de **dos periodos lectivos**: `2025-2026 (1)` para
los semestres nones —1.º, 3.º y 5.º— y `2025-2026 (2)` para los pares —2.º, 4.º y
6.º—. El periodo lectivo, no el ciclo, es la unidad de captura de toda la
herramienta: es lo que permite comparar un semestre contra el inmediato superior.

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

Esto aplica a **matrícula, personal, infraestructura e indicadores**. La
identificación del plantel, sus responsables y sus carreras técnicas no llevan
historial: son oferta educativa estable.

### Cómo se calcula cada indicador

El plantel captura **cifras absolutas**; el sistema deriva los porcentajes.

| Indicador | Cálculo | Captura que lo alimenta |
|---|---|---|
| Aprobación | acreditaron el 100% de sus asignaturas ÷ matrícula | «Acreditaron todo», por turno y semestre |
| Aprobación por asignatura | aprobados ÷ inscritos | Por asignatura y semestre |
| Promoción | promovidos ÷ matrícula | «Promovidos», por turno y semestre |
| Abandono escolar | abandonos ÷ matrícula | «Abandonos». Abandono **al sistema educativo** |
| Abandono por portabilidad | portabilidades ÷ matrícula | «Portabilidades». Abandono **de la escuela**, no del sistema educativo |
| Eficiencia terminal | egresados ÷ nuevo ingreso de la generación | Por generación, o valor proyectado temporal (solo planteles de nueva creación) |
| Crecimiento de matrícula | (matrícula actual − comparable) ÷ comparable | **Ninguna**: se deriva de la matrícula ya capturada |

**Abandono escolar vs. abandono por portabilidad.** Un alumno que sale del plantel
con trámite oficial de portabilidad o equivalencia no abandonó sus estudios —sigue
inscrito en otro plantel—, así que no cuenta como abandono escolar. Pero sí dejó
*esta* escuela, y ese dato le importa al plantel: el indicador de portabilidad
contextualiza cuánta de su atrición se explica por cambio de plantel y no por
abandono real del sistema educativo.

Las asignaturas son el componente de formación fundamental del Marco Curricular
Común, más las **carreras técnicas** que cada plantel registre en datos generales.
La DGB no imparte carreras técnicas, así que en sus planteles esa sección no
aparece. Conforme a la malla curricular vigente, las carreras técnicas inician en
**2.º semestre**: en 1.º no se evalúan.

Los cuatro planteles de nueva creación —CBTis 289, CEB Ecatepec, CEB Tecámac y
CEB Nicolás Romero— aún no tienen una generación que haya recorrido los seis
semestres. Su eficiencia terminal se registra como **valor proyectado temporal**,
señalado en dorado, y se sustituirá por el cálculo real cuando su primera
generación concluya. Esta mención es exclusiva de esos cuatro planteles: cualquier
otro sin generación capturada simplemente muestra «—», sin invitación a proyectar.

### Evolución histórica

Las gráficas son interactivas: el usuario elige qué graficar de una lista
—aprobación, promoción, abandono escolar, abandono por portabilidad y
**matrícula**— y alterna entre promedio institucional o desglose por turno. La
matrícula usa su propia escala (es un conteo, no un porcentaje), lo que permite
ver su fluctuación por turno a lo largo de los ciclos escolares junto con los
demás indicadores.

## Fuera de alcance en la versión 1

- Panel consolidado del supervisor con vista comparativa de los once planteles.
- Integración con el catálogo de planteles del Sistema de Supervisión SEMS para
  evitar la doble captura de los datos de identidad.
