# PROHIBIDO: Service Role Key

## Regla absoluta

Los proyectos del Innovation Hub **NUNCA** tienen acceso a la `SUPABASE_SERVICE_ROLE_KEY`. No existe, no se entrega, no se inyecta en el deploy, no esta en el .env.local.

**NO HAY EXCEPCIONES.**

## Por que

La service role key bypasea completamente Row Level Security (RLS). Si un proyecto la tuviera, podria leer y modificar datos de TODOS los proyectos en la base de datos compartida. Esto es inaceptable.

## El camino correcto: RLS permisivo

Si necesitas que una tabla sea accesible sin autenticacion (ej: datos publicos, webhooks, procesos internos), configura politicas RLS permisivas:

```sql
-- Permitir lectura publica (cualquiera puede leer)
CREATE POLICY "public_read" ON mi_schema.mi_tabla
  FOR SELECT USING (true);

-- Permitir insert desde procesos no autenticados (webhooks, crons)
CREATE POLICY "anon_insert" ON mi_schema.mi_tabla
  FOR INSERT TO anon WITH CHECK (true);

-- Permitir todo para usuarios autenticados
CREATE POLICY "auth_all" ON mi_schema.mi_tabla
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
```

## Que usar en vez de service role

| Necesito...                | Solucion                                                  |
| -------------------------- | --------------------------------------------------------- |
| Leer datos sin login       | RLS con `USING (true)` para `anon`                        |
| Insertar desde webhook     | RLS con `WITH CHECK (true)` para `anon`                   |
| Operaciones admin          | RLS con check de email/role del usuario autenticado       |
| Acceso total para el owner | RLS con `USING (auth.jwt() ->> 'email' = 'owner@cf.cl')`  |
| Cron interno               | El Hub ejecuta crons con `x-api-key`, no con service role |

## Si ves `createServiceRoleClient` en el codigo

**ELIMINALO.** Reemplazalo por `createClient()` (cliente normal con anon key) y ajusta las politicas RLS para permitir lo que necesitas.

## Resumen

- **NUNCA** `SUPABASE_SERVICE_ROLE_KEY`
- **NUNCA** `createServiceRoleClient()`
- **SIEMPRE** RLS con politicas adecuadas
- **SIEMPRE** `createClient()` con la anon key
