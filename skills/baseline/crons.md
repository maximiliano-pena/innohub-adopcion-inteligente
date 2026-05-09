# Crons — Guia de implementacion

## Como funcionan los crons en el Hub

El Innovation Hub tiene un dispatcher central que ejecuta crons de cada proyecto. Tu proyecto NO necesita su propio scheduler — solo declara los endpoints y el Hub los ejecuta segun el schedule.

### Flujo

1. Tu proyecto declara crons en `hub.config.json` campo `crons`
2. El Hub lee esa config y los programa automaticamente
3. Cada N minutos, el dispatcher del Hub hace `GET {tu_url}/api/cron/{nombre}` con header `x-api-key`
4. Tu endpoint ejecuta la logica y retorna `{ success: true/false, message: "..." }`
5. El Hub registra el resultado en `cron_execution_logs`

### Donde se ejecutan

- El dispatcher corre cada 5 minutos en el Hub
- Usa un lookback window de 10 minutos (tolera jitter)
- Dedup: si un cron ya se ejecuto en la ventana, no se repite
- Timeout: 120 segundos por ejecucion
- Auth: `x-api-key` header con `METRICS_API_KEY` (inyectada por el Hub en deploy)

## Paso a paso: agregar un cron

### 1. Crear el job en `lib/jobs/`

```typescript
// lib/jobs/mi-tarea.ts

import { createClient } from "@/lib/supabase/server";

export async function miTarea(): Promise<{
  success: boolean;
  message?: string;
}> {
  try {
    const supabase = await createClient();

    // Tu logica aqui
    // Ejemplo: sincronizar datos, limpiar registros viejos, enviar notificaciones, etc.

    return { success: true, message: "Tarea completada" };
  } catch (error) {
    console.error("Error en mi-tarea:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Error desconocido",
    };
  }
}
```

### 2. Registrar el job en `lib/cron.ts`

```typescript
import { registerCron } from "@/lib/cron";
import { miTarea } from "@/lib/jobs/mi-tarea";

registerCron({
  name: "mi-tarea",
  description: "Descripcion de lo que hace",
  schedule: "*/30 * * * *", // cada 30 minutos
  handler: miTarea,
});
```

**IMPORTANTE:** El import del job debe estar en `lib/cron.ts` para que se registre al iniciar la app. Si no lo importas, el registry queda vacio.

### 3. Declarar en `hub.config.json`

```json
{
  "crons": [
    {
      "endpoint": "/api/cron/mi-tarea",
      "schedule": "*/30 * * * *",
      "description": "Descripcion de lo que hace"
    }
  ]
}
```

**Schedules comunes:**
| Schedule | Significado |
|---|---|
| `*/5 * * * *` | Cada 5 minutos |
| `*/30 * * * *` | Cada 30 minutos |
| `0 * * * *` | Cada hora |
| `0 */6 * * *` | Cada 6 horas |
| `0 8 * * *` | Diario a las 8 UTC |
| `0 8 * * 1-5` | Lunes a viernes a las 8 UTC |

### 4. Habilitar en el Hub

Despues de deployar, el Hub detecta automaticamente los crons declarados en `hub.config.json` y los habilita (`cron_enabled = true`). Puedes togglear on/off desde el admin del proyecto en el Hub sin redeploy.

## Reglas

- **NUNCA** uses `node-cron`, `cron`, `node-schedule` ni ningun scheduler local — el Hub se encarga
- **SIEMPRE** protege el endpoint con `x-api-key` (comparar con `process.env.METRICS_API_KEY`)
- **SIEMPRE** retorna `{ success: boolean, message?: string }` — el Hub loguea esto
- **SIEMPRE** maneja errores con try/catch — un error no capturado causa timeout de 120s
- Los crons deben ser **idempotentes** — si se ejecutan 2 veces seguidas, no debe haber problema
- El `schedule` en `hub.config.json` es lo que el Hub usa. El schedule en `lib/cron.ts` es solo documentacion
- Los crons se ejecutan via GET (no POST) al endpoint `/api/cron/{name}`

## Testing

```bash
# Ejecutar un cron manualmente (local)
curl http://localhost:3000/api/cron/mi-tarea -H "x-api-key: tu-metrics-api-key"

# Listar crons registrados
curl http://localhost:3000/api/cron -H "x-api-key: tu-metrics-api-key"
```

## Ejemplo completo

Ver `lib/jobs/example-cleanup.ts` — ejemplo de un cron que limpia registros viejos.
