import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getKPIsFromBQ } from "@/lib/adopcion/bigquery-queries";
import type { KPIsDashboard } from "@/lib/adopcion/types";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
    );

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

    const bq = await getKPIsFromBQ("onboarding");

    const { data: atribucionRows } = await supabase
      .schema("adopcion_inteligente")
      .from("atribucion")
      .select("mejoro")
      .eq("medicion_completa", true);

    const total = atribucionRows?.length ?? 0;
    const mejoraron = atribucionRows?.filter((r) => r.mejoro).length ?? 0;

    const kpis: KPIsDashboard = {
      pct_comunidades_80: bq.total_comunidades > 0
        ? parseFloat(((bq.comunidades_gt80 / bq.total_comunidades) * 100).toFixed(1)) : 0,
      meta_adopcion: 80,
      score_promedio: bq.score_promedio,
      total_comunidades: bq.total_comunidades,
      comunidades_gt80: bq.comunidades_gt80,
      comunidades_en_riesgo: bq.comunidades_en_riesgo,
      pct_usa_academia: bq.pct_usa_academia,
      meta_academia: 40,
      total_con_academia: bq.total_con_academia,
      retencion_inicial: null,
      meta_retencion_inicial: 99,
      retencion_graduadas: null,
      meta_retencion_graduadas: 98,
      pct_mejoro_post_email: total > 0 ? parseFloat(((mejoraron / total) * 100).toFixed(1)) : null,
      total_mediciones_atribucion: total,
      ultima_actualizacion: new Date().toISOString(),
      fecha_snapshot: new Date().toISOString().split("T")[0],
    };

    return NextResponse.json(kpis);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error interno";
    console.error("[adopcion/kpis]", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
