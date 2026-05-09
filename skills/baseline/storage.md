# Storage — Buckets de almacenamiento

## Como funciona

Los proyectos del Hub pueden declarar buckets de almacenamiento en Supabase Storage. Los buckets se declaran en `migrations/storage.json` y se crean automaticamente en el deploy o manualmente desde el admin del proyecto.

## Declarar buckets

Edita `migrations/storage.json` con la lista de buckets que necesita tu proyecto:

```json
[
  { "name": "fotos", "public": true },
  { "name": "documentos", "public": false },
  { "name": "avatars", "public": true }
]
```

Cada bucket tiene:

- `name` — nombre unico del bucket (sin espacios ni caracteres especiales)
- `public` — si es `true`, los archivos son accesibles sin autenticacion via URL directa. Si es `false`, requieren un token firmado.

## Cuando se crean

1. **En deploy:** el Hub lee `migrations/storage.json` del repo y crea los buckets automaticamente
2. **Manual:** boton "Activar storage" en la pagina de admin del proyecto en el Hub

Si un bucket ya existe, se ignora (no se duplica ni se modifica).

## Como subir archivos

```typescript
import { createClient } from "@/lib/supabase/server";

const supabase = await createClient();

const { data, error } = await supabase.storage
  .from("fotos")
  .upload("ruta/archivo.jpg", file, {
    contentType: "image/jpeg",
  });
```

## Como leer archivos

```typescript
// Bucket publico — URL directa
const { data } = supabase.storage
  .from("fotos")
  .getPublicUrl("ruta/archivo.jpg");
// data.publicUrl = "https://xxx.supabase.co/storage/v1/object/public/fotos/ruta/archivo.jpg"

// Bucket privado — URL firmada (expira)
const { data } = await supabase.storage
  .from("documentos")
  .createSignedUrl("ruta/doc.pdf", 3600); // 1 hora
```

## Reglas

- Declara TODOS los buckets en `migrations/storage.json`
- El Hub no borra buckets — si sacas uno del JSON, sigue existiendo en Supabase
- Los nombres deben ser unicos dentro del proyecto Supabase (compartido)
- Usa prefijos con el slug del proyecto para evitar colisiones (ej: `mi-proyecto-fotos`)
- Para buckets publicos, cualquiera puede leer los archivos si conoce la URL
- Para buckets privados, se necesita un token firmado o autenticacion
