import { NextResponse } from "next/server";

export async function GET() {
  try {
    const creds = process.env.HUB_GOOGLE_SA_CREDENTIALS;
    if (!creds) {
      return NextResponse.json(
        { error: "HUB_GOOGLE_SA_CREDENTIALS no configurado" },
        { status: 500 }
      );
    }
    const parsed = JSON.parse(creds);
    return NextResponse.json({ email: parsed.client_email });
  } catch {
    return NextResponse.json(
      { error: "No se pudo leer las credenciales" },
      { status: 500 }
    );
  }
}
