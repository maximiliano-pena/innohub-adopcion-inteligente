"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FEATURE_LABELS } from "@/lib/adopcion/types";
import type { ComunidadAdopcion, Feature } from "@/lib/adopcion/types";

const FEATURE_KEYS = Object.keys(FEATURE_LABELS) as Feature[];

function ScoreBadge({ score }: { score: number }) {
  const c = score >= 80
    ? { bg: "#f0fdf8", text: "#00A27F", border: "#4CBF8C" }
    : score >= 40
    ? { bg: "#fffab9", text: "#a67c00", border: "#ffc000" }
    : { bg: "#ffe9ea", text: "#DC4B5C", border: "#DC4B5C" };

  return (
    <span className="text-xs font-bold px-2 py-0.5 rounded-full"
      style={{ background: c.bg, color: c.text, border: `1px solid ${c.border}` }}>
      {score.toFixed(0)} pts
    </span>
  );
}

export default function ComunidadesPage() {
  const [comunidades, setComunidades] = useState<ComunidadAdopcion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtroFeature, setFiltroFeature] = useState<Feature | "">("");
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    const params = new URLSearchParams({ etapa: "onboarding", min_features: "1" });
    if (filtroFeature) params.set("features", filtroFeature);

    fetch(`/api/adopcion/comunidades?${params}`)
      .then((r) => r.json())
      .then((d) => { if (d.error) throw new Error(d.error); setComunidades(d.comunidades ?? []); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [filtroFeature]);

  const filtradas = comunidades.filter((c) =>
    c.comunidad_nombre.toLowerCase().includes(busqueda.toLowerCase())
  );

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <Link href="/dashboard" className="text-cf-text-tertiary hover:text-cf-green-text text-sm">← Dashboard</Link>
        <span className="text-cf-border">·</span>
        <h1 className="text-xl font-extrabold text-cf-text-primary">Comunidades en Onboarding</h1>
        {!loading && (
          <span className="ml-auto text-xs font-semibold text-cf-text-tertiary bg-cf-bg-white border border-cf-border px-2 py-1 rounded-full">
            {filtradas.length} comunidades
          </span>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <input type="text" placeholder="Buscar comunidad…" value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="flex-1 px-3 py-2 rounded-lg border border-cf-border text-sm bg-cf-bg-white focus:outline-none focus:border-cf-green-text" />
        <select value={filtroFeature} onChange={(e) => setFiltroFeature(e.target.value as Feature | "")}
          className="px-3 py-2 rounded-lg border border-cf-border text-sm bg-cf-bg-white focus:outline-none focus:border-cf-green-text">
          <option value="">Todas las funcionalidades</option>
          {FEATURE_KEYS.map((f) => (
            <option key={f} value={f}>Sin usar: {FEATURE_LABELS[f]}</option>
          ))}
        </select>
      </div>

      {loading && <div className="text-center text-cf-text-tertiary text-sm py-12">Consultando BigQuery…</div>}
      {error && <div className="p-4 rounded-xl bg-cf-error-bg border border-cf-error text-cf-error text-sm">{error}</div>}

      {!loading && !error && (
        <div className="bg-cf-bg-white rounded-xl border border-cf-border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-cf-border bg-cf-bg-gray">
                <th className="text-left px-4 py-3 font-semibold text-cf-text-secondary text-xs uppercase tracking-wide">Comunidad</th>
                <th className="text-center px-4 py-3 font-semibold text-cf-text-secondary text-xs uppercase tracking-wide">Score</th>
                <th className="text-left px-4 py-3 font-semibold text-cf-text-secondary text-xs uppercase tracking-wide hidden md:table-cell">Funciones sin uso</th>
                <th className="text-center px-4 py-3 font-semibold text-cf-text-secondary text-xs uppercase tracking-wide hidden sm:table-cell">Academia</th>
              </tr>
            </thead>
            <tbody>
              {filtradas.map((c, i) => (
                <tr key={c.comunidad_id} className={`border-b border-cf-border last:border-0 ${i % 2 === 0 ? "" : "bg-cf-bg-gray/40"}`}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-cf-text-primary">{c.comunidad_nombre}</p>
                    {c.ejecutivo_email && <p className="text-xs text-cf-text-tertiary">{c.ejecutivo_email}</p>}
                  </td>
                  <td className="px-4 py-3 text-center"><ScoreBadge score={c.score_total} /></td>
                  <td className="px-4 py-3 hidden md:table-cell">
                    <div className="flex flex-wrap gap-1">
                      {c.features_sin_uso.map((f) => (
                        <span key={f} className="text-[11px] px-1.5 py-0.5 rounded bg-cf-error-bg text-cf-error font-medium">
                          {FEATURE_LABELS[f]}
                        </span>
                      ))}
                      {c.features_sin_uso.length === 0 && <span className="text-xs text-cf-text-tertiary">Todas activas ✓</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center hidden sm:table-cell">
                    {c.usa_academia
                      ? <span className="text-cf-green-text text-xs font-semibold">✓ Usa</span>
                      : <span className="text-cf-text-tertiary text-xs">No usa</span>}
                  </td>
                </tr>
              ))}
              {filtradas.length === 0 && (
                <tr><td colSpan={4} className="text-center py-12 text-cf-text-tertiary text-sm">No se encontraron comunidades con los filtros seleccionados.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {!loading && filtradas.length > 0 && (
        <div className="flex justify-end">
          <Link href="/dashboard/campanas" className="px-4 py-2 rounded-lg text-sm font-semibold text-white" style={{ background: "#4CBF8C" }}>
            Crear campaña para estas {filtradas.length} comunidades →
          </Link>
        </div>
      )}
    </div>
  );
}
