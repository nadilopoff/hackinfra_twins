"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CompareSimulationResponse, SimulationRequest } from "@/lib/contract";
import {
  compare, decodeScenario, encodeScenario, getFicha, getGroundTruth, getNetwork, getSensitivity, getSequence, loadPresetRequests, loadStatic,
  type DataSource, type Ficha, type GroundTruth, type NetworkGeoJSON, type SequenceResponse, type Sensitivity,
} from "@/lib/api";
import { buildLocalFicha } from "@/lib/ficha";
import { PRESETS, type PresetKey } from "@/lib/presets";
import { fmt } from "@/lib/format";
import { Controls } from "@/components/Controls";
import { SplitMap } from "@/components/SplitMap";
import { KpiGrid } from "@/components/KpiGrid";
import { SpillbackPanel } from "@/components/SpillbackPanel";
import { PaybackChart } from "@/components/PaybackChart";
import { CostPanel } from "@/components/CostPanel";
import { FichaView } from "@/components/FichaView";
import { OptimizerPanel } from "@/components/OptimizerPanel";
import { RobustnessPanel } from "@/components/RobustnessPanel";
import { SequenceChart } from "@/components/SequenceChart";
import { Tour, TOUR_STEPS } from "@/components/Tour";
import type { MapScene } from "@/components/SplitMap";
import type { SimulationPhase } from "@/lib/contract";
import { VerifiedPanel } from "@/components/VerifiedPanel";
import { WhatIfBox } from "@/components/WhatIfBox";
import { Chip, Segmented } from "@/components/ui";
import { sameRequest } from "@/lib/scenario";


const DEFAULT_PRESET: PresetKey = "preset3_nudocero_refuerzo";
type Tab = "gemelo" | "ficha";

