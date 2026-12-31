# Guía rápida: Conectar Google Sheets y desplegar DOGEK CMS en Netlify

Cada cliente tiene **su propia cuenta de Gmail**, **su propio archivo de Google Sheets** y **su propio despliegue** completamente independiente.

---

## Paso 1: Crear la hoja de cálculo en el Gmail del cliente

1. Inicia sesión en el Gmail del negocio (para pruebas actuales: `dogekvc@gmail.com`).
2. Entra a [Google Sheets](https://sheets.google.com) y crea una **Hoja de cálculo en blanco**.
3. Ponle un nombre claro, por ejemplo: `DOGEK_CMS_VERA_ATELIER`.

---

## Paso 2: Pegar e inicializar el script

1. Dentro de la hoja, abre **Extensiones → Apps Script**.
2. Borra el código de ejemplo (`function myFunction() {}`).
3. Copia todo el contenido de `docs/DOGEK_CMS_AppsScript.gs` y pégalo en el editor.
4. Guarda con `Ctrl + S` (o `Cmd + S`).
5. En la barra superior del editor, selecciona la función **`inicializarEstructuraDOGEK`** y pulsa **Ejecutar**.
6. La primera vez Google pedirá permisos → pulsa **Revisar permisos → Elegir cuenta → Avanzado → Ir al proyecto → Permitir**.
7. Vuelve a la hoja de cálculo: verás las **11 pestañas creadas, formateadas y congeladas automáticamente** (`Products`, `Categories`, `Variants`, `ProductImages`, `Tags`, `ProductTags`, `Customers`, `Inquiries`, `Orders`, `OrderItems`, `Settings`), además de un menú superior **DOGEK CMS**.

---

## Paso 3: Configurar la clave secreta en Apps Script

1. En el editor de Apps Script, pulsa el ícono de **engranaje (Configuración del proyecto)** a la izquierda.
2. Baja hasta **Propiedades del script → Añadir propiedad del script**.
3. Crea esta propiedad:
   - **Propiedad:** `DOGEK_API_SECRET`
   - **Valor:** una contraseña larga y aleatoria (guárdala para el paso 5).
4. Pulsa **Guardar propiedades del script**.

---

## Paso 4: Publicar el script como Aplicación Web

1. Pulsa **Implementar → Nueva implementación** (arriba a la derecha).
2. En el ícono de engranaje junto a *Seleccionar tipo*, elige **Aplicación web**.
3. Configura:
   - **Descripción:** `DOGEK CMS API v1`
   - **Ejecutar como:** `Yo` (la cuenta de Gmail dueña de esta hoja)
   - **Quién tiene acceso:** `Cualquier usuario` *(la seguridad real la valida `DOGEK_API_SECRET` en cada petición)*
4. Pulsa **Implementar** y copia la **URL de la aplicación web** (termina en `/exec`).

---

## Paso 5: Configurar Netlify Functions y variables de entorno

El proyecto ya incluye `netlify.toml` y `netlify/functions/api.ts`, por lo que al desplegar en Netlify el login y la conexión con Google Sheets funcionan automáticamente en el plan gratuito.

En **Netlify → Site configuration → Environment variables**, agrega estas variables (nunca van en el código frontend, por lo que no se ven al presionar `F12`):

| Variable | Obligatoria | Ejemplo / Valor |
| --- | --- | --- |
| `ADMIN_USER` | Sí | `admin` |
| `ADMIN_PASSCODE` | Sí | Tu contraseña segura definida en Netlify / `.env` |
| `SESSION_SECRET` | Recomendada | Una cadena larga y aleatoria para firmar las cookies `HttpOnly` |
| `GOOGLE_APPS_SCRIPT_URL` | Sí (para Sheets) | `https://script.google.com/macros/s/TU_ID_AQUI/exec` |
| `GOOGLE_APPS_SCRIPT_SECRET` | Sí (para Sheets) | La misma clave `DOGEK_API_SECRET` que pusiste en Apps Script |
| `CLOUDINARY_CLOUD_NAME` | Opcional | Nombre de tu cloud en Cloudinary |
| `CLOUDINARY_API_KEY` | Opcional | API Key de Cloudinary |
| `CLOUDINARY_API_SECRET` | Opcional | API Secret de Cloudinary |

Después de guardar las variables en Netlify, ejecuta **Trigger deploy → Deploy site** para que la función tome los nuevos valores.

> **Pruebas en local:** copia `.env.example` a `.env` y define `ADMIN_USER` y `ADMIN_PASSCODE` con tus propias credenciales. El archivo `.env` no se sube a Git ni se incluye en el JavaScript del navegador.

> **Zona horaria y consultas de WhatsApp:** al ejecutar `inicializarEstructuraDOGEK` en Apps Script, la hoja se configura automáticamente en `America/Lima`, moneda `PEN` (`S/`), WhatsApp `51991614874` y horario comercial de Perú. Además, el endpoint público `POST /api/public/inquiries` permite guardar únicamente el **primer mensaje** enviado por un cliente desde la futura tienda web (sin exponer pedidos ni clientes).

---

## Cómo repetirlo para otro cliente

1. Duplica el repositorio / proyecto para el nuevo cliente.
2. Repite los pasos 1–4 dentro del **Gmail del nuevo cliente**.
3. Despliega en Netlify con las nuevas variables de entorno (`ADMIN_USER`, `ADMIN_PASSCODE`, `SESSION_SECRET`, `GOOGLE_APPS_SCRIPT_URL`, `GOOGLE_APPS_SCRIPT_SECRET`).
4. Entrega únicamente el enlace del panel y el acceso al dueño del negocio.
