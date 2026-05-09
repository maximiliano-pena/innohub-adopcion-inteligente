import { NextRequest, NextResponse } from "next/server";
import { callGemini } from "@/lib/gemini";

const NARRATIVE_PROMPT = `Eres analista senior de ComunidadFeliz. Con los datos entregados, responde SOLO con JSON válido (sin markdown):
{
  "retencion_inicial_pct": "XX,XX%",
  "retencion_inicial_meses": "Mes a Mes (ej: Febrero a Abril)",
  "retencion_graduados_pct": "XX,XX%",
  "retencion_graduados_meses": "Mes a Mes (ej: Noviembre a Febrero)",
  "ces_pct": "XX,X%",
  "satisfaccion_pct": "XX,X%",
  "primera_resp": "X Horas",
  "cierre": "X,X Días",
  "desafios": "bullet 1\nbullet 2\nbullet 3"
}
Para meses de retención: infiere del período de los datos (inicial = mes anterior al actual, graduados = 2 meses antes).
Para desafios: 2-3 bullets concretos basados en datos (volumen, peligro, fracasadas). Sin símbolo •, solo texto por línea.`;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { rawData, today } = body;

    if (!rawData) {
      return NextResponse.json({ error: "rawData requerido" }, { status: 400 });
    }

    const prompt = `Fecha: ${today}\nDatos:\n${JSON.stringify(rawData, null, 2)}`;
    const text = await callGemini(`${NARRATIVE_PROMPT}\n\n${prompt}`);

    const parsed = JSON.parse(text.replace(/```json|```/g, "").trim());
    return NextResponse.json(parsed);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error desconocido";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
