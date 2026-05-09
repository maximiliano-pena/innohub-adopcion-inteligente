import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getAdopcionScores } from "@/lib/adopcion/bigquery-queries";

// Cron diario: toma snapshot de BigQuery y lo persiste en Supabase.
// Ejecutado por el Hub en: 06:00 AM diario.
export async function GET() {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
    );

    const hoy = new Date().toISOString().split("T")[0];
    const comunidades = await getAdopcionScores("onboarding");

    if (!comunidades.length) {
      return NextResponse.json({ ok: true, insertados: 0, message: "Sin datos en BQ" });
    }

    const rows = comunidades.map((c) => ({
      fecha: hoy,
      comunidad_id: c.comunidad_id,
      comunidad_nombre: c.comunidad_nombre,
      score_total: c.score_total,
      score_ggcc: 0,      // Estos campos se populan desde el row completo de BQ
      score_pagos: 0,     // en la versión extendida del query — ver bigquery-queries.ts
      score_reservas: 0,
      score_visitas: 0,
      score_biblioteca: 0,
      score_votaciones: 0,
      score_comunicados: 0,
      etapa: c.etapa,
      ejecutivo_email: c.ejecutivo_email,
      usa_academia: c.usa_academia,
    }));

    const { error } = await supabase
      .schema("adopcion_inteligente")
      .from("snapshots")
      .upsert(rows, { onConflict: "fecha,comunidad_id" });

    if (error) throw error;

    return NextResponse.json({ ok: true, insertados: rows.length, fecha: hoy });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    console.error("[cron/snapshot-bq]", msg);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
