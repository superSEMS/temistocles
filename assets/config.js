/* ==========================================================================
   TEMÍSTOCLES · config.js
   Única línea que hay que tocar al publicar la herramienta.

   `api` es la dirección de la Aplicación web de Google Apps Script que
   guarda la información (ver «Conexión Google/PASOS - Conectar Temístocles
   con Google Sheets.md»).

   Si se deja vacía, Temístocles funciona en MODO LOCAL: entra con las
   credenciales de demostración y guarda sólo en este navegador, igual que
   en las fases 1–6. Es lo que permite seguir probando sin servidor.

   La dirección es pública —viaja en el sitio— y eso es correcto: lo que
   protege la información es la contraseña de cada plantel y la frase
   secreta que vive únicamente dentro del Apps Script, nunca aquí.
   ========================================================================== */

window.TEMIS_CONFIG = {
  api: 'https://script.google.com/macros/s/AKfycbw620JYP-77361VlMBOOhhBPuYcW6q72Ar_sTv183UpTVkf3TF7pKbJu_X-hspsXCcRbA/exec'
};
