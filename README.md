# CoopCRM: CRM unificado para cooperativas

Aplicación **Next.js 15 (App Router)** con **Supabase (PostgreSQL + Auth)** que unifica en un solo producto las funcionalidades de los cuatro sistemas originales:

- **Arandu**: OCR de comprobantes con Gemini, contabilidad (asientos, plan de cuentas, balances Res. 173/04, Res. 49/14, sumas y saldos, comparativo e histórico de 5 años), F120 IVA, libros fiscales (Marangatú RG 90, Hechauka), importación de retenciones Tesakã y comprobantes por CDC, calendario fiscal e informe complementario INCOOP.
- **Coop-Empleados**: empleados, asistencia (manual y por QR), turnos, permisos y dashboard de personal.
- **CoopGest**: socios, pagos (individual y carga masiva), comprobantes/XML SIFEN, auditoría e informe complementario INCOOP.
- **Twencoop**: proyectos agrícolas, contratos, mapas de socios, cosechas, visitas técnicas, inventario (productos, almacenes, proveedores, movimientos), entregas de insumos, financiamientos, pagarés, liquidaciones con amortización y caja.

## Requisitos

- Node.js 20 o superior (probado con Node 26)
- pnpm (`npm i -g pnpm` o `corepack enable`)
- Un proyecto de Supabase (URL y publishable key)
- Opcional: API key de Google Gemini para el módulo OCR

## Variables de entorno

Copia `.env.example` a `.env.local` y completa:

| Variable | Uso |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_...`). Clave pública para cliente, servidor y middleware |
| `SUPABASE_SECRET_KEY` | Secret key (`sb_secret_...`). Solo servidor; reservada para tareas administrativas |
| `GEMINI_API_KEY` | API key de Google Gemini para el OCR |
| `GEMINI_MODEL` | Opcional. Modelo de Gemini (por defecto `gemini-2.0-flash`) |
| `NEXT_PUBLIC_APP_NAME` | Nombre visible de la aplicación (por defecto `CoopCRM`) |

> Compatibilidad: si el proyecto todavía tiene las variables antiguas, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` se siguen leyendo como respaldo cuando las nuevas no están definidas (ver `src/lib/supabase/env.ts`). En proyectos nuevos de Supabase, usar directamente la publishable key y la secret key desde **Project Settings → API Keys**.

## Configuración de Supabase

