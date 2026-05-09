import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getAdopcionScores } from "@/lib/adopcion/bigquery-queries";

// Cron diario: mide el delta de score 7 días después de cada campaña.
// Ejecutado por el Hub en: 08:00 AM diario.
export async function GET() {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
    );

    const hoy = new Date();
    const hoyStr = hoy.toISOString().split("T")[0];

    // Buscar registros de atribución pendientes cuya ventana de 7 días ya venció
    const { data: pendientes, error: fetchErr } = await supabase
      .schema("adopcion_inteligente")
      .from("atribucion")
      .select("id, comunidad_id, score_pre, features_notificadas, fecha_envio")
      .eq("medicion_completa", false)
      .lte("fecha_envio", new Date(hoy.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]);

    if (fetchErr) throw fetchErr;
    if (!pendientes?.length) return NextResponse.json({ ok: true, procesados: 0 });

    // Obtener scores actuales desde BQ
    const actuales = await getAdopcionScores("onboarding");
    const scoreMap = new Map(actuales.map((c) => [c.comunidad_id, c]));

    let procesados = 0;
    for (const p of pendientes) {
      const actual = scoreMap.get(p.comunidad_id);
      if (!actual) continue;

      const deltaScore = actual.score_total - p.score_pre;
      const featuresActivadas = (p.features_notificadas as string[]).filter(
        (f) => !actual.features_sin_uso.includes(f as never)
      );

      await supabase
        .schema("adopcion_inteligente")
        .from("atribucion")
        .update({
          score_post: actual.score_total,
          delta_score: deltaScore,
          mejoro: deltaScore > 0,
          features_activadas: featuresActivadas,
          fecha_medicion: hoyStr,
          medicion_completa: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", p.id);

      procesados++;
    }

    return NextResponse.json({ ok: true, procesados, fecha: hoyStr });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    console.error("[cron/atribucion-7d]", msg);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
