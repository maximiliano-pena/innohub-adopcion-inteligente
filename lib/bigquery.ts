import crypto from "crypto";

const BQ_SCOPE = "https://www.googleapis.com/auth/bigquery.readonly";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

let cachedToken: { token: string; expiresAt: number } | null = null;

interface SACredentials {
  client_email: string;
  private_key: string;
  project_id: string;
}

function getCredentials(): SACredentials {
  const raw = process.env.HUB_GOOGLE_SA_CREDENTIALS;
  if (!raw) throw new Error("HUB_GOOGLE_SA_CREDENTIALS not set");
  return JSON.parse(raw);
}

function createJWT(email: string, privateKey: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(
    JSON.stringify({ alg: "RS256", typ: "JWT" })
  ).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      iss: email,
      scope: BQ_SCOPE,
      aud: TOKEN_URL,
      iat: now,
      exp: now + 3600,
    })
  ).toString("base64url");

  const signInput = `${header}.${payload}`;
  const sign = crypto.createSign("RSA-SHA256");
  sign.update(signInput);
  const signature = sign.sign(privateKey, "base64url");

  return `${signInput}.${signature}`;
}

async function getBQToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.token;
  }

  const creds = getCredentials();
  const jwt = createJWT(creds.client_email, creds.private_key);

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`,
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Failed to get BQ token: ${err}`);
  }

  const data = await res.json();
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 300) * 1000,
  };

  return cachedToken.token;
}

export interface BQRow {
  [key: string]: string | null;
}

/**
 * Ejecuta una query en BigQuery y retorna las filas como objetos clave-valor.
 * Usa la SA configurada en HUB_GOOGLE_SA_CREDENTIALS.
 *
 * @param query - SQL estándar de BigQuery
 * @param projectId - GCP Project ID donde se ejecuta el job (billing project)
 * @param timeoutMs - Timeout en ms (default 30s)
 */
export async function queryBigQuery(
  query: string,
  projectId: string,
  timeoutMs = 30000
): Promise<BQRow[]> {
  const token = await getBQToken();

  const url = `https://bigquery.googleapis.com/bigquery/v2/projects/${projectId}/queries`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      query,
      useLegacySql: false,
      timeoutMs,
      maxResults: 10000,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`BigQuery error (${res.status}): ${err.slice(0, 500)}`);
  }

  const data = await res.json();

  if (!data.jobComplete) {
    throw new Error("BigQuery job did not complete within timeout");
  }

  if (!data.rows || data.rows.length === 0) return [];

  const fields: string[] = data.schema.fields.map(
    (f: { name: string }) => f.name
  );

  return data.rows.map((row: { f: { v: string | null }[] }) => {
    const obj: BQRow = {};
    fields.forEach((name, i) => {
      // eslint-disable-next-line security/detect-object-injection
      obj[name] = row.f[i].v;
    });
    return obj;
  });
}
