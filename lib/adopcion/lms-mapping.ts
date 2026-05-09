import type { Feature } from "./types";

export interface LMSModulo {
  feature: Feature;
  nombre_modulo: string;
  descripcion: string;
  url_academia: string;
  url_guia_rapida?: string;
  icono_emoji: string;
}

export const LMS_MAPPING: Record<Feature, LMSModulo> = {
  ggcc: {
    feature: "ggcc",
    nombre_modulo: "Gastos Comunes",
    descripcion: "Aprende a gestionar y enviar estados de cuenta a tus residentes",
    url_academia: "https://academia.comunidadfeliz.cl/modulo/gastos-comunes",
    url_guia_rapida: "https://academia.comunidadfeliz.cl/guia/ggcc-inicio-rapido",
    icono_emoji: "💰",
  },
  pagos: {
    feature: "pagos",
    nombre_modulo: "Pagos en Línea",
    descripcion: "Configura el cobro en línea y reduce la morosidad de tu comunidad",
    url_academia: "https://academia.comunidadfeliz.cl/modulo/pagos",
    url_guia_rapida: "https://academia.comunidadfeliz.cl/guia/pagos-inicio-rapido",
    icono_emoji: "💳",
  },
  reservas: {
    feature: "reservas",
    nombre_modulo: "Reservas de Espacios",
    descripcion: "Gestiona el uso de espacios comunes con reservas en línea",
    url_academia: "https://academia.comunidadfeliz.cl/modulo/reservas",
    url_guia_rapida: "https://academia.comunidadfeliz.cl/guia/reservas-inicio-rapido",
    icono_emoji: "📅",
  },
  visitas: {
    feature: "visitas",
    nombre_modulo: "Control de Acceso y Visitas",
    descripcion: "Registra y gestiona el ingreso de visitas a tu comunidad",
    url_academia: "https://academia.comunidadfeliz.cl/modulo/visitas",
    icono_emoji: "🚪",
  },
  biblioteca: {
    feature: "biblioteca",
    nombre_modulo: "Biblioteca de Documentos",
    descripcion: "Comparte reglamentos, actas y documentos con todos los residentes",
    url_academia: "https://academia.comunidadfeliz.cl/modulo/biblioteca",
    icono_emoji: "📄",
  },
  votaciones: {
    feature: "votaciones",
    nombre_modulo: "Votaciones y Encuestas",
    descripcion: "Realiza consultas y votaciones formales con tu comunidad",
    url_academia: "https://academia.comunidadfeliz.cl/modulo/votaciones",
    icono_emoji: "🗳️",
  },
  comunicados: {
    feature: "comunicados",
    nombre_modulo: "Comunicados y Avisos",
    descripcion: "Mantén informados a todos tus residentes con comunicados oficiales",
    url_academia: "https://academia.comunidadfeliz.cl/modulo/comunicados",
    url_guia_rapida: "https://academia.comunidadfeliz.cl/guia/comunicados-inicio-rapido",
    icono_emoji: "📢",
  },
};

export function getModulosParaComunidad(featuresSinUso: Feature[]): LMSModulo[] {
  return featuresSinUso.map((f) => LMS_MAPPING[f]).filter(Boolean);
}
