"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FEATURE_LABELS } from "@/lib/adopcion/types";
import type { Campana, Feature, CreateCampanaPayload } from "@/lib/adopcion/types";

const FEATURE_KEYS = Object.keys(FEATURE_LABELS) as Feature[];

function EstadoBadge({ estado }: { estado: Campana["estado"] }) {
  const map = {
    borrador: { label: "Borrador", bg: "#f2f3f4", text: "#4c516d" },
    enviada:  { label: "Enviada",  bg: "#f0fdf8", text: "#00A27F" },
    error:    { label: "Error",    bg: "#ffe9ea", text: "#DC4B5C" },
  };
  const s = map[estado];
  return <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: s.bg, color: s.text }}>{s.label}</span>;
}

function NuevaCampanaModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [selected, setSelected] = useState<Feature[]>([]);
  const [preview, setPreview] = useState<{ total: number; muestra: string[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (f: Feature) => {
    setSelected((p) => p.includes(f) ? p.filter((x) => x !== f) : [...p, f]);
    setPreview(null);
  };

  const handlePreview = async () => {
    setLoading(true); setError(null);
    try {
      const res = await fetch("/api/adopcion/campana", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: nombre || "Preview", filtro_features: selected, preview: true } as CreateCampanaPayload),
      });
      const d = await res.json();
      if (d.error) throw new Error(d.error);
      setPreview({ total: d.total_destinatarios, muestra: d.comunidades?.slice(0, 5).map((c: { comunidad_nombre: string }) => c.comunidad_nombre) ?? [] });
    } catch (e) { setError(e instanceof Error ? e.message : "Error"); }
    finally { setLoading(false); }
  };

  const handleEnviar = async () => {
    if (!nombre.trim() || !selected.length) { setError("Completa el nombre y selecciona al menos una funcionalidad."); return; }
    setSending(true); setError(null);
    try {
      const res = await fetch("/api/adopcion/campana", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre, descripcion, filtro_features: selected } as CreateCampanaPayload),
      });
      const d = await res.json();
      if (d.error) throw new Error(d.error);
      onCreated(); onClose();
    } catch (e) { setError(e instanceof Error ? e.message : "Error al enviar"); }
    finally { setSending(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-cf-border">
          <h2 className="text-base font-extrabold text-cf-text-primary">Nueva campaña de adopción</h2>
          <button onClick={onClose} className="text-cf-text-tertiary hover:text-cf-text-primary text-xl">×</button>
        </div>
        <div className="overflow-y-auto flex-1 px-6 py-4 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-cf-text-secondary mb-1">Nombre *</label>
            <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Activación GGCC y Pagos — Mayo 2026"
              className="w-full px-3 py-2 rounded-lg border border-cf-border text-sm focus:outline-none focus:border-cf-green-text" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-cf-text-secondary mb-1">Descripción (opcional)</label>
            <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={2}
              className="w-full px-3 py-2 rounded-lg border border-cf-border text-sm focus:outline-none focus:border-cf-green-text resize-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-cf-text-secondary mb-2">Enviar a comunidades con score 0 en… *</label>
            <div className="grid grid-cols-2 gap-2">
              {FEATURE_KEYS.map((f) => (
                <button key={f} onClick={() => toggle(f)}
                  className={`text-left px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
                    selected.includes(f)
                      ? "border-cf-green-text bg-cf-green-light text-cf-green-text"
                      : "border-cf-border bg-cf-bg-white text-cf-text-secondary hover:border-cf-green-text"
                  }`}>
                  {FEATURE_LABELS[f]}
                </button>
              ))}
            </div>
          </div>
          {selected.length > 0 && (
            <div>
              <button onClick={handlePreview} disabled={loading}
                className="text-xs font-semibold text-cf-blue hover:underline disabled:opacity-50">
                {loading ? "Consultando BigQuery…" : "Vista previa de destinatarios →"}
              </button>
              {preview && (
                <div className="mt-2 p-3 rounded-lg bg-cf-blue-bg text-cf-blue text-sm">
                  <strong>{preview.total} comunidades</strong> recibirán el correo.
                  {preview.muestra.length > 0 && (
                    <p className="text-xs mt-1 text-cf-text-secondary">
                      Ej: {preview.muestra.join(", ")}{preview.total > 5 ? ` y ${preview.total - 5} más…` : ""}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
          {error && <div className="p-3 rounded-lg bg-cf-error-bg text-cf-error text-sm">{error}</div>}
        </div>
        <div className="flex gap-3 px-6 py-4 border-t border-cf-border">
          <button onClick={onClose} className="flex-1 py-2 rounded-lg border border-cf-border text-sm font-semibold text-cf-text-secondary hover:bg-cf-bg-gray">
            Cancelar
          </button>
          <button onClick={handleEnviar} disabled={sending || !nombre.trim() || !selected.length}
            className="flex-1 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ background: "#4CBF8C" }}>
            {sending ? "Enviando…" : "Enviar campaña"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CampanasPage() {
  const [campanas, setCampanas] = useState<Campana[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const fetchCampanas = () => {
    setLoading(true);
    fetch("/api/adopcion/campana").then((r) => r.json()).then((d) => setCampanas(d.campanas ?? [])).finally(() => setLoading(false));
  };

  useEffect(() => { fetchCampanas(); }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/dashboard" className="text-cf-text-tertiary hover:text-cf-green-text text-sm">← Dashboard</Link>
        <span className="text-cf-border">·</span>
        <h1 className="text-xl font-extrabold text-cf-text-primary">Campañas de Email</h1>
        <button onClick={() => setShowModal(true)} className="ml-auto px-4 py-2 rounded-lg text-sm font-semibold text-white" style={{ background: "#4CBF8C" }}>
          + Nueva campaña
        </button>
      </div>

      {loading
        ? <div className="text-center text-cf-text-tertiary text-sm py-12">Cargando…</div>
        : (
          <div className="bg-cf-bg-white rounded-xl border border-cf-border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-cf-border bg-cf-bg-gray">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-cf-text-secondary uppercase tracking-wide">Campaña</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-cf-text-secondary uppercase tracking-wide hidden sm:table-cell">Estado</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-cf-text-secondary uppercase tracking-wide">Enviados</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-cf-text-secondary uppercase tracking-wide hidden md:table-cell">Fecha</th>
                </tr>
              </thead>
              <tbody>
                {campanas.map((c, i) => (
                  <tr key={c.id} className={`border-b border-cf-border last:border-0 ${i % 2 === 0 ? "" : "bg-cf-bg-gray/40"}`}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-cf-text-primary">{c.nombre}</p>
                      {c.descripcion && <p className="text-xs text-cf-text-tertiary">{c.descripcion}</p>}
                      {c.filtro_features?.length && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {c.filtro_features.map((f) => (
                            <span key={f} className="text-[10px] px-1.5 py-0.5 rounded bg-cf-blue-bg text-cf-blue font-medium">{FEATURE_LABELS[f]}</span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center hidden sm:table-cell"><EstadoBadge estado={c.estado} /></td>
                    <td className="px-4 py-3 text-center">
                      <span className="font-semibold text-cf-text-primary">{c.total_enviados}</span>
                      <span className="text-cf-text-tertiary text-xs"> / {c.total_destinatarios}</span>
                      {c.total_errores > 0 && <span className="text-cf-error text-xs ml-1">({c.total_errores} err)</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-cf-text-tertiary hidden md:table-cell">
                      {c.sent_at ? new Date(c.sent_at).toLocaleDateString("es-CL") : new Date(c.created_at).toLocaleDateString("es-CL")}
                    </td>
                  </tr>
                ))}
                {campanas.length === 0 && (
                  <tr><td colSpan={4} className="text-center py-12 text-cf-text-tertiary text-sm">Aún no hay campañas. Crea la primera desde el botón de arriba.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )
      }

      {showModal && <NuevaCampanaModal onClose={() => setShowModal(false)} onCreated={fetchCampanas} />}
    </div>
  );
}
