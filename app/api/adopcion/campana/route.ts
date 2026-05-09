import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getComunidadesSinFeature } from "@/lib/adopcion/bigquery-queries";
import { enviarCampana } from "@/lib/adopcion/hubspot";
import { getModulosParaComunidad } from "@/lib/adopcion/lms-mapping";
import type { CreateCampanaPayload, Feature } from "@/lib/adopcion/types";

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
    );

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

    const body: CreateCampanaPayload = await request.json();
    const { nombre, descripcion, filtro_features, filtro_etapa = "onboarding", preview = false } = body;

    if (!nombre?.trim()) return NextResponse.json({ error: "nombre es requerido" }, { status: 400 });
    if (!filtro_features?.length) return NextResponse.json({ error: "filtro_features no puede estar vacío" }, { status: 400 });

    const comunidades = await getComunidadesSinFeature(filtro_features, filtro_etapa);

    if (preview) {
      return NextResponse.json({
        preview: true,
        total_destinatarios: comunidades.length,
        comunidades: comunidades.slice(0, 10),
      });
    }

    const { data: campana, error: campanaErr } = await supabase
      .schema("adopcion_inteligente")
      .from("campanas")
      .insert({
        nombre: nombre.trim(),
        descripcion: descripcion?.trim() ?? null,
        creada_por: session.user.email!,
        estado: "borrador",
        total_destinatarios: comunidades.length,
        filtro_features,
        filtro_etapa,
      })
      .select()
      .single();

    if (campanaErr || !campana) throw new Error(`Error creando campaña: ${campanaErr?.message}`);

    if (comunidades.length > 0) {
      await supabase
        .schema("adopcion_inteligente")
        .from("campana_destinatarios")
        .insert(comunidades.map((c) => ({
          campana_id: campana.id,
          comunidad_id: c.comunidad_id,
          comunidad_nombre: c.comunidad_nombre,
          admin_email: c.ejecutivo_email ?? `admin@${c.comunidad_id}.cl`,
          features_sin_uso: c.features_sin_uso,
          score_al_envio: c.score_total,
          estado_envio: "pendiente",
        })));
    }

    const hubspotPayloads = comunidades.map((c) => ({
      contactEmail: c.ejecutivo_email ?? `admin@${c.comunidad_id}.cl`,
      contactFirstName: "Administrador",
      comunidadNombre: c.comunidad_nombre,
      featuresSinUso: getModulosParaComunidad(c.features_sin_uso as Feature[]).map((m) => ({
        nombre: m.nombre_modulo,
        url_academia: m.url_academia,
      })),
      ejecutivoEmail: c.ejecutivo_email ?? undefined,
    }));

    const resultados = await enviarCampana(hubspotPayloads);
    const enviados = resultados.filter((r) => r.exito).length;
    const errores = resultados.filter((r) => !r.exito).length;

    await supabase
      .schema("adopcion_inteligente")
      .from("campanas")
      .update({
        estado: errores === comunidades.length ? "error" : "enviada",
        total_enviados: enviados,
        total_errores: errores,
        sent_at: new Date().toISOString(),
      })
      .eq("id", campana.id);

    const fechaEnvio = new Date().toISOString().split("T")[0];
    if (comunidades.length > 0) {
      await supabase
        .schema("adopcion_inteligente")
        .from("atribucion")
        .insert(comunidades.map((c) => ({
          campana_id: campana.id,
          comunidad_id: c.comunidad_id,
          admin_email: c.ejecutivo_email ?? `admin@${c.comunidad_id}.cl`,
          score_pre: c.score_total,
          features_notificadas: c.features_sin_uso,
          fecha_envio: fechaEnvio,
          ventana_dias: 7,
          medicion_completa: false,
        })));
    }

    return NextResponse.json({ campana_id: campana.id, total_destinatarios: comunidades.length, total_enviados: enviados, total_errores: errores });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error interno";
    console.error("[adopcion/campana POST]", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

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

    const { data, error } = await supabase
      .schema("adopcion_inteligente")
      .from("campanas")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) throw error;
    return NextResponse.json({ campanas: data ?? [] });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error" }, { status: 500 });
  }
}
