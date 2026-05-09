export type Etapa = "onboarding" | "graduada";
export type EstadoCampana = "borrador" | "enviada" | "error";
export type EstadoEnvio = "pendiente" | "enviado" | "error";

export const FEATURES = [
  "ggcc",
  "pagos",
  "reservas",
  "visitas",
  "biblioteca",
  "votaciones",
  "comunicados",
] as const;

export type Feature = (typeof FEATURES)[number];

export const FEATURE_LABELS: Record<Feature, string> = {
  ggcc: "Gastos Comunes",
  pagos: "Pagos",
  reservas: "Reservas",
  visitas: "Visitas / Acceso",
  biblioteca: "Biblioteca",
  votaciones: "Votaciones",
  comunicados: "Comunicados",
};

export interface ComunidadAdopcion {
  comunidad_id: string;
  comunidad_nombre: string;
  score_total: number;
  features_sin_uso: Feature[];
  etapa: Etapa;
  ejecutivo_email: string | null;
  usa_academia: boolean;
}

export interface KPIsDashboard {
  pct_comunidades_80: number;
  meta_adopcion: number;
  score_promedio: number;
  total_comunidades: number;
  comunidades_gt80: number;
  comunidades_en_riesgo: number;
  pct_usa_academia: number;
  meta_academia: number;
  total_con_academia: number;
  retencion_inicial: number | null;
  meta_retencion_inicial: number;
  retencion_graduadas: number | null;
  meta_retencion_graduadas: number;
  pct_mejoro_post_email: number | null;
  total_mediciones_atribucion: number;
  ultima_actualizacion: string;
  fecha_snapshot: string;
}

export interface Campana {
  id: string;
  nombre: string;
  descripcion: string | null;
  creada_por: string;
  estado: EstadoCampana;
  total_destinatarios: number;
  total_enviados: number;
  total_errores: number;
  hubspot_batch_id: string | null;
  filtro_features: Feature[] | null;
  filtro_etapa: Etapa;
  created_at: string;
  sent_at: string | null;
}

export interface CreateCampanaPayload {
  nombre: string;
  descripcion?: string;
  filtro_features: Feature[];
  filtro_etapa?: Etapa;
  preview?: boolean;
}

export interface HubSpotEmailPayload {
  contactEmail: string;
  contactFirstName: string;
  comunidadNombre: string;
  featuresSinUso: { nombre: string; url_academia: string }[];
  ejecutivoEmail?: string;
}
