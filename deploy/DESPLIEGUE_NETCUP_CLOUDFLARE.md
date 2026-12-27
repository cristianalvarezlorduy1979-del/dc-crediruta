# Guía de Despliegue en Netcup (`159.195.210.174`) + Cloudflare (`dccrediruta.dcasesoriaslatam.com`)

---

## 1. Registro DNS en Cloudflare (`dcasesoriaslatam.com`)

En tu panel de **Cloudflare** (`dcasesoriascol@gmail.com`) → dominio **`dcasesoriaslatam.com`** → **DNS → Records → Add record**:

| Campo | Valor |
|-------|-------|
| **Type** | `A` |
| **Name** | `dccrediruta` |
| **IPv4 address** | `159.195.210.174` |
| **Proxy status** | **Proxied** (nube naranja) |

Luego en **SSL/TLS**:
- **Overview:** `Flexible` si Docker escucha directo en el puerto 80 (o `Full (Strict)` si usas Nginx/Caddy/Traefik con SSL en Netcup).
- **Edge Certificates:** activa **Always Use HTTPS**.

---

## 2. Subir el paquete ya generado a tu servidor Netcup

El archivo **`crediruta-deploy.tar.gz`** ya está empaquetado en la raíz de este proyecto (`d:\Proyectos\Aplicacion de prestamos\crediruta-deploy.tar.gz`).

Si tu Netcup usa un puerto SSH personalizado (ej. `-P 2222`), ajústalo en estos dos comandos:

```powershell
# 1. Subir el paquete al servidor Netcup (cambia -P 22 por tu puerto SSH si es distinto)
scp -P 22 "d:\Proyectos\Aplicacion de prestamos\crediruta-deploy.tar.gz" root@159.195.210.174:/tmp/

# 2. Conectarte por SSH y ejecutar el instalador automático
ssh -p 22 root@159.195.210.174 "mkdir -p /opt/crediruta && mv /tmp/crediruta-deploy.tar.gz /opt/crediruta/ && cd /opt/crediruta && tar -xzf crediruta-deploy.tar.gz && chmod +x deploy/setup-server.sh && ./deploy/setup-server.sh"
```

El script `deploy/setup-server.sh` hace todo automáticamente:
- Instala Docker si falta.
- Genera un `JWT_SECRET` seguro en `.env`.
- Detecta automáticamente si el puerto `80` está libre (si ya lo usa otro sitio/proxy, levanta CrediRuta en el puerto `8085` para no afectar tus otros servicios).
- Construye y levanta el backend y el panel web.
- Inicializa la base de datos y los usuarios demo (`admin@crediruta.com` / `admin123`).

---

## 3. Si el puerto 80 ya está ocupado en Netcup (Nginx / Caddy / Traefik)

Si `setup-server.sh` detectó el puerto 80 ocupado y levantó CrediRuta en el puerto `8085`, agrega este bloque en tu Nginx del servidor:

```nginx
server {
    listen 80;
    server_name dccrediruta.dcasesoriaslatam.com;

    location / {
        proxy_pass http://127.0.0.1:8085;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
Y recarga Nginx con `nginx -t && systemctl reload nginx`.

---

## 4. App Móvil (Android & iOS)

En [client.ts](file:///d:/Proyectos/Aplicacion%20de%20prestamos/apps/mobile/src/api/client.ts) la URL de producción ya quedó apuntando a:
`https://dccrediruta.dcasesoriaslatam.com/api`
