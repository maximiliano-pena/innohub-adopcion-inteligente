import crypto from "crypto";

const SCOPES = "https://www.googleapis.com/auth/generative-language";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";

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
      scope: SCOPES,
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

/**
 * Returns a valid Google OAuth2 access token for calling Gemini API.
 * Caches the token and refreshes 5 minutes before expiry.
 */
export async function getGeminiToken(): Promise<string> {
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
    throw new Error(`Failed to get Google token: ${err}`);
  }

  const data = await res.json();
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 300) * 1000,
  };

  return cachedToken.token;
}

/**
 * Call Gemini API via Generative Language API. Returns the text response.
 *
 * @param prompt - The user prompt
 * @param options - Optional: model, systemInstruction, maxTokens, history
 *
 * @example
 * const answer = await callGemini("Resumeme este texto");
 * const answer = await callGemini("Analiza", {
 *   systemInstruction: "Eres un analista",
 *   model: "gemini-2.5-flash-lite",
 * });
 */
export async function callGemini(
  prompt: string,
  options?: {
    model?: string;
    systemInstruction?: string;
    maxOutputTokens?: number;
    history?: { role: "user" | "model"; content: string }[];
  }
): Promise<string> {
  const token = await getGeminiToken();
  const model = options?.model || "gemini-2.5-flash-lite";

  const contents = [
    ...(options?.history || []).map((h) => ({
      role: h.role,
      parts: [{ text: h.content }],
    })),
    { role: "user", parts: [{ text: prompt }] },
  ];

  const body: Record<string, unknown> = {
    contents,
    generationConfig: {
      maxOutputTokens: options?.maxOutputTokens || 1024,
    },
  };

  if (options?.systemInstruction) {
    body.system_instruction = {
      parts: [{ text: options.systemInstruction }],
    };
  }

  const url = `${GEMINI_BASE}/models/${model}:generateContent`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${err.slice(0, 300)}`);
  }

  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
}
