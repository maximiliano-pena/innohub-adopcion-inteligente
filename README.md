# Sistema de Adopción Inteligente

**Innovation Hub · Customer Success**  
**Owner:** maximiliano.pena@comunidadfeliz.cl  
**Stack:** Next.js 15 · Supabase · BigQuery REST API · HubSpot API · Tailwind v4  
**Deploy:** Railway (via Innovation Hub)

---

## Qué resuelve

Las comunidades en onboarding tienen funcionalidades activas pero con score 0. Sin visibilidad sobre cuáles están en cero, el equipo CS no puede actuar preventivamente ni medir si sus intervenciones tienen efecto real.

Este sistema:
1. **Mide** el score de adopción por funcionalidad consultando BigQuery directamente (sin Looker Studio)
2. **Identifica** comunidades con score 0 en GGCC, Pagos, Reservas, Visitas, Biblioteca, Votaciones y Comunicados
3. **Envía** correos personalizados vía HubSpot con los módulos de la Academia LMS que cada comunidad aún no usa
4. **Mide el impacto** comparando el score antes vs. 7 días después del envío (atribución)

---

## KPIs que monitorea

| KPI | Referencia actual | Meta |
|---|---|---|
| % comunidades con score ≥ 80 pts | ~71 pts promedio | Subir promedio a 80 |
| % uso Academia LMS | 27% | 40% |
| Retención Cartera Inicial | — | 99% |
| Retención Graduadas | — | 98% |
| % mejora score post-email (7 días) | Por medir | > 60% |

---

## Estructura del proyecto

```
innohub-adopcion-inteligente/
│
├── hub.config.json                    # Configuración del Hub (nombre, schema, crons, env vars)
│
├── migrations/
│   └── 001_initial.sql                # Schema completo: profiles + 4 tablas de adopción
│
├── lib/
│   ├── bigquery.ts                    # Cliente BigQuery (heredado del scaffold)
│   └── adopcion/
│       ├── types.ts                   # Tipos: Feature, KPIsDashboard, Campana, Atribucion
│       ├── bigquery-queries.ts        # Queries SQL para adopción (scores, KPIs, filtros)
│       ├── lms-mapping.ts             # Mapeo feature → módulo Academia LMS + URL
│       └── hubspot.ts                 # Cliente HubSpot: upsert contacto + envío en batches
│
├── app/
│   ├── dashboard/
│   │   ├── layout.tsx                 # Auth guard + Sidebar (Dashboard · Comunidades · Campañas)
│   │   ├── page.tsx                   # Dashboard de KPIs con 4 cards y stats rápidas
│   │   ├── comunidades/page.tsx       # Tabla filtrable por feature y búsqueda
│   │   └── campanas/page.tsx          # Historial + modal de nueva campaña con preview
│   │
│   └── api/
│       ├── adopcion/
│       │   ├── kpis/route.ts          # GET /api/adopcion/kpis
│       │   ├── comunidades/route.ts   # GET /api/adopcion/comunidades?etapa=&features=
│       │   └── campana/route.ts       # POST crear campaña · GET listar historial
│       └── cron/
│           ├── snapshot-bq/route.ts   # GET /api/cron/snapshot-bq (06:00 AM diario)
│           └── atribucion-7d/route.ts # GET /api/cron/atribucion-7d (08:00 AM diario)
```

---

## Schema de base de datos (Supabase)

**Schema:** `adopcion_inteligente` · **Migración:** `migrations/001_initial.sql`

| Tabla | Propósito |
|---|---|
| `profiles` | Perfiles de usuario (requerido por el scaffold de auth) |
| `snapshots` | Caché diario de BigQuery — score por feature por comunidad |
| `campanas` | Log de campañas de email enviadas |
| `campana_destinatarios` | Un registro por comunidad/admin incluida en cada campaña |
| `atribucion` | Comparación score D0 vs D+7 para medir impacto del email |

---

## Variables de entorno

Configurar en `.env.local` (desarrollo) y en Railway (producción):

```env
# Supabase (mismo proyecto que el Hub)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=

# BigQuery — dataset configurable para facilitar la migración de datos activa
BQ_PROJECT_ID=cf-data-prod
BQ_ADOPCION_DATASET=cf-data-prod.onboarding
BQ_ADOPCION_TABLE=community_feature_scores

# HubSpot (Private App Token — scope: marketing.email.write)
HUBSPOT_API_KEY=pat-na1-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
HUBSPOT_EMAIL_TEMPLATE_ID=12345678
```

> **BQ_ADOPCION_DATASET** es una variable separada para que la migración de datasets no requiera cambios de código.

---

## Crons automáticos

| Cron | Horario | Qué hace |
|---|---|---|
| `snapshot-bq` | 06:00 AM diario | Descarga scores de BigQuery y los persiste en Supabase |
| `atribucion-7d` | 08:00 AM diario | Mide el delta de score 7 días después de cada campaña enviada |

---

## Flujo de una campaña

```
1. CS abre /dashboard/comunidades
2. Filtra por feature con score 0 (ej: "Gastos Comunes")
3. Crea campaña desde /dashboard/campanas → modal con vista previa
4. Sistema consulta BigQuery → lista de comunidades afectadas
5. Envía email personalizado vía HubSpot por cada admin
   Subject: "¡Saca más provecho de ComunidadFeliz! Funciones que aún no usas"
   Body: links a módulos de la Academia LMS relevantes para esa comunidad
6. Cron del día D+7 → consulta BQ nuevamente → mide delta de score
7. KPI de atribución se actualiza en el dashboard
```

---

## Setup local

```bash
npm install
cp .env.example .env.local   # completar con credenciales Supabase + BQ + HubSpot
npm run dev
```

## Checklist pre-deploy

- [ ] `npm run validate` — 0 pendientes
- [ ] `npm run build` — sin errores
- [ ] `npx vitest run` — tests pasan
- [ ] Variables de entorno configuradas en Railway
- [ ] Template de email creado en HubSpot con tokens `{{comunidad_nombre}}` y `{{features_sin_uso_html}}`
- [ ] Nombres de columnas de BQ verificados en `lib/adopcion/bigquery-queries.ts`
