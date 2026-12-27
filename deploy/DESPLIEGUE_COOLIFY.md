# Despliegue en Coolify (Netcup `159.195.210.174`) + Cloudflare (`dccrediruta.dcasesoriaslatam.com`)

Este proyecto incluye un `docker-compose.yml` en la raíz diseñado específicamente para **Coolify**:
- No ocupa el puerto 80/443 del host (para no chocar con el proxy Traefik de Coolify).
- Traefik enruta automáticamente `https://dccrediruta.dcasesoriaslatam.com` al servicio `web` (puerto interno `80`), y Nginx interno redirige `/api/*` hacia `backend:4000`.
- Al iniciar por primera vez con base de datos vacía, crea automáticamente la configuración y el usuario administrador (`INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD`).
- La base de datos SQLite persiste en el volumen Docker `crediruta_data` entre redespliegues.

---

## Paso 1: Crear el registro DNS en Cloudflare

En **Cloudflare** (`dcasesoriascol@gmail.com`) → dominio **`dcasesoriaslatam.com`** → **DNS → Records → Add record**:

| Campo | Valor |
|-------|-------|
| **Type** | `A` |
| **Name** | `dccrediruta` |
| **IPv4 address** | `159.195.210.174` |
| **Proxy status** | **Proxied** (nube naranja) *(o DNS Only temporalmente si quieres que Let's Encrypt en Coolify emita el certificado primero, y luego activas Proxied con SSL en **Full (Strict)**)* |

---

## Paso 2: Subir el código a GitHub (o repositorio Git)

Si aún no está en GitHub, inicializa y sube el repositorio desde `d:\Proyectos\Aplicacion de prestamos`:
```powershell
git init
git add .
git commit -m "Initial commit: CrediRuta Mobile, Web Admin y API"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/crediruta.git
git push -u origin main
```

---

## Paso 3: Crear el recurso en Coolify

1. Abre tu panel de **Coolify** en tu servidor Netcup.
2. Ve a tu **Project** → **+ Add New Resource**.
3. Selecciona **Public Repository** (o **Private Repository (with GitHub App)** si es privado) y pega la URL de tu repositorio.
4. En **Build Pack**, selecciona **Docker Compose** (Coolify detectará automáticamente `/docker-compose.yml`).
5. En el servicio **`web`**, configura el campo **Domains**:
   ```
   https://dccrediruta.dcasesoriaslatam.com
   ```
   *(Deja el dominio del servicio `backend` vacío: solo se comunica internamente por `/api/` a través de `web`).*
6. Ve a **Environment Variables** en Coolify y configura:
   - `JWT_SECRET` = *(una clave secreta aleatoria larga)*
   - `INITIAL_ADMIN_EMAIL` = `admin@crediruta.com` *(o tu correo)*
   - `INITIAL_ADMIN_PASSWORD` = *(tu contraseña inicial segura)*
7. Haz clic en **Deploy**.

---

## Paso 4: Verificar y conectar la App Móvil (Android & iOS)

- Abre **https://dccrediruta.dcasesoriaslatam.com** e inicia sesión con tu correo y contraseña de administrador.
- Verifica la API en **https://dccrediruta.dcasesoriaslatam.com/api/health**.
- *(Opcional)* Si deseas cargar los datos de ejemplo (rutas, clientes y préstamos demo), abre la pestaña **Terminal** de Coolify en el contenedor `backend` y ejecuta:
  ```bash
  npx tsx prisma/seed.ts
  ```
- La app móvil (`apps/mobile/src/api/client.ts`) ya apunta automáticamente a `https://dccrediruta.dcasesoriaslatam.com/api` en producción.
