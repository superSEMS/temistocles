# Conectar Temístocles con Google Sheets

Guía completa, de cero. No hace falta recordar nada del proceso anterior.

Son **seis pasos** y toma unos 20 minutos. Al terminar, los 21 planteles podrán entrar
desde cualquier computadora con su propia contraseña y su trabajo quedará guardado en
una hoja de cálculo tuya.

Hasta que hagas esto, Temístocles sigue funcionando en **modo local**: entra con las
credenciales de demostración y guarda sólo en el navegador de cada quien. Nada se rompe
mientras tanto.

---

## Antes de empezar

Ten a la mano estos dos archivos, que están en la carpeta del proyecto y **no** se suben
a GitHub:

- `CREDENCIALES - NO SUBIR.md` — las contraseñas de los 21 planteles y las dos cuentas de
  supervisión. Es lo que vas a repartir.
- `CUENTAS - pegar en Apps Script.txt` — la misma lista, en el formato que entiende el
  paso 3.

Usa la cuenta de Google desde la que quieras administrar esto. **La hoja vivirá en tu
Drive y tú serás su dueño**: quien tenga acceso a esa hoja ve la información de los 21
planteles.

---

## Paso 1 · Crear la hoja de cálculo

1. Entra a [sheets.new](https://sheets.new) (crea una hoja nueva en blanco).
2. Ponle nombre arriba a la izquierda: **Temístocles — Estrategias de mejora continua**.

No crees pestañas ni encabezados. El programa del paso siguiente los crea solo.

---

## Paso 2 · Pegar el programa

1. En esa misma hoja: menú **Extensiones → Apps Script**. Se abre una pestaña nueva.
2. Verás un recuadro con un texto que dice `function myFunction() {}`. **Bórralo todo**
   (clic dentro, `Ctrl+A` / `Cmd+A`, `Suprimir`).
3. Abre el archivo `Codigo Apps Script.gs` de esta carpeta, cópialo **completo** y pégalo
   ahí.
4. Busca cerca del principio esta línea:

   ```
   var SECRET = 'PON-AQUI-TU-FRASE-SECRETA';
   ```

   Cambia ese texto por una frase tuya, larga y sin sentido para nadie más. Por ejemplo:
   `var SECRET = 'tres-camiones-verdes-en-Ecatepec-2026';`

   > Esta frase nunca sale de aquí: no viaja al sitio ni la ve ningún plantel. Es lo que
   > sella las sesiones. Si algún día la cambias, todos tendrán que volver a entrar —nada
   > más que eso, no se pierde información.

5. Guarda con el icono del disquete (o `Ctrl+S` / `Cmd+S`).

---

## Paso 3 · Dar de alta las 23 cuentas

1. Sigues en el editor de Apps Script. Busca, casi al final del código, esta línea:

   ```
   var CUENTAS = [
   ```

2. Abre `CUENTAS - pegar en Apps Script.txt`, cópialo completo, y **reemplaza** con él el
   bloque `var CUENTAS = [ ... ];` que ya está ahí (desde `var CUENTAS = [` hasta el
   `];` que le corresponde).
3. Guarda.
4. Arriba hay una lista desplegable de funciones. Elige **`darDeAltaCuentas`** y pulsa
   **▶ Ejecutar**.
5. La primera vez Google pedirá permiso: **Revisar permisos → elige tu cuenta →**
   aparecerá una pantalla naranja que dice que la app no está verificada. Es normal: la
   app la acabas de escribir tú. Pulsa **Configuración avanzada → Ir a (nombre del
   proyecto)** y luego **Permitir**.
6. Vuelve a **▶ Ejecutar** si no corrió sola. El resultado —*Cuentas nuevas: 23*—
   aparece **abajo, en «Registro de ejecución»**. No se abre ninguna ventana.

   > Ejecutarla otra vez por error no hace daño: respeta lo que ya existe y nunca cambia
   > una contraseña.

   Si el editor se queda con el círculo girando mucho rato, mira la pestaña de la **hoja
   de cálculo**: puede haber ahí un recuadro esperando un *Aceptar*. Las cuentas se dan
   de alta antes de cualquier aviso, así que ya estarán creadas; compruébalo en la
   pestaña `usuarios`.

7. **Ahora borra el contenido de `CUENTAS`**, de modo que quede así, y guarda:

   ```
   var CUENTAS = [
   ];
   ```

   Las contraseñas ya quedaron cifradas en la hoja; en el código ya no hacen falta.

Regresa a la pestaña de la hoja de cálculo y recárgala: verás las pestañas `usuarios`,
`datos`, `panel`, `estrategias` y `arbol`, y en `usuarios` las 23 cuentas. En la columna
de la contraseña no verás la contraseña, sino un revoltijo de letras: así debe ser.

---

## Paso 4 · Publicar

1. De vuelta en el editor de Apps Script, arriba a la derecha: **Implementar → Nueva
   implementación**.
2. Junto a "Seleccionar tipo" hay un engrane ⚙. Púlsalo y elige **Aplicación web**.
3. Llena así:
   - **Descripción:** `Temístocles v1`
   - **Ejecutar como:** *Yo (tu correo)*
   - **Quién tiene acceso:** **Cualquier usuario** ← importante; sin esto los planteles
     no pueden entrar.
4. **Implementar**. Si vuelve a pedir permisos, acéptalos igual que en el paso 3.
5. Te dará una **URL de la aplicación web** que termina en `/exec`. **Cópiala.** Es lo
   único que necesito de vuelta.

> "Cualquier usuario" no significa que cualquiera vea la información: significa que el
> sitio puede tocar la puerta sin pedirle cuenta de Google a nadie. Lo que protege los
> datos son la contraseña de cada plantel y tu frase secreta.

---

## Paso 5 · Pegar la dirección en Temístocles

Abre el archivo `assets/config.js` del proyecto. Verás:

```js
window.TEMIS_CONFIG = {
  api: ''
};
```

Pega la URL entre las comillas:

```js
window.TEMIS_CONFIG = {
  api: 'https://script.google.com/macros/s/AKfy...tuURL.../exec'
};
```

Guarda. **Esa es la única línea del proyecto que hay que tocar.** Si algún día vuelves a
publicar el Apps Script y la URL cambia, se cambia aquí y ya.

> Si prefieres, mándame la URL y lo hago yo.

En cuanto esa línea deje de estar vacía, Temístocles cambia solo de comportamiento: pide
las contraseñas reales, esconde la lista de credenciales de demostración y muestra en la
barra lateral el estado del respaldo.

---

## Paso 6 · Probar antes de repartir

1. Abre Temístocles y entra con una cuenta de plantel y su contraseña real.
2. Captura cualquier cosa —el municipio, por ejemplo— y espera dos segundos. En la barra
   lateral debe aparecer **✓ Guardado en Google**.
3. Ve a la hoja de cálculo: la pestaña `datos` debe tener una fila con ese plantel, y la
   pestaña `panel` una fila con su nombre.
4. Cierra sesión, vuelve a entrar y comprueba que lo capturado sigue ahí.

Si eso funciona, ya puedes repartir las credenciales.

---

## Qué verás en la hoja

| Pestaña | Para qué |
|---|---|
| `usuarios` | Las 23 cuentas. Contraseñas cifradas: ni tú puedes leerlas. |
| `datos` | **El respaldo real.** Ilegible a propósito. No la toques. |
| `panel` | Un renglón por plantel: proyecto, problema central, líneas de acción, avance. |
| `estrategias` | Un renglón por línea de acción de todos los planteles. |
| `arbol` | Los árboles de problemas y objetivos de todos los planteles. |

Las tres últimas son **de sólo lectura**: se regeneran solas cada vez que un plantel
guarda, así que lo que escribas ahí a mano se pierde. Están para que puedas filtrar,
ordenar y hacer tablas dinámicas con la información de los 21 planteles.

---

## Administración diaria

En la hoja de cálculo aparece un menú **Temístocles** (si no lo ves, recarga la página):

- **Cambiar la contraseña de una cuenta** — para cuando un director la pierda.
- **Activar o desactivar una cuenta** — una cuenta desactivada no puede entrar, pero su
  información se conserva intacta.

---

## Si algo sale mal

| Lo que ves | Qué pasa |
|---|---|
| «Usuario o contraseña incorrectos» con la contraseña correcta | El paso 3 no llegó a correr. Revisa que la pestaña `usuarios` tenga las 23 filas. |
| «Sin conexión con Google» siempre | La URL del paso 5 está mal copiada, o la implementación no quedó como **Cualquier usuario**. |
| «Sin conexión» sólo a veces | Es la red del plantel. No se pierde nada: se guarda en el equipo y se envía solo al volver la señal. |
| «La sesión caducó» | Cambió la frase secreta o la contraseña de esa cuenta. Basta volver a entrar. |
| El editor se queda «cargando» sin terminar | Hay un diálogo esperando en la pestaña de la hoja. Ve ahí y pulsa *Aceptar*, o pulsa **Detener**: lo que la función tenía que escribir ya está escrito. |
| Cambiaste el código y no pasa nada | Cada cambio necesita **Implementar → Administrar implementaciones → ✏️ → Versión: Nueva versión → Implementar**. Así la URL no cambia. |

---

## Lo que este diseño *no* hace

Conviene tenerlo presente para no llevarse una sorpresa:

- **Si dos personas del mismo plantel capturan a la vez, gana la última en guardar.** Fue
  una decisión tomada a propósito: es poco probable y resolverlo bien complicaba mucho la
  herramienta.
- **La sesión no caduca sola.** Dura hasta que se cambie la contraseña de esa cuenta.
- **Quien tenga acceso a la hoja ve todo.** No la compartas con nadie a quien no le
  corresponda ver la información de los 21 planteles.
