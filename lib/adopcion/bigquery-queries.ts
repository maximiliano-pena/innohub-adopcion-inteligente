import { queryBigQuery } from "@/lib/bigquery";
import type { ComunidadAdopcion, Feature, Etapa } from "./types";

// Dataset configurable por env para facilitar la migración de datos activa.
// Cambiar solo BQ_ADOPCION_DATASET sin tocar el código.
function getDataset(): string {
  const ds = process.env.BQ_ADOPCION_DATASET;
  if (!ds) throw new Error("BQ_ADOPCION_DATASET no configurado");
  return ds;
}

function getProjectId(): string {
  const pid = process.env.BQ_PROJECT_ID;
  if (!pid) throw new Error("BQ_PROJECT_ID no configurado");
  return pid;
}

// ─── Scores por comunidad (última fila de los últimos 7 días) ───
// Adaptar nombres de columnas al esquema real del dataset BQ.
export async function getAdopcionScores(etapa: Etapa = "onboarding"): Promise<ComunidadAdopcion[]> {
  const dataset = getDataset();
  const table = process.env.BQ_ADOPCION_TABLE ?? "community_feature_scores";
  const projectId = getProjectId();

  const query = `
    WITH latest AS (
      SELECT
        comunidad_id,
        comunidad_nombre,
        etapa,
        ejecutivo_email,
        usa_academia,
        score_total,
        score_ggcc,
        score_pagos,
        score_reservas,
        score_visitas,
        score_biblioteca,
        score_votaciones,
        score_comunicados,
        ROW_NUMBER() OVER (PARTITION BY comunidad_id ORDER BY fecha_actualizacion DESC) AS rn
      FROM \`${dataset}.${table}\`
      WHERE etapa = '${etapa}'
        AND fecha_actualizacion >= DATE_SUB(CURRENT_DATE(), INTERVAL 7 DAY)
    )
    SELECT * EXCEPT(rn) FROM latest WHERE rn = 1
    ORDER BY score_total ASC
  `;

  const rows = await queryBigQuery(query, projectId);

  return rows.map((row) => {
    const featuresSinUso: Feature[] = [];
    const check = (key: Feature, col: string) => {
      if (parseFloat(row[col] ?? "0") === 0) featuresSinUso.push(key);
    };
    check("ggcc", "score_ggcc");
    check("pagos", "score_pagos");
    check("reservas", "score_reservas");
    check("visitas", "score_visitas");
    check("biblioteca", "score_biblioteca");
    check("votaciones", "score_votaciones");
    check("comunicados", "score_comunicados");

    return {
      comunidad_id: row.comunidad_id ?? "",
      comunidad_nombre: row.comunidad_nombre ?? "",
      score_total: parseFloat(row.score_total ?? "0"),
      features_sin_uso: featuresSinUso,
      etapa: (row.etapa as Etapa) ?? "onboarding",
      ejecutivo_email: row.ejecutivo_email ?? null,
      usa_academia: row.usa_academia === "true" || row.usa_academia === true,
    };
  });
}

// ─── KPIs agregados para el dashboard ───
export interface BQKPIs {
  total_comunidades: number;
  comunidades_gt80: number;
  score_promedio: number;
  comunidades_en_riesgo: number;
  total_con_academia: number;
  pct_usa_academia: number;
}

export async function getKPIsFromBQ(etapa: Etapa = "onboarding"): Promise<BQKPIs> {
  const dataset = getDataset();
  const table = process.env.BQ_ADOPCION_TABLE ?? "community_feature_scores";
  const projectId = getProjectId();

  const query = `
    WITH latest AS (
      SELECT comunidad_id, score_total, usa_academia,
        ROW_NUMBER() OVER (PARTITION BY comunidad_id ORDER BY fecha_actualizacion DESC) AS rn
      FROM \`${dataset}.${table}\`
      WHERE etapa = '${etapa}'
        AND fecha_actualizacion >= DATE_SUB(CURRENT_DATE(), INTERVAL 7 DAY)
    ), d AS (SELECT * FROM latest WHERE rn = 1)
    SELECT
      COUNT(*) AS total_comunidades,
      COUNTIF(score_total >= 80) AS comunidades_gt80,
      ROUND(AVG(score_total), 2) AS score_promedio,
      COUNTIF(score_total < 40) AS comunidades_en_riesgo,
      COUNTIF(usa_academia = TRUE) AS total_con_academia,
      ROUND(COUNTIF(usa_academia = TRUE) * 100.0 / COUNT(*), 2) AS pct_usa_academia
    FROM d
  `;

  const rows = await queryBigQuery(query, projectId);
  if (!rows.length) return { total_comunidades: 0, comunidades_gt80: 0, score_promedio: 0, comunidades_en_riesgo: 0, total_con_academia: 0, pct_usa_academia: 0 };

  const r = rows[0];
  return {
    total_comunidades: parseInt(r.total_comunidades ?? "0"),
    comunidades_gt80: parseInt(r.comunidades_gt80 ?? "0"),
    score_promedio: parseFloat(r.score_promedio ?? "0"),
    comunidades_en_riesgo: parseInt(r.comunidades_en_riesgo ?? "0"),
    total_con_academia: parseInt(r.total_con_academia ?? "0"),
    pct_usa_academia: parseFloat(r.pct_usa_academia ?? "0"),
  };
}

export async function getComunidadesSinFeature(features: Feature[], etapa: Etapa = "onboarding"): Promise<ComunidadAdopcion[]> {
  if (!features.length) return [];
  const all = await getAdopcionScores(etapa);
  return all.filter((c) => features.some((f) => c.features_sin_uso.includes(f)));
}
