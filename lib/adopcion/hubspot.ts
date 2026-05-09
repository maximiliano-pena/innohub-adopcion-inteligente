import type { HubSpotEmailPayload } from "./types";

const HUBSPOT_API_BASE = "https://api.hubapi.com";

function getApiKey(): string {
  const key = process.env.HUBSPOT_API_KEY;
  if (!key) throw new Error("HUBSPOT_API_KEY no configurado");
  return key;
}

function getTemplateId(): string {
  const id = process.env.HUBSPOT_EMAIL_TEMPLATE_ID;
  if (!id) throw new Error("HUBSPOT_EMAIL_TEMPLATE_ID no configurado");
  return id;
}

export async function upsertContacto(email: string, nombre: string): Promise<string> {
  const apiKey = getApiKey();
  const [firstName, ...rest] = nombre.split(" ");

  const res = await fetch(`${HUBSPOT_API_BASE}/crm/v3/objects/contacts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ properties: { email, firstname: firstName, lastname: rest.join(" ") } }),
  });

  if (res.status === 409) {
    const search = await fetch(`${HUBSPOT_API_BASE}/crm/v3/objects/contacts/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        filterGroups: [{ filters: [{ propertyName: "email", operator: "EQ", value: email }] }],
        properties: ["id"],
        limit: 1,
      }),
    });
    const data = await search.json();
    if (!data.results?.length) throw new Error(`Contacto no encontrado: ${email}`);
    return data.results[0].id as string;
  }

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`HubSpot upsert error (${res.status}): ${err.slice(0, 300)}`);
  }

  return (await res.json()).id as string;
}

// Envía el email de adopción usando Single Send API.
// Template esperado: "¡Saca más provecho de ComunidadFeliz! Funciones que aún no usas"
// Tokens requeridos en el template: {{contact.firstname}}, {{comunidad_nombre}}, {{features_sin_uso_html}}
export async function enviarEmailAdopcion(payload: HubSpotEmailPayload): Promise<void> {
  const apiKey = getApiKey();
  const templateId = getTemplateId();

  const featuresHtml = payload.featuresSinUso
    .map((f) => `<li><strong>${f.nombre}</strong> — <a href="${f.url_academia}">Ver en Academia →</a></li>`)
    .join("");

  const res = await fetch(`${HUBSPOT_API_BASE}/marketing/v3/transactional/single-email/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      emailId: templateId,
      message: { to: payload.contactEmail },
      contactProperties: { firstname: payload.contactFirstName },
      customProperties: {
        comunidad_nombre: payload.comunidadNombre,
        features_sin_uso_html: featuresHtml,
        features_sin_uso_count: String(payload.featuresSinUso.length),
        ejecutivo_email: payload.ejecutivoEmail ?? "",
      },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`HubSpot email error (${res.status}): ${err.slice(0, 300)}`);
  }
}

export interface EnvioResult {
  email: string;
  exito: boolean;
  error?: string;
}

// Envío masivo en batches de 10 respetando el rate limit de HubSpot (~100 req/10s).
export async function enviarCampana(destinatarios: HubSpotEmailPayload[]): Promise<EnvioResult[]> {
  const results: EnvioResult[] = [];
  const BATCH = 10;

  for (let i = 0; i < destinatarios.length; i += BATCH) {
    const batch = destinatarios.slice(i, i + BATCH);
    const settled = await Promise.allSettled(batch.map((d) => enviarEmailAdopcion(d)));

    for (let j = 0; j < batch.length; j++) {
      const r = settled[j];
      results.push({
        email: batch[j].contactEmail,
        exito: r.status === "fulfilled",
        error: r.status === "rejected" ? String(r.reason) : undefined,
      });
    }

    if (i + BATCH < destinatarios.length) {
      await new Promise((r) => setTimeout(r, 1100));
    }
  }

  return results;
}
