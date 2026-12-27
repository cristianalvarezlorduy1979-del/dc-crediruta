# CrediRuta — Sistema Integral de Préstamos, Cobros por Rutas y Control Administrativo

Aplicación multiplataforma (**Android**, **iOS** y **Panel Web Administrativo**) con backend propio en **Node.js + Prisma + SQLite/PostgreSQL** diseñada para negocios de préstamos, microcréditos y cobranza en ruta.

## Arquitectura del Proyecto

```
├── packages/shared     # Motor financiero compartido (interés simple, sistema francés, frecuencias y mora)
├── apps/backend        # API REST (Express + Prisma + SQLite/PostgreSQL + JWT + ExcelJS)
├── apps/web            # Panel Administrativo Web (React + Vite + Tailwind CSS + Recharts)
└── apps/mobile         # App Móvil para Cobradores Android & iOS (React Native + Expo)
```

## Funcionalidades Principales

1. **Préstamos e Intereses Flexibles**:
   - **Interés Simple** (tasa fija sobre el capital repartida en cuotas) o **Sistema Francés** (cuota fija sobre saldo insoluto).
   - Frecuencias: **Diaria** (con opción de omitir domingos), **Semanal**, **Quincenal** y **Mensual**.
   - Simulador en vivo de tabla de amortización antes de desembolsar.
2. **Retrasos y Mora Automática**:
   - Recálculo automático de cuotas vencidas, días de atraso y recargos configurables (`% diario`, `% por cuota`, `monto fijo diario`, `monto fijo por cuota`) con días de gracia.
   - Módulo dedicado de **Clientes en Mora** con cobro rápido y opción administrativa de condonar mora.
   - Prioridad automática al aplicar pagos: **1) Mora → 2) Interés → 3) Capital**.
3. **Manejo de Rutas de Cobro**:
   - Creación de rutas por zona, asignación de cobradores y ordenamiento secuencial de paradas (Parada #1, #2, #3...).
   - Agenda del día en la App Móvil con llamada directa al cliente y cobro en 1 toque.
4. **Control de Caja Diaria del Cobrador**:
   - Apertura de caja con base inicial, suma automática de cobros en efectivo, descuento de préstamos entregados y registro de gastos de ruta (combustible, alimentación, etc.).
   - Cierre con efectivo contado, cálculo de sobrante/faltante y aprobación administrativa desde la Web.
5. **Reportes Profesionales en Excel (`.xlsx`)**:
   - Descarga desde el Panel Web con filtros por fechas y ruta:
     - **Reporte Ejecutivo Completo (Multi-hoja)**
     - **Cartera General de Préstamos**
     - **Historial de Cobros y Recaudos**
     - **Clientes con Retrasos y Mora**
     - **Control y Cuadre de Cajas Diarias**

## Inicio Rápido

### 1. Instalar dependencias y preparar la base de datos

```bash
npm --prefix packages/shared install
npm --prefix packages/shared run build

npm --prefix apps/backend install
npm --prefix apps/backend run db:push
npm --prefix apps/backend run db:seed

npm --prefix apps/web install
npm --prefix apps/mobile install
```

### 2. Iniciar Backend y Panel Web

En una terminal (Backend API en `http://localhost:4000`):
```bash
npm run dev:backend
```

En otra terminal (Panel Web en `http://localhost:5173`):
```bash
npm run dev:web
```

### 3. Iniciar App Móvil (Android & iOS con Expo)

```bash
npm run dev:mobile
```
- Escanea el código QR con la app **Expo Go** en tu teléfono Android o iOS.
- Si pruebas en un celular físico conectado al mismo Wi-Fi que tu PC, toca **"Configurar IP del servidor"** en el login móvil y escribe `http://<IP_DE_TU_PC>:4000/api`.
- Para generar instaladores `.apk`/`.aab` (Android) e `.ipa` (iOS), usa **EAS Build** (`npx eas-cli build`).

## Credenciales de Demostración (Seed)

| Rol | Correo | Contraseña | Uso |
|-----|--------|------------|-----|
| Administrador | `admin@crediruta.com` | `admin123` | Panel Web Administrativo y reportes Excel |
| Cobrador (Ruta Norte) | `carlos@crediruta.com` | `cobrador123` | App Móvil Android/iOS |
| Cobrador (Ruta Sur) | `laura@crediruta.com` | `cobrador123` | App Móvil Android/iOS |

## Pasar a PostgreSQL en Producción

En `apps/backend/prisma/schema.prisma`, cambia `provider = "sqlite"` por `provider = "postgresql"`, actualiza `DATABASE_URL` en `apps/backend/.env` con tu cadena de conexión PostgreSQL y ejecuta `npx prisma db push`.
