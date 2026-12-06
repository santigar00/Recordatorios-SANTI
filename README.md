# Recuérdame

App de recordatorios totalmente personalizable (PWA) para instalar en iPhone.

## Publicar en GitHub Pages
1. Crea un repositorio en GitHub y sube **todo el contenido** de esta carpeta (no la carpeta en sí).
2. En *Settings → Pages*, elige la rama `main` y la carpeta `/ (root)`.
3. Espera un minuto y abre `https://TU-USUARIO.github.io/TU-REPO/` en **Safari**.
4. Pulsa *Compartir → Añadir a pantalla de inicio*.

## Estructura
- `index.html` – estructura de la página
- `css/styles.css` – diseño
- `js/logic.js` – repeticiones, lenguaje natural y exportación al Calendario
- `js/app.js` – interfaz y datos
- `sw.js` – funcionamiento sin conexión
- `manifest.json` e `icons/` – instalación como app

## Lenguaje natural (barra de «Hoy»)
- `mañana a las 9 llamar a mamá`
- `en 30 minutos sacar la pizza`
- `cada 2 semanas el lunes a las 8 pagar el alquiler`
- `el 15 de marzo cumpleaños de Ana`
- `todos los días a las 22:00 tomar la pastilla`

## Avisos con la app cerrada
iOS no permite avisos programados desde una web sin servidor push. Usa **Añadir al Calendario** en cada recordatorio (o *Ajustes → Exportar al Calendario*): se crea con su repetición y alarma.

## Cuentas (usuario y contraseña)
Sin configurar nada, la app usa **cuentas locales** (cada persona crea su usuario en el dispositivo).
Para tener **cuentas en la nube** (cada persona entra desde su móvil y sus recordatorios se sincronizan, con copia local), configura Firebase (gratis):

1. Entra en https://console.firebase.google.com y crea un proyecto.
2. *Build → Authentication → Get started* y activa **Correo electrónico/contraseña**.
3. *Build → Firestore Database → Create database* (modo producción) y, en la pestaña *Reglas*, pega esto y publica:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```
Estas reglas son lo que impide que una persona vea los recordatorios de otra.
4. *Project settings → Your apps → Web (</>)*: copia la configuración y pégala en `js/firebase-config.js`.
5. *Authentication → Settings → Authorized domains*: añade `TU-USUARIO.github.io`.

En el registro se puede usar un nombre de usuario (por ejemplo `ana`) o un correo. Con correo real se puede recuperar la contraseña.