export default function Home() {
  const [net, setNet] = useState<NetworkGeoJSON | null>(null);
  const [gt, setGt] = useState<GroundTruth | null>(null);
  const [presetReqs, setPresetReqs] = useState<Record<PresetKey, SimulationRequest> | null>(null);
  const [preset, setPreset] = useState<PresetKey | null>(DEFAULT_PRESET);
  const [req, setReq] = useState<SimulationRequest | null>(null);
  const [res, setRes] = useState<CompareSimulationResponse | null>(null);
  const [source, setSource] = useState<DataSource | null>(null);
  const [note, setNote] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("gemelo");
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [fichaLoading, setFichaLoading] = useState(false);
  const [sens, setSens] = useState<Sensitivity | null>(null);
  const [seq, setSeq] = useState<{ data: SequenceResponse; note?: string } | null>(null);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [scene, setScene] = useState<MapScene | null>(null);
  const [spillForce, setSpillForce] = useState<{ key: number; phase: SimulationPhase } | null>(null);
  const [optSignal, setOptSignal] = useState(0);
  const [projector, setProjector] = useState(false);
  const [contrast, setContrast] = useState(false);
  const reqSeq = useRef(0);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const run = useCallback(async (r: SimulationRequest, hint?: PresetKey) => {
    const id = ++reqSeq.current;
    setBusy(true);
    getSequence(r).then((x) => { if (id === reqSeq.current) setSeq({ data: x.data, note: x.note }); }).catch(() => undefined);
    const out = await compare(r, hint);
    if (id !== reqSeq.current) return;
    setRes(out.data);
    setSource(out.source);
    setNote(out.note);
    setBusy(false);
  }, []);

  useEffect(() => {
    getNetwork().then((n) => setNet(n.data));
    getGroundTruth().then((g) => setGt(g.data));
    getSensitivity().then((x) => setSens(x.data)).catch(() => setSens(null));
    const qs = new URLSearchParams(window.location.search);
    if (qs.get("tour") === "1") setTourStep(0);
    const pref = (k: string) => { try { return localStorage.getItem(k) === "1"; } catch { return false; } };
    setProjector(qs.get("proyector") === "1" || pref("nc-projector"));
    setContrast(qs.get("contraste") === "1" || pref("nc-contrast"));
    loadPresetRequests().then((reqs) => {
      setPresetReqs(reqs);
      // ?s=… : escenario compartido por enlace (mismo request → mismo hash reproducible).
      const shared = decodeScenario(new URLSearchParams(window.location.search).get("s") ?? "");
      if (shared) {
        const match = PRESETS.find((p) => sameRequest(reqs[p.key], shared))?.key;
        setPreset(match ?? null);
        setReq(shared);
        run(shared, match);
        return;
      }
      setReq(reqs[DEFAULT_PRESET]);
      run(reqs[DEFAULT_PRESET], DEFAULT_PRESET);
    });
  }, [run]);

  const onPreset = (k: PresetKey) => {
    if (!presetReqs) return;
    if (debounce.current) clearTimeout(debounce.current);
    setPreset(k);
    setReq(presetReqs[k]);
    run(presetReqs[k], k);
  };

  const onChange = (r: SimulationRequest) => {
    setPreset(null);
    setReq(r);
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => run(r), 350);
  };

  /** Carga un request completo (optimizador / ¿qué pasa si…?) y re-simula de inmediato. */
  const applyRequest = (r: SimulationRequest) => {
    if (debounce.current) clearTimeout(debounce.current);
    const match = presetReqs ? PRESETS.find((p) => sameRequest(presetReqs[p.key], r))?.key : undefined;
    setPreset(match ?? null);
    setReq(r);
    run(r, match);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const [copied, setCopied] = useState(false);
  const shareLink = async () => {
    if (!req) return;
    const url = `${window.location.origin}${window.location.pathname}?s=${encodeScenario(req)}`;
    window.history.replaceState(null, "", url);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("Copia este enlace:", url);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Modo proyector / alto contraste: atributos en <html> que activan reglas CSS (globals.css).
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.projector = projector ? "on" : "off";
    el.dataset.contrast = contrast ? "high" : "normal";
    try { localStorage.setItem("nc-projector", projector ? "1" : "0"); localStorage.setItem("nc-contrast", contrast ? "1" : "0"); } catch { /* sin storage */ }
  }, [projector, contrast]);

  // Modo demo de mesa: cada paso carga un estado y lleva la vista al panel que corresponde.
  const presetRef = useRef(preset);
  presetRef.current = preset;
  useEffect(() => {
    if (tourStep === null || !presetReqs) return;
    const st = TOUR_STEPS[tourStep];
    setTab("gemelo");
    if (st.preset && st.preset !== presetRef.current) onPreset(st.preset);
    const k = Date.now();
    if (st.scene) setScene({ key: k, ...st.scene });
    if (st.spill) setSpillForce({ key: k, phase: st.spill });
    if (st.runOptimizer) setOptSignal((n) => n + 1);
    const id = setTimeout(() => {
      document.querySelectorAll(".tour-focus").forEach((e) => e.classList.remove("tour-focus"));
      const el = document.getElementById(st.target);
      el?.classList.add("tour-focus");
      st.alsoFocus?.forEach((x) => document.getElementById(x)?.classList.add("tour-focus"));
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 250);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tourStep, presetReqs]);
  const exitTour = useCallback(() => {
    setTourStep(null);
    setScene(null);
    document.querySelectorAll(".tour-focus").forEach((e) => e.classList.remove("tour-focus"));
  }, []);
  const goStep = useCallback((n: number) => setTourStep(Math.max(0, Math.min(TOUR_STEPS.length - 1, n))), []);

  // Ficha: API /ficha si hay backend; si no, se arma en el navegador desde el compare.
  useEffect(() => {
    if (tab !== "ficha" || !res) return;
    let cancelled = false;
    setFichaLoading(true);
    (async () => {
      let f: Ficha | null = null;
      if (source === "live") {
        try { f = await getFicha(res.request); } catch { f = null; }
      }
      if (!f) {
        const fb = await loadStatic<{ unverifiedAssumptions: string[] }>("/mock/ficha_fallback.json").catch(() => ({ unverifiedAssumptions: [] }));
        f = buildLocalFicha(res, fb.unverifiedAssumptions);
      }
      if (!cancelled) { setFicha(f); setFichaLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [tab, res, source]);

  const presetMeta = PRESETS.find((p) => p.key === preset);

  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-20 border-b border-grid bg-page/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold tracking-tight text-ink">Nudo<span className="text-s1">Cero</span></span>
            <span className="hidden text-xs text-muted 2xl:inline">Gemelo digital · Vespucio Norte / El Cortijo (Conchalí)</span>
          </div>
          <Segmented value={tab} onChange={setTab} options={[{ value: "gemelo", label: "Gemelo digital" }, { value: "ficha", label: "Ficha Breve" }]} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {source === "live" && <Chip tone="good" icon="●">Motor CTM en vivo{res ? ` · ${fmt(res.computeTimeMs)} ms` : ""}</Chip>}
            {source === "offline" && <Chip tone="warning" icon="●">Sin backend<span className="hidden xl:inline"> · resultados precalculados</span></Chip>}
            {source === null && <Chip tone="neutral">Conectando…</Chip>}
            {res && <span className="hidden font-mono text-[10px] text-muted xl:inline" title={res.reproducibleHash}>hash {res.reproducibleHash.slice(0, 10)}</span>}
            <button type="button" onClick={() => (tourStep === null ? setTourStep(0) : exitTour())}
              className="rounded-md bg-s1 px-3 py-1 text-xs font-semibold text-white hover:brightness-110">
              {tourStep === null ? "▶ Demo de mesa" : "Salir del recorrido"}
            </button>
            <button type="button" onClick={() => setProjector((v) => !v)} aria-pressed={projector}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium ${projector ? "border-s1 bg-s1/15 text-ink" : "border-axis text-ink-2 hover:text-ink"}`}>
              Proyector
            </button>
            <button type="button" onClick={() => setContrast((v) => !v)} aria-pressed={contrast}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium ${contrast ? "border-s1 bg-s1/15 text-ink" : "border-axis text-ink-2 hover:text-ink"}`}>
              Alto contraste
            </button>
            <button type="button" onClick={shareLink} disabled={!req}
              title="Copia un enlace que reproduce este escenario exacto (mismo request y semilla → mismo hash)"
              className="rounded-md border border-axis px-3 py-1 text-xs font-medium text-ink hover:border-s1 hover:bg-s1/10">
              {copied ? "✓ Enlace copiado" : <>Copiar enlace<span className="hidden xl:inline"> del escenario</span></>}
            </button>
            {tab === "ficha" && (
              <button type="button" onClick={() => window.print()} className="rounded-md bg-s1 px-3 py-1 text-xs font-semibold text-white hover:brightness-110">
                Imprimir / PDF
              </button>
            )}
          </div>
        </div>
      </header>

      {tab === "ficha" ? (
        <main className="mx-auto max-w-[1600px] px-4 py-6">
          {res ? <FichaView ficha={ficha} res={res} loading={fichaLoading} /> : <p className="text-muted">Cargando…</p>}
        </main>
      ) : (
        <main className={`mx-auto grid max-w-[1600px] grid-cols-1 gap-4 px-4 py-4 ${tourStep === null ? "lg:grid-cols-[300px_1fr]" : "pb-52"}`}>
          <aside className={`no-print ${tourStep === null ? "" : "hidden"} lg:sticky lg:top-[60px] lg:max-h-[calc(100vh-72px)] lg:self-start lg:overflow-y-auto lg:pr-1`}>
            {req ? <Controls req={req} preset={preset} onPreset={onPreset} onChange={onChange} busy={busy} /> : <p className="text-sm text-muted">Cargando escenarios…</p>}
          </aside>

          <div className="flex min-w-0 flex-col gap-4">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-ink">¿El acceso desde Vespucio Norte alivia el nudo o traslada la fila?</h1>
              <p className="text-[13px] text-ink-2">
                {presetMeta ? <><b className="text-ink">{presetMeta.label}.</b> {presetMeta.expect}.</> : "Escenario personalizado."}{" "}
                <span className="text-muted">No elijas una obra, elige una secuencia.</span>
              </p>
            </div>
            <WhatIfBox online={source === "live"} onApply={applyRequest} />
            {note && <div className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-[12px] text-warning">{note}</div>}

            <SplitMap id="sec-map" net={net} res={res} transit={gt?.transit} scene={scene} />

            {res && (
              <>
                <div className="pair-grid grid grid-cols-1 gap-4 2xl:grid-cols-2">
                  <SpillbackPanel id="sec-spill" res={res} force={spillForce} />
                  <PaybackChart id="sec-payback" res={res} />
                </div>
                {seq && <SequenceChart id="sec-seq" data={seq.data} note={seq.note} />}
                {req && <OptimizerPanel id="sec-opt" demand={req.demandProfile} onApply={applyRequest} runSignal={optSignal} />}
                {sens && <RobustnessPanel id="sec-robust" data={sens} />}
                <KpiGrid id="sec-kpi" res={res} />
                <CostPanel id="sec-cost" res={res} gt={gt} />
                {gt && <VerifiedPanel id="sec-verified" gt={gt} />}
              </>
            )}
            <footer className="pb-6 text-[11px] text-muted">
              Motor: Cell Transmission Model multiclase propio (autos + camiones, spillback FIFO, semáforos). Mapa: © OpenStreetMap contributors, © CARTO.
              Los supuestos con <code>verified: false</code> se muestran como tales, nunca como dato duro.
            </footer>
          </div>
        </main>
      )}
      {tourStep !== null && <Tour step={tourStep} res={res} seq={seq?.data ?? null} onStep={goStep} onExit={exitTour} />}
    </div>
  );
}
