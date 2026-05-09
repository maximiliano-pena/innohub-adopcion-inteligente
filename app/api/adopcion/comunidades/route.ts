import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getAdopcionScores } from "@/lib/adopcion/bigquery-queries";
import { FEATURES } from "@/lib/adopcion/types";
import type { Etapa, Feature } from "@/lib/adopcion/types";

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
    );

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const etapa = (searchParams.get("etapa") ?? "onboarding") as Etapa;
    const featuresParam = searchParams.get("features");
    const minFeatures = parseInt(searchParams.get("min_features") ?? "1");

    const comunidades = await getAdopcionScores(etapa);

    const featureFilter = featuresParam
      ? (featuresParam.split(",").filter((f) => FEATURES.includes(f as Feature)) as Feature[])
      : null;

    const filtradas = featureFilter?.length
      ? comunidades.filter((c) =>
          c.features_sin_uso.filter((f) => featureFilter.includes(f)).length >= minFeatures
        )
      : comunidades.filter((c) => c.features_sin_uso.length >= minFeatures);

    return NextResponse.json({ total: filtradas.length, comunidades: filtradas });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error interno";
    console.error("[adopcion/comunidades]", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