1. Crear un proyecto en [supabase.com](https://supabase.com).
2. Ejecutar las migraciones **en orden** desde el SQL Editor o con la CLI de Supabase:

   | Orden | Archivo | Contenido |
   | --- | --- | --- |
   | 1 | `supabase/migrations/00001_schema_inicial.sql` | Tablas, enums, índices y configuración inicial |
   | 2 | `supabase/migrations/00002_funciones.sql` | RPCs: `registrar_pago`, `descontar_stock`, `calcular_liquidacion`, `registrar_liquidacion`, `historial_amortizaciones_socio` |
   | 3 | `supabase/migrations/00003_rls.sql` | Row Level Security: acceso para usuarios autenticados |
   | 4 | `supabase/migrations/00004_triggers_inventario.sql` | Trigger de stock sobre movimientos de inventario e índices |
   | 5 | `supabase/migrations/00005_config_cuotas.sql` | Cuotas sociales/solidaridad y logo en `config` (baja de socios y constancia) |
   | 6 | `supabase/migrations/00006_permisos_roles.sql` | Permisos explícitos (`GRANT`) para `authenticated`, `service_role` y trigger de registro en `profiles` |
   | 7 | `supabase/migrations/00007_fix_calcular_liquidacion.sql` | Corrige la referencia ambigua `total_bruto` en `calcular_liquidacion` |

   Con la CLI:
   ```bash
   supabase db push
   ```
3. En **Authentication → Providers**, habilitar Email/Password. Si se usa el login con Google, configurar el proveedor y agregar `https://<tu-dominio>/auth/callback` en las Redirect URLs.
4. Crear el primer usuario (Authentication → Users) y su perfil/rol en la tabla `profiles` (`admin`, `presidente`, `gerente`, `tecnico`, `encargado_deposito`, `tesoreria`, `operador`, `consulta`). Luego se pueden administrar roles desde **Configuración**.
5. Completar la fila `id = 1` de la tabla `config` (nombre de la cooperativa, RUC, timbrado, establecimiento, punto de expedición, dirección) desde **Configuración**.

## Desarrollo local

```bash
pnpm install
pnpm dev
```

Abrir http://localhost:3000. La ruta `/` redirige a `/dashboard`; sin sesión, el middleware redirige a `/login`.

Compilación de producción:

```bash
pnpm build
pnpm start
```

Verificación de tipos:

```bash
pnpm exec tsc --noEmit
```

## Despliegue en Vercel

1. Importar el repositorio en Vercel y seleccionar el directorio `crm-unificado` como raíz del proyecto.
2. Framework preset: **Next.js** (build `next build`; no requiere configuración adicional).
3. Configurar las variables de entorno del apartado anterior en Production/Preview.
4. Desplegar. `next.config.mjs` incluye `outputFileTracingIncludes` para empaquetar la plantilla `src/assets/Informes-complementariosCooperativas.xlsm` que usa el endpoint del informe INCOOP.
5. En Supabase, agregar la URL de producción en **Authentication → URL Configuration** (`https://<dominio>/auth/callback`).

> Nota: la emisión de comprobantes SIFEN genera el XML y lo guarda en `sifen_comprobantes`. Si la configuración de la cooperativa está incompleta, el pago igual se registra y la API devuelve un `aviso`.

## Estructura del proyecto

```
crm-unificado/
├─ supabase/migrations/       Migraciones SQL (esquema, funciones, RLS, triggers)
├─ src/
│  ├─ app/
│  │  ├─ (auth)/login         Inicio de sesión y registro
│  │  ├─ (dashboard)/         Páginas de todos los módulos
│  │  └─ api/                 API REST (route handlers)
│  ├─ components/             UI por módulo + primitivos y CrudManager
│  ├─ lib/                    Supabase, helpers, fiscal, balances, F120,
│  │                          SIFEN, informe INCOOP, PDFs y utilidades
│  ├─ assets/                 Plantilla XLSM del informe complementario
│  ├─ middleware.ts           Protección de rutas y refresco de sesión
│  └─ types/
├─ next.config.mjs
└─ vercel.json
```

## Módulos de la aplicación

| Grupo | Rutas |
| --- | --- |
| Panel | `/dashboard` |
| Socios | `/socios`, `/socios/nuevo`, `/socios/[id]`, `/socios/[id]/editar`, `/socios/[id]/baja`, `/socios/[id]/baja/constancia`, `/proyectos`, `/proyectos/[id]`, `/contratos`, `/contratos/nuevo`, `/contratos/[id]`, `/mapas` |
| Personal | `/empleados`, `/asistencia`, `/asistencia/qr`, `/turnos`, `/permisos` |
| Finanzas | `/pagos`, `/pagos/nuevo`, `/pagos/importar`, `/financiamiento`, `/financiamiento/nuevo`, `/liquidaciones`, `/liquidaciones/nueva`, `/caja` |
| Contabilidad | `/contribuyentes`, `/contribuyentes/[id]`, `/cuentas`, `/compras`, `/ventas`, `/asientos`, `/asientos/nuevo`, `/asientos/[id]`, `/f120`, `/cumplimiento/fiscal`, `/cumplimiento/balances`, `/calendario` |
| Inventario | `/productos`, `/almacenes`, `/proveedores`, `/movimientos`, `/entregas`, `/entregas/nueva` |
| Agrícola | `/cosechas`, `/visitas` |
| Análisis | `/reportes`, `/reportes/complementarios`, `/ocr` |
| Sistema | `/configuracion`, `/auditoria` |

## API REST

Todos los endpoints (excepto `/api/auth/signin` y `/api/auth/signup`) requieren sesión válida y devuelven `401` si no hay usuario autenticado.

- **Auth**: `POST /api/auth/signin`, `/api/auth/signup`, `/api/auth/signout`; `GET/POST /api/auth/me`
- **Socios**: `GET/POST /api/socios`, `GET/PUT/DELETE /api/socios/[id]`, `GET /api/socios/exportar` (CSV), `POST /api/socios/importar`
- **Pagos**: `GET/POST /api/pagos`, `POST /api/pagos/registrar-multiples`, `POST /api/pagos/importar`, `GET /api/pagos/socio/[socioId]` (alias `/api/pagos/by-socio/[socioId]`), `GET /api/pagos/tipos`
- **Financiamiento**: `GET/POST /api/financiamiento`, `GET /api/financiamiento/socio/[socioId]`, `GET /api/financiamiento/estadisticas`, `GET /api/financiamiento/historial-amortizaciones/[socioId]`, `POST /api/financiamiento/registrar-liquidacion`
- **Empleados**: `GET/POST /api/empleados`, `GET/PUT/DELETE /api/empleados/[id]`, `GET/POST /api/empleados/[id]/asistencia`, `GET /api/empleados/dashboard`
- **Contabilidad**: `GET/POST /api/contabilidad/asientos`, `GET/DELETE /api/contabilidad/asientos/[id]`, `POST /api/contabilidad/asientos/sincronizar` (genera asientos faltantes de compras/ventas), `GET /api/contabilidad/balances`, `GET /api/contabilidad/balances/[reporte]` (`comparativo`, `res-173-04`, `res-49-14`, `sumas-saldos`, `historial-5`), `POST /api/contabilidad/plan-cuentas` (inicializa el plan de cuentas estándar de 27 cuentas para un contribuyente), `GET/POST /api/contabilidad/f120`, `GET/POST /api/contabilidad/retenciones`, `GET/POST /api/contabilidad/recibos`
- **Fiscal**: `GET /api/fiscal/libros` (Marangatú/Hechauka en `.txt`), `POST /api/fiscal/cdc` (individual o masivo), `POST /api/fiscal/tesaka`
- **Inventario**: `GET/POST /api/inventario/productos`, `GET/PUT/DELETE /api/inventario/productos/[id]`, `GET/POST /api/inventario/almacenes`, `GET/POST /api/inventario/movimientos`
- **Proyectos y contratos**: `GET/POST /api/proyectos`, `GET/POST /api/proyectos/socio/[socioId]`, `GET/POST /api/contratos`, `GET/PUT/DELETE /api/contratos/[id]`, `GET /api/contratos/socio/[socioId]`
- **Reportes**: `GET /api/reportes/socios-activos`, `/produccion-socio`, `/deudas-pendientes`, `/stock-bajo`, `/balance`, `/f120`, `/complementario` (XLSM INCOOP)
- **OCR**: `POST /api/ocr/procesar`, `GET /api/ocr/estados`
- **Sistema**: `GET/PUT /api/config`, `GET/POST /api/actividad`

## Notas operativas

- **Inventario**: el stock se actualiza mediante el trigger de `movimientos_inventario` (solo en INSERT/DELETE). Por eso los movimientos no se editan: se eliminan (revirtiendo el stock) y se vuelve a registrar.
- **F120**: el cálculo se realiza en `src/lib/f120.ts`; los cierres se guardan en `f120_saldos` y arrastran los saldos c47/c54 al período siguiente.
- **Balances**: se calculan desde `asientos`/`asiento_detalles` y el plan de cuentas del contribuyente. Las cuentas padre acumulan saldos de sus hijas por jerarquía de códigos (`1.1` → `1.1.01`).
- **Asientos automáticos**: al importar una compra por CDC, si existe el plan de cuentas estándar (`1.1.1.01`, `1.1.3.01/02`, `5.1.1`), se crea el asiento contable automáticamente; si faltan cuentas, la compra se registra igual y se informa un aviso.
- **Auditoría**: las mutaciones relevantes de la UI registran actividad en la tabla `actividad` (visible en `/auditoria`).
- **Baja de socios**: `/socios/[id]/baja` calcula haberes (capital integrado y aportes) y deducciones (cuotas sociales y de solidaridad impagas desde el mes de ingreso, usando `config.cuota_mensual` y `config.cuota_solidaridad`). Al confirmar, el socio pasa a `renunciado`/inactivo y se emite la constancia imprimible en `/socios/[id]/baja/constancia`.
- **Plan de cuentas**: desde `/cuentas` se puede inicializar el plan estándar (Activo, Pasivo, Patrimonio, Ingresos, Egresos) para contribuyentes que aún no tienen cuentas; es requisito para los asientos automáticos por CDC y los balances.
