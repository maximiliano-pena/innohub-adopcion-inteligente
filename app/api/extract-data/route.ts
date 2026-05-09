import { NextResponse } from "next/server";
import { queryBigQuery } from "@/lib/bigquery";

// ─────────────────────────────────────────────────────────────────────────────
// CONFIGURACIÓN — completar con los valores reales de GCP
// ─────────────────────────────────────────────────────────────────────────────

/**
 * GCP Project ID donde viven los datos de ComunidadFeliz en BigQuery.
 * Ejemplo: "comunidadfeliz-prod" o "cf-analytics-123456"
 *
 * TODO: reemplazar con el project ID real
 */
const BQ_PROJECT = process.env.BQ_PROJECT_ID || "TODO_PROJECT_ID";

/**
 * Dataset donde están las tablas de cartera.
 * TODO: reemplazar con el dataset real
 */
const BQ_DATASET = process.env.BQ_DATASET || "TODO_DATASET";

// ─────────────────────────────────────────────────────────────────────────────
// QUERIES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Últimos 6 meses de la tabla de cartera inicial.
 * Debe retornar columnas: mes, instaladas, exitosas, peligro_uso, peligro_pago, perdidas
 *
 * TODO: ajustar tabla y columnas según el schema real de BigQuery
 */
const QUERY_TABLA_RESUMEN = `
  -- TODO: ajustar nombre de tabla y columnas
  SELECT
    mes,
    instaladas,
    exitosas,
    peligro_uso,
    peligro_pago,
    perdidas
  FROM \`${BQ_PROJECT}.${BQ_DATASET}.TODO_tabla_resumen_mensual\`
  WHERE mes >= FORMAT_DATE('%Y-%m', DATE_SUB(CURRENT_DATE(), INTERVAL 6 MONTH))
  ORDER BY mes ASC
`;

/**
 * Índice de éxito promedio de los últimos 3 meses.
 * Debe retornar columna: indice_exito_3m (número entre 0 y 100)
 *
 * TODO: ajustar tabla y lógica de cálculo
 */
const QUERY_INDICE_EXITO = `
  -- TODO: ajustar cálculo del índice de éxito 3m
  SELECT
    ROUND(AVG(exitosas / NULLIF(instaladas, 0) * 100), 2) AS indice_exito_3m
  FROM \`${BQ_PROJECT}.${BQ_DATASET}.TODO_tabla_resumen_mensual\`
  WHERE mes >= FORMAT_DATE('%Y-%m', DATE_SUB(CURRENT_DATE(), INTERVAL 3 MONTH))
`;

/**
 * Total de comunidades fracasadas (activas en estado fracasada).
 * Debe retornar columna: total (número entero)
 *
 * TODO: ajustar tabla y filtro de "fracasadas activas"
 */
const QUERY_FRACASADAS = `
  -- TODO: ajustar tabla y condición de fracasada
  SELECT COUNT(*) AS total
  FROM \`${BQ_PROJECT}.${BQ_DATASET}.TODO_tabla_comunidades\`
  WHERE estado = 'Fracasada'
    AND activa = TRUE
`;

/**
 * Distribución de comunidades por tramo de puntaje (semana actual).
 * Debe retornar columnas: lt40, p40_60, p60_80, gt80, score_promedio
 *
 * TODO: ajustar tabla y rangos de puntaje
 */
const QUERY_PUNTAJES = `
  -- TODO: ajustar tabla y columna de puntaje
  SELECT
    COUNTIF(puntaje < 40)           AS lt40,
    COUNTIF(puntaje >= 40 AND puntaje < 60) AS p40_60,
    COUNTIF(puntaje >= 60 AND puntaje < 80) AS p60_80,
    COUNTIF(puntaje >= 80)          AS gt80,
    ROUND(AVG(puntaje), 2)          AS score
  FROM \`${BQ_PROJECT}.${BQ_DATASET}.TODO_tabla_puntajes\`
  WHERE periodo = FORMAT_DATE('%Y-%m', CURRENT_DATE())
`;

/**
 * Churn por paquete del mes anterior.
 * Debe retornar columnas: paquete, bajas, uf, periodo
 *
 * TODO: ajustar tabla, columnas y lógica de churn
 */
const QUERY_CHURN = `
  -- TODO: ajustar tabla y columnas de churn
  SELECT
    paquete,
    COUNT(*) AS bajas,
    SUM(uf)  AS uf,
    periodo
  FROM \`${BQ_PROJECT}.${BQ_DATASET}.TODO_tabla_churn\`
  WHERE periodo = FORMAT_DATE('%Y-%m', DATE_SUB(CURRENT_DATE(), INTERVAL 1 MONTH))
  GROUP BY paquete, periodo
  ORDER BY bajas DESC
`;

// ─────────────────────────────────────────────────────────────────────────────
// HANDLER
// ─────────────────────────────────────────────────────────────────────────────

export async function GET() {
  // Bloquear si las queries aún no están configuradas
  if (BQ_PROJECT === "TODO_PROJECT_ID") {
    return NextResponse.json(
      {
        error:
          "BigQuery aún no configurado. Completa BQ_PROJECT_ID y BQ_DATASET en las variables de entorno.",
      },
      { status: 503 }
    );
  }

  try {
    // Ejecutar todas las queries en paralelo
    const [resumenRows, indiceRows, fracasadasRows, puntajesRows, churnRows] =
      await Promise.all([
        queryBigQuery(QUERY_TABLA_RESUMEN, BQ_PROJECT),
        queryBigQuery(QUERY_INDICE_EXITO, BQ_PROJECT),
        queryBigQuery(QUERY_FRACASADAS, BQ_PROJECT),
        queryBigQuery(QUERY_PUNTAJES, BQ_PROJECT),
        queryBigQuery(QUERY_CHURN, BQ_PROJECT),
      ]);

    // Parsear tabla resumen mensual
    const meses = resumenRows.map((r) => ({
      mes: r.mes ?? "",
      instaladas: Number(r.instaladas ?? 0),
      exitosas: Number(r.exitosas ?? 0),
      peligro_uso: Number(r.peligro_uso ?? 0),
      peligro_pago: Number(r.peligro_pago ?? 0),
      perdidas: Number(r.perdidas ?? 0),
    }));

    const indice_exito_3m = Number(indiceRows[0]?.indice_exito_3m ?? 0);
    const fracasadas_total = Number(fracasadasRows[0]?.total ?? 0);

    // Parsear puntajes
    const pRow = puntajesRows[0] ?? {};
    const puntajes = {
      lt40: Number(pRow.lt40 ?? 0),
      p40_60: Number(pRow.p40_60 ?? 0),
      p60_80: Number(pRow.p60_80 ?? 0),
      gt80: Number(pRow.gt80 ?? 0),
      score: Number(pRow.score ?? 0),
    };

    // Parsear churn
    const churn = churnRows.map((r) => ({
      paquete: r.paquete ?? "",
      bajas: Number(r.bajas ?? 0),
      uf: Number(r.uf ?? 0),
      periodo: r.periodo ?? "",
    }));

    // Retornar en el formato exacto que espera el dashboard
    return NextResponse.json({
      tabla_resumen: { meses, indice_exito_3m },
      fracasadas: { total: fracasadas_total },
      puntajes,
      churn,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
