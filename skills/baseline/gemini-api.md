# Gemini API — Guia de uso

## Como funciona

El Hub inyecta `HUB_GOOGLE_SA_CREDENTIALS` (JSON de una Google Service Account) en cada deploy. Esta es una credencial compartida — todos los proyectos usan la misma SA.

El helper `lib/gemini.ts` se encarga de:

1. Leer las credenciales de la SA desde la env var
2. Firmar un JWT con la private key de la SA
3. Intercambiar el JWT por un access token de Google OAuth2
4. Llamar a la Generative Language API con el token

## Tokens expiran en 1 hora

Los access tokens de Google duran **exactamente 1 hora**. El helper cachea el token y lo refresca automaticamente 5 minutos antes de que expire. No necesitas manejar la expiracion manualmente.

Si necesitas persistencia entre requests (ej: un cron que corre cada 5 min), el cache en memoria funciona bien mientras el proceso siga vivo. Si el proceso se reinicia, el helper genera un token nuevo automaticamente.

## Uso basico

```typescript
import { callGemini } from "@/lib/gemini";

// Llamada simple
const respuesta = await callGemini("Resumeme este texto en 3 puntos");

// Con system instruction
const analisis = await callGemini("Analiza estos datos", {
  systemInstruction: "Eres un analista de datos de ComunidadFeliz",
  maxOutputTokens: 2048,
});

// Con historial de conversacion
const respuesta = await callGemini("Y que mas puedes decirme?", {
  history: [
    { role: "user", content: "Que es ComunidadFeliz?" },
    { role: "model", content: "ComunidadFeliz es una plataforma..." },
  ],
});

// Con modelo especifico
const rapido = await callGemini("Clasifica este texto", {
  model: "gemini-2.5-flash-lite", // default
});
```

## Modelos disponibles

| Modelo                  | Uso recomendado                                                          |
| ----------------------- | ------------------------------------------------------------------------ |
| `gemini-2.5-flash-lite` | Default. Rapido y barato. Bueno para clasificacion, extraccion, resumen. |
| `gemini-2.0-flash`      | Mas capaz. Para tareas complejas, analisis detallado.                    |
| `gemini-2.5-flash-lite` | Ultimo modelo lite. Balance entre velocidad y calidad.                   |
| `gemini-2.5-flash`      | Ultimo modelo full. Para tareas que requieren maxima calidad.            |

## Reglas

- **NUNCA** uses API keys de otros proveedores (Anthropic, OpenAI, etc.)
- **NUNCA** llames directamente a `generativelanguage.googleapis.com` — usa `callGemini()`
- **NUNCA** hardcodees API keys en el codigo
- **NUNCA** intentes cambiar o sobreescribir `HUB_GOOGLE_SA_CREDENTIALS`
- Si necesitas otra API key de IA, solicita aprobacion formal
- Los tests (`hub-compliance.test.ts`) fallan si se detecta uso incorrecto
