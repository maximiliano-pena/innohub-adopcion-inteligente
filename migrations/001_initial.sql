-- Migración inicial — Sistema de Adopción Inteligente
-- Schema: adopcion_inteligente
-- Este archivo es ejecutado automáticamente por el Hub en Supabase al deployar.

-- 1. Schema de la app
CREATE SCHEMA IF NOT EXISTS adopcion_inteligente;

-- 2. Exponer schema a los roles de Supabase
GRANT USAGE ON SCHEMA adopcion_inteligente TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA adopcion_inteligente
  GRANT ALL ON TABLES TO anon, authenticated, service_role;

-- 3. Perfiles de usuario (requerido por el scaffold de auth)
CREATE TABLE IF NOT EXISTS adopcion_inteligente.profiles (
  id          uuid        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       text        NOT NULL,
  full_name   text,
  avatar_url  text,
  role        text        NOT NULL DEFAULT 'viewer',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE adopcion_inteligente.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select" ON adopcion_inteligente.profiles;
CREATE POLICY "profiles_select" ON adopcion_inteligente.profiles
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "profiles_insert" ON adopcion_inteligente.profiles;
CREATE POLICY "profiles_insert" ON adopcion_inteligente.profiles
  FOR INSERT TO authenticated WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "profiles_update" ON adopcion_inteligente.profiles;
CREATE POLICY "profiles_update" ON adopcion_inteligente.profiles
  FOR UPDATE TO authenticated USING (id = auth.uid());

GRANT SELECT, INSERT, UPDATE ON adopcion_inteligente.profiles TO authenticated;

-- ──────────────────────────────────────────
-- 4. SNAPSHOTS DIARIOS (caché de BigQuery)
-- Evita queries BQ en cada carga de página. Un cron lo refresca cada mañana.
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS adopcion_inteligente.snapshots (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  fecha            date        NOT NULL DEFAULT CURRENT_DATE,
  comunidad_id     text        NOT NULL,
  comunidad_nombre text        NOT NULL,
  score_total      numeric(5,2) NOT NULL DEFAULT 0,
  score_ggcc       numeric(5,2) NOT NULL DEFAULT 0,
  score_pagos      numeric(5,2) NOT NULL DEFAULT 0,
  score_reservas   numeric(5,2) NOT NULL DEFAULT 0,
  score_visitas    numeric(5,2) NOT NULL DEFAULT 0,
  score_biblioteca numeric(5,2) NOT NULL DEFAULT 0,
  score_votaciones numeric(5,2) NOT NULL DEFAULT 0,
  score_comunicados numeric(5,2) NOT NULL DEFAULT 0,
  etapa            text        NOT NULL DEFAULT 'onboarding',
  ejecutivo_email  text,
  usa_academia     boolean     NOT NULL DEFAULT false,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (fecha, comunidad_id)
);

ALTER TABLE adopcion_inteligente.snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "snapshots_select" ON adopcion_inteligente.snapshots;
CREATE POLICY "snapshots_select" ON adopcion_inteligente.snapshots
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "snapshots_insert" ON adopcion_inteligente.snapshots;
CREATE POLICY "snapshots_insert" ON adopcion_inteligente.snapshots
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "snapshots_update" ON adopcion_inteligente.snapshots;
CREATE POLICY "snapshots_update" ON adopcion_inteligente.snapshots
  FOR UPDATE TO authenticated USING (true);

GRANT SELECT, INSERT, UPDATE ON adopcion_inteligente.snapshots TO authenticated;

-- ──────────────────────────────────────────
-- 5. CAMPAÑAS DE EMAIL
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS adopcion_inteligente.campanas (
  id                  uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre              text        NOT NULL,
  descripcion         text,
  creada_por          text        NOT NULL,
  estado              text        NOT NULL DEFAULT 'borrador',
  total_destinatarios int         NOT NULL DEFAULT 0,
  total_enviados      int         NOT NULL DEFAULT 0,
  total_errores       int         NOT NULL DEFAULT 0,
  hubspot_batch_id    text,
  filtro_features     text[],
  filtro_etapa        text        DEFAULT 'onboarding',
  created_at          timestamptz NOT NULL DEFAULT now(),
  sent_at             timestamptz
);

ALTER TABLE adopcion_inteligente.campanas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "campanas_select" ON adopcion_inteligente.campanas;
CREATE POLICY "campanas_select" ON adopcion_inteligente.campanas
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "campanas_insert" ON adopcion_inteligente.campanas;
CREATE POLICY "campanas_insert" ON adopcion_inteligente.campanas
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "campanas_update" ON adopcion_inteligente.campanas;
CREATE POLICY "campanas_update" ON adopcion_inteligente.campanas
  FOR UPDATE TO authenticated USING (true);

GRANT SELECT, INSERT, UPDATE ON adopcion_inteligente.campanas TO authenticated;

-- ──────────────────────────────────────────
-- 6. DESTINATARIOS POR CAMPAÑA
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS adopcion_inteligente.campana_destinatarios (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  campana_id       uuid        NOT NULL REFERENCES adopcion_inteligente.campanas(id) ON DELETE CASCADE,
  comunidad_id     text        NOT NULL,
  comunidad_nombre text        NOT NULL,
  admin_email      text        NOT NULL,
  admin_nombre     text,
  features_sin_uso text[]      NOT NULL DEFAULT '{}',
  score_al_envio   numeric(5,2) NOT NULL DEFAULT 0,
  estado_envio     text        NOT NULL DEFAULT 'pendiente',
  hubspot_contact_id text,
  error_msg        text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  sent_at          timestamptz
);

ALTER TABLE adopcion_inteligente.campana_destinatarios ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "destinatarios_select" ON adopcion_inteligente.campana_destinatarios;
CREATE POLICY "destinatarios_select" ON adopcion_inteligente.campana_destinatarios
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "destinatarios_insert" ON adopcion_inteligente.campana_destinatarios;
CREATE POLICY "destinatarios_insert" ON adopcion_inteligente.campana_destinatarios
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "destinatarios_update" ON adopcion_inteligente.campana_destinatarios;
CREATE POLICY "destinatarios_update" ON adopcion_inteligente.campana_destinatarios
  FOR UPDATE TO authenticated USING (true);

GRANT SELECT, INSERT, UPDATE ON adopcion_inteligente.campana_destinatarios TO authenticated;

-- ──────────────────────────────────────────
-- 7. ATRIBUCIÓN DE IMPACTO (ventana de 7 días)
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS adopcion_inteligente.atribucion (
  id                   uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  campana_id           uuid        NOT NULL REFERENCES adopcion_inteligente.campanas(id) ON DELETE CASCADE,
  comunidad_id         text        NOT NULL,
  admin_email          text        NOT NULL,
  score_pre            numeric(5,2) NOT NULL,
  score_post           numeric(5,2),
  delta_score          numeric(5,2),
  mejoro               boolean,
  features_notificadas text[]      NOT NULL DEFAULT '{}',
  features_activadas   text[]      DEFAULT '{}',
  fecha_envio          date        NOT NULL,
  fecha_medicion       date,
  ventana_dias         int         NOT NULL DEFAULT 7,
  medicion_completa    boolean     NOT NULL DEFAULT false,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE adopcion_inteligente.atribucion ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "atribucion_select" ON adopcion_inteligente.atribucion;
CREATE POLICY "atribucion_select" ON adopcion_inteligente.atribucion
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "atribucion_insert" ON adopcion_inteligente.atribucion;
CREATE POLICY "atribucion_insert" ON adopcion_inteligente.atribucion
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "atribucion_update" ON adopcion_inteligente.atribucion;
CREATE POLICY "atribucion_update" ON adopcion_inteligente.atribucion
  FOR UPDATE TO authenticated USING (true);

GRANT SELECT, INSERT, UPDATE ON adopcion_inteligente.atribucion TO authenticated;

-- ──────────────────────────────────────────
-- 8. ÍNDICES
-- ──────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_snapshots_fecha
  ON adopcion_inteligente.snapshots (fecha DESC);

CREATE INDEX IF NOT EXISTS idx_snapshots_score
  ON adopcion_inteligente.snapshots (score_total, fecha DESC);

CREATE INDEX IF NOT EXISTS idx_destinatarios_campana
  ON adopcion_inteligente.campana_destinatarios (campana_id);

CREATE INDEX IF NOT EXISTS idx_atribucion_pendiente
  ON adopcion_inteligente.atribucion (medicion_completa, fecha_envio)
  WHERE medicion_completa = false;
