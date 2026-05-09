"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { KPIsDashboard } from "@/lib/adopcion/types";

function KPICard({
  label, value, meta, unit = "%", color, sublabel, href,
}: {
  label: string; value: number | null; meta: number; unit?: string;
  color: "green" | "blue" | "yellow" | "red"; sublabel?: string; href?: string;
}) {
  const colors = {
    green: { ring: "#4CBF8C", bg: "#f0fdf8", text: "#00A27F" },
    blue:  { ring: "#005FC5", bg: "#eef3fe", text: "#005FC5" },
    yellow:{ ring: "#ffc000", bg: "#fffab9", text: "#a67c00" },
    red:   { ring: "#DC4B5C", bg: "#ffe9ea", text: "#DC4B5C" },
  };
  const c = colors[color];
  const pct = value != null ? Math.min(100, (value / meta) * 100) : 0;
  const onTarget = value != null && value >= meta;

  const inner = (
    <div className="rounded-xl p-5 flex flex-col gap-3 transition-shadow hover:shadow-md"
      style={{ background: c.bg, border: `1.5px solid ${c.ring}20` }}>
      <div className="flex items-start justify-between">
        <span className="text-[13px] font-semibold text-cf-text-secondary uppercase tracking-wider">{label}</span>
        {onTarget && (
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: c.ring, color: "#fff" }}>
            META ✓
          </span>
        )}
      </div>
      <div className="flex items-end gap-2">
        <span className="text-4xl font-extrabold leading-none" style={{ color: c.text }}>
          {value != null ? value : "—"}
        </span>
        <span className="text-xl font-semibold mb-1" style={{ color: c.text }}>{unit}</span>
        <span className="text-[13px] text-cf-text-tertiary mb-1 ml-1">/ meta {meta}{unit}</span>
      </div>
      <div className="h-1.5 rounded-full bg-black/10 overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: c.ring }} />
      </div>
      {sublabel && <span className="text-[12px] text-cf-text-tertiary">{sublabel}</span>}
    </div>
  );

  return href ? <Link href={href} className="block">{inner}</Link> : inner;
}

function StatBadge({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="flex flex-col gap-0.5 text-center p-3 rounded-lg bg-cf-bg-white border border-cf-border">
      <span className="text-[22px] font-extrabold text-cf-text-primary leading-none">{value}</span>
      <span className="text-[12px] font-semibold text-cf-text-secondary">{label}</span>
      {note && <span className="text-[11px] text-cf-text-tertiary">{note}</span>}
    </div>
  );
}

export default function AdopcionDashboard() {
  const [kpis, setKpis] = useState<KPIsDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/adopcion/kpis")
      .then((r) => r.json())
      .then((d) => { if (d.error) throw new Error(d.error); setKpis(d); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center h-64 text-cf-text-tertiary text-sm">Cargando KPIs desde BigQuery…</div>;
  }

  if (error) {
    return (
      <div className="m-6 p-4 rounded-xl bg-cf-error-bg border border-cf-error text-cf-error text-sm">
        <strong>Error al cargar KPIs:</strong> {error}
        <p className="mt-1 text-cf-text-tertiary text-xs">
          Verifica que BQ_PROJECT_ID, BQ_ADOPCION_DATASET y HUB_GOOGLE_SA_CREDENTIALS estén configurados.
        </p>
      </div>
    );
  }

  const k = kpis!;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-8">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-cf-text-primary">Sistema de Adopción Inteligente</h1>
          <p className="text-sm text-cf-text-secondary mt-1">
            Monitoreo de onboarding · Actualizado{" "}
            {new Date(k.ultima_actualizacion).toLocaleString("es-CL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
          </p>
        </div>
        <Link href="/dashboard/campanas" className="px-4 py-2 rounded-lg text-sm font-semibold text-white" style={{ background: "#4CBF8C" }}>
          + Nueva campaña
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatBadge label="Comunidades totales" value={k.total_comunidades} note="en onboarding" />
        <StatBadge label="Con ≥ 80 puntos" value={k.comunidades_gt80} note={`${k.pct_comunidades_80}%`} />
        <StatBadge label="Score promedio" value={k.score_promedio.toFixed(1)} note="meta: 80 pts" />
        <StatBadge label="En riesgo (<40)" value={k.comunidades_en_riesgo} note="score crítico" />
      </div>

      <div>
        <h2 className="text-sm font-bold text-cf-text-secondary uppercase tracking-wider mb-3">KPIs Estratégicos</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <KPICard
            label="Adopción — Comunidades en 80 pts"
            value={k.pct_comunidades_80} meta={100} color="green"
            sublabel={`${k.comunidades_gt80} de ${k.total_comunidades} comunidades alcanzaron el hito`}
            href="/dashboard/comunidades"
          />
          <KPICard
            label="Academia LMS — Uso activo"
            value={k.pct_usa_academia} meta={k.meta_academia} color="blue"
            sublabel={`${k.total_con_academia} de ${k.total_comunidades} comunidades usaron la Academia`}
          />
          <KPICard
            label="Retención — Cartera Inicial"
            value={k.retencion_inicial} meta={k.meta_retencion_inicial}
            color={k.retencion_inicial == null ? "yellow" : k.retencion_inicial >= k.meta_retencion_inicial ? "green" : "red"}
            sublabel="Actualizar desde el reporte semanal"
          />
          <KPICard
            label="Atribución Email — Mejora en 7 días"
            value={k.pct_mejoro_post_email} meta={60} color="blue"
            sublabel={k.total_mediciones_atribucion > 0
              ? `Basado en ${k.total_mediciones_atribucion} mediciones completadas`
              : "Sin mediciones aún — envía tu primera campaña"}
          />
        </div>
      </div>

      <div>
        <h2 className="text-sm font-bold text-cf-text-secondary uppercase tracking-wider mb-3">Acciones Rápidas</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link href="/dashboard/comunidades"
            className="flex items-center gap-3 p-4 rounded-xl bg-cf-bg-white border border-cf-border hover:border-cf-green transition-colors group">
            <span className="text-2xl">🏘️</span>
            <div>
              <p className="text-sm font-semibold text-cf-text-primary group-hover:text-cf-green-text">Ver comunidades</p>
              <p className="text-xs text-cf-text-tertiary">{k.comunidades_en_riesgo} en riesgo · {k.total_comunidades} totales</p>
            </div>
          </Link>
          <Link href="/dashboard/campanas"
            className="flex items-center gap-3 p-4 rounded-xl bg-cf-bg-white border border-cf-border hover:border-cf-green transition-colors group">
            <span className="text-2xl">📧</span>
            <div>
              <p className="text-sm font-semibold text-cf-text-primary group-hover:text-cf-green-text">Campañas enviadas</p>
              <p className="text-xs text-cf-text-tertiary">Historial y atribución</p>
            </div>
          </Link>
          <a href="https://academia.comunidadfeliz.cl" target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-3 p-4 rounded-xl bg-cf-bg-white border border-cf-border hover:border-cf-blue transition-colors group">
            <span className="text-2xl">🎓</span>
            <div>
              <p className="text-sm font-semibold text-cf-text-primary group-hover:text-cf-blue">Academia LMS</p>
              <p className="text-xs text-cf-text-tertiary">Módulos de capacitación</p>
            </div>
          </a>
        </div>
      </div>
    </div>
  );
}
