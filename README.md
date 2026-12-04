# LIBERTY WEAR — Gestión de Costos y Precios

Aplicación web para gestión de costos de producción y precios automatizados para indumentaria deportiva, urbana y de egresados.

## Estructura del Proyecto
- `index.html` — Interfaz principal (HTML5 + Tailwind CSS)
- `styles.css` — Estilos corporativos
- `js/store.js` — Persistencia en `localStorage` + Exportación/Importación JSON
- `js/calculator.js` — Motor de cálculo de costos, merma, logística y canales de venta
- `js/app.js` — Controlador interactivo de UI y CRUD
- `server.js` — Servidor HTTP sin dependencias externas para despliegue en Railway
- `package.json` & `railway.json` — Configuración lista para Railway

## Cómo subir a GitHub
1. Creá un nuevo repositorio en [GitHub](https://github.com/new) (por ejemplo `liberty-wear-costos`).
2. Subí todos los archivos de esta carpeta usando **GitHub Desktop**, la web de GitHub (*Upload files*), o por terminal:
   ```bash
   git init
   git add .
   git commit -m "Initial commit - Liberty Wear Costos"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/liberty-wear-costos.git
   git push -u origin main
   ```

## Cómo desplegar en Railway
1. Ingresá a [Railway](https://railway.com) e iniciá sesión con tu cuenta de GitHub.
2. Hacé clic en **New Project → Deploy from GitHub Repo** y seleccioná `liberty-wear-costos`.
3. Railway detectará automáticamente `package.json` y `railway.json`, ejecutará `node server.js` y publicará la web.
4. En la pestaña **Settings → Networking** del servicio, hacé clic en **Generate Domain** para obtener tu URL pública `*.up.railway.app`.
