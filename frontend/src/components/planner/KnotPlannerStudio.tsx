"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Crosshair,
  Download,
  FileText,
  Gauge,
  GitBranch,
  Layers,
  Loader2,
  MapPin,
  Moon,
  Play,
  ShieldCheck,
  Sliders,
  Sun,
} from "lucide-react";
import { Nud0Logo } from "@/components/Nud0Logo";
import { CsvDropzone } from "@/components/planner/CsvDropzone";
import { SequenceCurveSvg } from "@/components/planner/SequenceCurveSvg";
import type { CustomBboxSelection } from "@/components/planner/KnotBboxPickerModal";
import {
  calibrateKnotApi,
  fetchKnotNetworkGeoJson,
  fetchKnotTemplates,
  generateKnotFichaApi,
  optimizeKnotApi,
  sensitivityKnotApi,
  sequenceKnotApi,
  simulateKnotApi,
} from "@/lib/knotsApi";
import type {
  KnotCalibrateResponse,
  KnotFichaResponse,
  KnotNetworkGeoJson,
  KnotOptimizeResponse,
  KnotSensitivityResponse,
  KnotSequenceResponse,
  KnotSimulateResponse,
  KnotSpec,
  KnotTemplate,
} from "@/types/knots";

const KnotNetworkPreviewMap = dynamic(
  () => import("@/components/planner/KnotNetworkPreviewMap").then((m) => m.KnotNetworkPreviewMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[300px] items-center justify-center rounded-xl border border-[var(--hairline-mid)] bg-[var(--map-well)] font-mono text-[12px] text-[var(--ink-muted)] sm:h-[340px]">
        Cargando mapa OSM del nudo...
      </div>
    ),
  },
);

const KnotBboxPickerModal = dynamic(
  () => import("@/components/planner/KnotBboxPickerModal").then((m) => m.KnotBboxPickerModal),
  { ssr: false },
);

type StepId = 1 | 2 | 3 | 4 | 5;

const STEPS: Array<{ id: StepId; label: string; short: string }> = [
  { id: 1, label: "1. Nudo y red OSM", short: "Nudo" },
  { id: 2, label: "2. Calibración GEH", short: "GEH" },
  { id: 3, label: "3. Obras y simulación", short: "Obras" },
  { id: 4, label: "4. Pareto y secuencia", short: "Pareto" },
  { id: 5, label: "5. Ficha IMIV / SECTRA", short: "Ficha" },
];

const SAMPLE_AFOROS_CSV = `arco;flujo_veh_h;pct_pesados
e0015;1850;8
e0012;1620;8
e0047;640;10`;

const SAMPLE_GTFS_CSV = `paradero;nombre;lon;lat;buses_h;recorridos
PB_EX1;Paradero Referencia;-70.7013;-33.2855;18;B15|C22`;

function fmt(n: number, dec = 1): string {
  return n.toLocaleString("es-CL", { minimumFractionDigits: dec, maximumFractionDigits: dec });
}

export function KnotPlannerStudio() {
  const [step, setStep] = useState<StepId>(1);
  const [templates, setTemplates] = useState<KnotTemplate[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [spec, setSpec] = useState<KnotSpec | null>(null);
  const [selectedInterventions, setSelectedInterventions] = useState<string[]>([]);
  const [useReinforcement, setUseReinforcement] = useState(true);

  const [aforosCsv, setAforosCsv] = useState(SAMPLE_AFOROS_CSV);
  const [gtfsCsv, setGtfsCsv] = useState("");
  const [maxBudgetMClp, setMaxBudgetMClp] = useState<string>("");

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [simResult, setSimResult] = useState<KnotSimulateResponse | null>(null);
  const [networkGeoJson, setNetworkGeoJson] = useState<KnotNetworkGeoJson | null>(null);
  const [calResult, setCalResult] = useState<KnotCalibrateResponse | null>(null);
  const [optResult, setOptResult] = useState<KnotOptimizeResponse | null>(null);
  const [seqResult, setSeqResult] = useState<KnotSequenceResponse | null>(null);
  const [sensResult, setSensResult] = useState<KnotSensitivityResponse | null>(null);
  const [fichaResult, setFichaResult] = useState<KnotFichaResponse | null>(null);
  const [copiedMd, setCopiedMd] = useState(false);
  const [bboxPickerOpen, setBboxPickerOpen] = useState(false);
  const [projectorMode, setProjectorMode] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    if (projectorMode) {
      html.setAttribute("data-projector", "true");
    } else {
      html.removeAttribute("data-projector");
    }
    return () => {
      html.removeAttribute("data-projector");
    };
  }, [projectorMode]);

  useEffect(() => {
    let active = true;
    setLoadingTemplates(true);
    fetchKnotTemplates()
      .then((list) => {
        if (!active) return;
        setTemplates(list);
        if (list.length > 0) {
          const initial = { ...list[0].spec, horizonSec: Math.min(list[0].spec.horizonSec, 1800) };
          setSpec(initial);
          setSelectedInterventions(initial.interventions.slice(0, 1).map((i) => i.id));
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : "No se pudieron cargar las plantillas del backend.");
      })
      .finally(() => {
        if (active) setLoadingTemplates(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const specId = spec?.id ?? "";
  const specOsmPath = spec?.osmPath ?? "";
  const specBboxKey = spec?.bbox ? spec.bbox.join(",") : "";

  useEffect(() => {
    if (!spec) {
      setNetworkGeoJson(null);
      return;
    }
    let active = true;
    fetchKnotNetworkGeoJson(spec)
      .then((fc) => {
        if (active) setNetworkGeoJson(fc);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setNetworkGeoJson(null);
        setErrorMsg(err instanceof Error ? err.message : "No se pudo cargar la red OSM del nudo.");
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specId, specOsmPath, specBboxKey]);

  const calibrationBadge = useMemo(() => {
    if (!spec) return "Sin nudo";
    if (spec.calibrationLevel === "calibrated") return "Calibrado SECTRA (GEH < 5)";
    if (spec.calibrationLevel === "semi_calibrated") return "Semi-calibrado";
    return "Exploratorio (sin aforos)";
  }, [spec]);

  function handleSelectTemplate(tpl: KnotTemplate) {
    const nextSpec: KnotSpec = {
      ...tpl.spec,
      horizonSec: Math.min(tpl.spec.horizonSec, 1800),
    };
    setSpec(nextSpec);
    setSelectedInterventions(nextSpec.interventions.slice(0, 1).map((i) => i.id));
    setSimResult(null);
    setCalResult(null);
    setOptResult(null);
    setSeqResult(null);
    setSensResult(null);
    setFichaResult(null);
    setErrorMsg(null);
  }

  function handleConfirmCustomBbox(selection: CustomBboxSelection) {
    const slugId =
      selection.name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "nudo-custom";
    const customSpec: KnotSpec = {
      schemaVersion: "2.0",
      id: slugId,
      name: selection.name,
      bbox: selection.bbox,
      osmPath: null,
      dtSec: 5.0,
      seed: 42,
      horizonSec: 900,
      horizonMonths: 24,
      calibrationLevel: "exploratory",
      network: { continueBonus: 2.0, borderLengthM: 200 },
      demandPeriods: [
        {
          id: "am_peak",
          hoursPerDay: 3.0,
          workingDaysPerMonth: 22,
          sourceVc: 0.85,
          truckShare: 0.08,
          maxInternalVc: 1.0,
          sourceOverrides: [],
        },
      ],
      pole: null,
      audit: { defaultQueueThresholdM: 300 },
      constructionStages: [],
      interventions: [
        {
          id: "semaforos_adaptativos",
          name: "Semáforos adaptativos (sin cierre de pistas)",
          actions: [{ type: "adaptive_signals" }],
          requiresRoadWorks: false,
          implementationMonths: 2.0,
          dependencies: [],
          conflictsWith: [],
        },
      ],
      signalPlans: [],
    };
    setBboxPickerOpen(false);
    setSpec(customSpec);
    setSelectedInterventions(["semaforos_adaptativos"]);
    setSimResult(null);
    setCalResult(null);
    setOptResult(null);
    setSeqResult(null);
    setSensResult(null);
    setFichaResult(null);
    setErrorMsg(null);
  }

  function toggleIntervention(id: string) {
    setSelectedInterventions((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function runAction(label: string, fn: () => Promise<void>) {
    setErrorMsg(null);
    setBusyAction(label);
    try {
      await fn();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Error ejecutando la consulta en el motor CTM.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCalibrate() {
    if (!spec) return;
    await runAction("Calibrando flujos CTM contra aforos (GEH)...", async () => {
      const res = await calibrateKnotApi(spec, aforosCsv, 20);
      setCalResult(res);
      setSpec(res.calibratedSpec);
    });
  }

  async function handleSimulate() {
    if (!spec) return;
    await runAction("Simulando fases CTM (base, obras y post-obra)...", async () => {
      const res = await simulateKnotApi(spec, selectedInterventions, useReinforcement);
      setSimResult(res);
    });
  }

  async function handleOptimizeAndSequence() {
    if (!spec) return;
    await runAction("Calculando frente de Pareto anti-spillback y secuencias...", async () => {
      const budget = maxBudgetMClp.trim() ? Number(maxBudgetMClp) : null;
      const [opt, seq] = await Promise.all([
        optimizeKnotApi(spec, Number.isFinite(budget) ? budget : null),
        sequenceKnotApi(spec, useReinforcement),
      ]);
      setOptResult(opt);
      setSeqResult(seq);
    });
  }

  async function handleSensitivity() {
    if (!spec) return;
    await runAction("Ejecutando barrido de estabilidad (semillas + demanda)...", async () => {
      const sens = await sensitivityKnotApi(spec, selectedInterventions);
      setSensResult(sens);
    });
  }

  async function handleGenerateFicha() {
    if (!spec) return;
    await runAction("Compilando Ficha Técnica IMIV/SECTRA...", async () => {
      const ficha = await generateKnotFichaApi({
        spec,
        selectedInterventions,
        useReinforcement,
        includeOptimization: true,
        includeSequence: true,
        gtfsCsvText: gtfsCsv,
      });
      setFichaResult(ficha);
    });
  }

  function handleDownloadMarkdown() {
    if (!fichaResult) return;
    const blob = new Blob([fichaResult.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ficha-imiv-${fichaResult.knotId}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCopyMarkdown() {
    if (!fichaResult) return;
    try {
      await navigator.clipboard.writeText(fichaResult.markdown);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      setErrorMsg("No se pudo copiar al portapapeles; usa el botón de descarga .md.");
    }
  }

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
      {/* Sticky header */}
      <header className="glass-chrome sticky top-0 z-40 border-b border-[var(--hairline)]">
        <div className="nud0-container flex min-h-[58px] items-center justify-between gap-4 py-2">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-3 py-1.5 text-[12px] font-medium text-[var(--ink-body)] transition-colors hover:text-[var(--ink)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>El Cortijo</span>
            </Link>
            <Nud0Logo tone={projectorMode ? "light" : "dark"} size="sm" />
            <span className="hidden border-l border-[var(--hairline-mid)] pl-3 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)] sm:inline">
              Planificador Multi-Nudo IMIV · Ley 20.958
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setProjectorMode((p) => !p)}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                projectorMode
                  ? "border-[var(--indigo-light)] bg-[var(--indigo)] text-white"
                  : "border-[var(--hairline-mid)] bg-[var(--side-lane)] text-[var(--ink-body)] hover:text-[var(--ink)]"
              }`}
              title="Modo proyector / tema claro"
              aria-label={projectorMode ? "Cambiar a tema oscuro" : "Modo proyector / tema claro"}
            >
              {projectorMode ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
            </button>
            <span
              className={`rounded-full border px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.04em] ${
                spec?.calibrationLevel === "calibrated"
                  ? "border-[rgb(var(--green-rgb)/0.5)] bg-[rgb(var(--green-rgb)/0.12)] text-[var(--green)]"
                  : "border-[rgb(var(--amber-rgb)/0.45)] bg-[rgb(var(--amber-rgb)/0.12)] text-[var(--amber)]"
              }`}
            >
              {calibrationBadge}
            </span>
          </div>
        </div>
      </header>

      <main className="nud0-container py-8">
        {/* Title + Stepper */}
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--indigo-light)]">
              Knot Studio · Motor CTM v2
            </p>
            <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.02em] text-[var(--ink)] sm:text-[32px]">
              Planificador vial multi-nudo
            </h1>
            <p className="mt-1 max-w-2xl text-[14px] text-[var(--ink-body)]">
              Evalúa cualquier intersección o corredor vial con restricciones OSM, calibración inversa GEH (estándar
              SECTRA/IMIV), frente de Pareto sin traslado de fila y Ficha Técnica exportable.
            </p>
          </div>
        </div>

        <nav
          aria-label="Pasos del planificador"
          className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-5"
        >
          {STEPS.map((s) => {
            const active = step === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`rounded-xl border px-3 py-2.5 text-left transition-all ${
                  active
                    ? "border-[var(--indigo-light)] bg-[rgb(var(--indigo-rgb)/0.16)] text-[var(--ink)]"
                    : "border-[var(--hairline)] bg-[var(--side-lane)] text-[var(--ink-body)] hover:border-[var(--hairline-strong)]"
                }`}
              >
                <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                  Paso {s.id}
                </div>
                <div className="mt-0.5 text-[13px] font-medium">{s.short}</div>
              </button>
            );
          })}
        </nav>

        {/* Global status / error banner */}
        {busyAction && (
          <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-[rgb(var(--indigo-rgb)/0.5)] bg-[rgb(var(--indigo-rgb)/0.12)] px-4 py-3 text-[13px] text-[var(--indigo-bright)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{busyAction}</span>
          </div>
        )}
        {errorMsg && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[rgb(var(--vermilion-rgb)/0.5)] bg-[rgb(var(--vermilion-rgb)/0.12)] px-4 py-3 text-[13px] text-[var(--vermilion)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Loading state */}
        {loadingTemplates ? (
          <div className="flex items-center gap-3 rounded-2xl border border-[var(--hairline)] bg-[var(--side-lane)] p-8 text-[14px] text-[var(--ink-body)]">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--indigo-light)]" />
            <span>Cargando nudos reales desde `/api/knots/templates`...</span>
          </div>
        ) : !spec ? (
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--side-lane)] p-8 text-[14px] text-[var(--ink-body)]">
            No se pudo inicializar un nudo. Verifica que el backend FastAPI esté corriendo (`uvicorn backend.app.main:app --port 8000`).
          </div>
        ) : (
          <div className="space-y-6">
            {/* STEP 1: Nudo y red OSM */}
            {step === 1 && (
              <section className="rounded-2xl border border-[var(--hairline)] bg-[var(--side-lane)] p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[var(--indigo-light)]" />
                    <h2 className="text-[18px] font-semibold">1. Seleccionar nudo real o encuadrar cualquier zona de Chile</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBboxPickerOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--indigo-light)] bg-[rgb(var(--indigo-rgb)/0.16)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--indigo-bright)] transition-colors hover:bg-[var(--indigo)] hover:text-white"
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    <span>Encuadrar nuevo nudo en mapa</span>
                  </button>
                </div>

                <div className="mb-6 grid gap-3 md:grid-cols-2">
                  {templates.map((tpl) => {
                    const selected = spec.id === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleSelectTemplate(tpl)}
                        className={`rounded-xl border p-4 text-left transition-all ${
                          selected
                            ? "border-[var(--indigo-light)] bg-[rgb(var(--indigo-rgb)/0.14)]"
                            : "border-[var(--hairline-mid)] bg-[var(--canvas)] hover:border-[var(--hairline-strong)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--indigo-light)]">
                            {tpl.id}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                            {tpl.spec.interventions.length} opciones
                          </span>
                        </div>
                        <div className="mt-1 text-[15px] font-semibold text-[var(--ink)]">{tpl.name}</div>
                        <div className="mt-1.5 font-mono text-[11px] text-[var(--ink-muted)]">
                          bbox: {tpl.spec.bbox ? tpl.spec.bbox.map((v) => v.toFixed(4)).join(", ") : "OSM local"}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {networkGeoJson && (
                  <div className="mb-6">
                    <KnotNetworkPreviewMap geojson={networkGeoJson} projectorMode={projectorMode} />
                    <p className="mt-2 font-mono text-[11px] text-[var(--ink-muted)]">
                      Pasa el cursor sobre cualquier arco para inspeccionar su ID (ej. `e0015`), pistas y velocidad libre antes de cargar aforos.
                    </p>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="block">
                    <span className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">Paso CTM dtSec (s)</span>
                    <select
                      value={spec.dtSec}
                      onChange={(e) => setSpec({ ...spec, dtSec: Number(e.target.value) })}
                      className="mt-1 w-full rounded-lg border border-[var(--hairline-mid)] bg-[var(--canvas)] px-3 py-2 text-[13px] text-[var(--ink)]"
                    >
                      <option value={2.5}>2,5 s (alta precisión urbana)</option>
                      <option value={5.0}>5,0 s (estándar rápido)</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">Horizonte sim (s)</span>
                    <input
                      type="number"
                      min={300}
                      max={7200}
                      step={300}
                      value={spec.horizonSec}
                      onChange={(e) => setSpec({ ...spec, horizonSec: Number(e.target.value) || 900 })}
                      className="mt-1 w-full rounded-lg border border-[var(--hairline-mid)] bg-[var(--canvas)] px-3 py-2 font-mono text-[13px] text-[var(--ink)]"
                    />
                  </label>

                  <label className="block">
                    <span className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">Horizonte evaluación (meses)</span>
                    <input
                      type="number"
                      min={6}
                      max={60}
                      value={spec.horizonMonths}
                      onChange={(e) => setSpec({ ...spec, horizonMonths: Number(e.target.value) || 24 })}
                      className="mt-1 w-full rounded-lg border border-[var(--hairline-mid)] bg-[var(--canvas)] px-3 py-2 font-mono text-[13px] text-[var(--ink)]"
                    />
                  </label>

                  <label className="block">
                    <span className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">Semilla determinista</span>
                    <input
                      type="number"
                      value={spec.seed}
                      onChange={(e) => setSpec({ ...spec, seed: Number(e.target.value) || 42 })}
                      className="mt-1 w-full rounded-lg border border-[var(--hairline-mid)] bg-[var(--canvas)] px-3 py-2 font-mono text-[13px] text-[var(--ink)]"
                    />
                  </label>
                </div>

                <div className="mt-6 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="rounded-full bg-[var(--indigo)] px-5 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[var(--indigo-hover)]"
                  >
                    Continuar a Calibración GEH →
                  </button>
                </div>
              </section>
            )}

            {/* STEP 2: Calibración GEH */}
            {step === 2 && (
              <section className="rounded-2xl border border-[var(--hairline)] bg-[var(--side-lane)] p-6">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Gauge className="h-4 w-4 text-[var(--indigo-light)]" />
                    <h2 className="text-[18px] font-semibold">2. Calibración inversa GEH con aforos CSV (SECTRA / IMIV)</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAforosCsv(SAMPLE_AFOROS_CSV)}
                    className="font-mono text-[11px] text-[var(--indigo-light)] underline-offset-2 hover:underline"
                  >
                    Cargar ejemplo CSV
                  </button>
                </div>

                <p className="mb-3 text-[13px] text-[var(--ink-body)]">
                  Arrastra un archivo `.csv` o pega aforos (`,` o `;`) con `arco;flujo_veh_h;pct_pesados` o coordenadas `lon;lat;flujo_veh_h;rumbo`.
                  El motor ajusta `sourceOverrides` para minimizar el estadístico GEH (meta SECTRA: `≥85%` de arcos con `GEH &lt; 5`).
                </p>

                <CsvDropzone
                  label="Arrastra aquí tu CSV de aforos SECTRA / IMIV / UOCT"
                  hint="Acepta .csv o .txt (UTF-8, delimitador , o ;)"
                  value={aforosCsv}
                  onChange={setAforosCsv}
                />

                <textarea
                  rows={5}
                  value={aforosCsv}
                  onChange={(e) => setAforosCsv(e.target.value)}
                  className="w-full rounded-xl border border-[var(--hairline-mid)] bg-[var(--canvas)] p-3 font-mono text-[12px] text-[var(--ink)]"
                />

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={handleCalibrate}
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--indigo)] px-5 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[var(--indigo-hover)] disabled:opacity-50"
                  >
                    <Activity className="h-4 w-4" />
                    <span>Ejecutar calibración GEH</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="rounded-full border border-[var(--hairline-mid)] px-4 py-2 text-[13px] font-medium text-[var(--ink-body)] hover:text-[var(--ink)]"
                  >
                    Seguir a Obras y Simulación →
                  </button>
                </div>

                {calResult && (
                  <div className="mt-6 space-y-4 border-t border-[var(--hairline)] pt-5">
                    <div className="grid gap-3 sm:grid-cols-4">
                      <div className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] p-3.5">
                        <div className="font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">GEH medio</div>
                        <div className="tabular-nums mt-1 text-[20px] font-semibold">
                          {fmt(calResult.before.gehMean, 2)} → <span className="text-[var(--green)]">{fmt(calResult.after.gehMean, 2)}</span>
                        </div>
                      </div>
                      <div className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] p-3.5">
                        <div className="font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">% arcos GEH &lt; 5</div>
                        <div className="tabular-nums mt-1 text-[20px] font-semibold">
                          {fmt(calResult.after.gehPassRatePct, 1)}%
                        </div>
                      </div>
                      <div className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] p-3.5">
                        <div className="font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">R² ajuste</div>
                        <div className="tabular-nums mt-1 text-[20px] font-semibold">{fmt(calResult.after.r2, 3)}</div>
                      </div>
                      <div className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] p-3.5">
                        <div className="font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">Estándar SECTRA</div>
                        <div className="mt-1 flex items-center gap-1.5 text-[14px] font-semibold">
                          {calResult.after.meetsSectraStandard ? (
                            <span className="inline-flex items-center gap-1 text-[var(--green)]">
                              <CheckCircle2 className="h-4 w-4" /> Cumple
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[var(--amber)]">
                              <AlertTriangle className="h-4 w-4" /> Parcial
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-[var(--hairline)]">
                      <table className="w-full text-left text-[12.5px]">
                        <thead className="bg-[var(--canvas)] font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">
                          <tr>
                            <th className="px-3 py-2">Arco</th>
                            <th className="px-3 py-2 text-right">Observado (veh/h)</th>
                            <th className="px-3 py-2 text-right">Modelado (veh/h)</th>
                            <th className="px-3 py-2 text-right">GEH</th>
                            <th className="px-3 py-2">Estado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--hairline)] tabular-nums">
                          {calResult.after.rows.map((r) => (
                            <tr key={r.edgeId}>
                              <td className="px-3 py-2 font-mono">{r.edgeId}</td>
                              <td className="px-3 py-2 text-right">{fmt(r.observedVehPerHour, 0)}</td>
                              <td className="px-3 py-2 text-right">{fmt(r.modeledVehPerHour, 0)}</td>
                              <td className="px-3 py-2 text-right font-mono">{fmt(r.geh, 2)}</td>
                              <td className="px-3 py-2">
                                <span className={r.passesGeh5 ? "text-[var(--green)]" : "text-[var(--vermilion)]"}>
                                  {r.passesGeh5 ? "GEH < 5" : "Revisar"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                      Hash SHA-256 calibración: {calResult.calibrationHash} ({calResult.evalsUsed} evaluaciones CTM)
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* STEP 3: Intervenciones y simulación */}
            {step === 3 && (
              <section className="rounded-2xl border border-[var(--hairline)] bg-[var(--side-lane)] p-6">
                <div className="mb-4 flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-[var(--indigo-light)]" />
                  <h2 className="text-[18px] font-semibold">3. Intervenciones, plan de obra y auditoría Anti-Spillback</h2>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  {spec.interventions.map((opt) => {
                    const checked = selectedInterventions.includes(opt.id);
                    return (
                      <label
                        key={opt.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                          checked
                            ? "border-[var(--indigo-light)] bg-[rgb(var(--indigo-rgb)/0.14)]"
                            : "border-[var(--hairline-mid)] bg-[var(--canvas)]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleIntervention(opt.id)}
                          className="mt-1 h-4 w-4 accent-[var(--indigo)]"
                        />
                        <div>
                          <div className="text-[14px] font-semibold text-[var(--ink)]">{opt.name}</div>
                          <div className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                            {opt.id} · {opt.requiresRoadWorks ? "Con obra vial" : "Sin cierre de pistas"} · {opt.implementationMonths}m
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-4 py-3">
                  <label className="inline-flex cursor-pointer items-center gap-2.5 text-[13px]">
                    <input
                      type="checkbox"
                      checked={useReinforcement}
                      onChange={(e) => setUseReinforcement(e.target.checked)}
                      className="h-4 w-4 accent-[var(--indigo)]"
                    />
                    <span>Activar Plan de Refuerzo durante las etapas de obra (faena nocturna / desvío de camiones)</span>
                  </label>
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={handleSimulate}
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--indigo)] px-5 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[var(--indigo-hover)] disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Simular escenario CTM</span>
                  </button>
                </div>

                {simResult && (
                  <div className="mt-6 space-y-4 border-t border-[var(--hairline)] pt-5">
                    <div className="grid gap-3 sm:grid-cols-4">
                      <div className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] p-3.5">
                        <div className="font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">Demora media (base → post)</div>
                        <div className="tabular-nums mt-1 text-[18px] font-semibold">
                          {fmt(simResult.scenario.kpis.base.avgDelaySec)} → {fmt(simResult.scenario.postAvgDelaySec)} s/veh
                        </div>
                        <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                          Delta: {simResult.scenario.postDelayDeltaPct >= 0 ? "+" : ""}
                          {fmt(simResult.scenario.postDelayDeltaPct)}%
                        </div>
                      </div>

                      <div className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] p-3.5">
                        <div className="font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">Anti-Spillback</div>
                        <div className="mt-1 flex items-center gap-1.5 text-[15px] font-semibold">
                          {simResult.scenario.movedCongestion ? (
                            <span className="inline-flex items-center gap-1 text-[var(--vermilion)]">
                              <AlertTriangle className="h-4 w-4" /> Traslada fila
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[var(--green)]">
                              <ShieldCheck className="h-4 w-4" /> Sin traslado
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                          Score derrame: {simResult.scenario.spillback.spillbackScore}
                        </div>
                      </div>

                      <div className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] p-3.5">
                        <div className="font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">Banda CAPEX + refuerzo</div>
                        <div className="tabular-nums mt-1 text-[18px] font-semibold">
                          {fmt(simResult.scenario.costMClp, 0)} MM CLP
                        </div>
                        <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                          Rango {fmt(simResult.scenario.capexRangeMClp.lowMClp, 0)}–{fmt(simResult.scenario.capexRangeMClp.highMClp, 0)}
                        </div>
                      </div>

                      <div className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] p-3.5">
                        <div className="font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">Beneficio social anual</div>
                        <div className="tabular-nums mt-1 text-[18px] font-semibold text-[var(--green)]">
                          {fmt(simResult.scenario.socialBenefitAnnualMClp, 1)} MM CLP
                        </div>
                        <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                          MDSF 2026 · {simResult.networkSummary.edgeCount} arcos OSM
                        </div>
                      </div>
                    </div>

                    <p className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-4 py-3 text-[13px] text-[var(--ink-body)]">
                      {simResult.scenario.spillback.verdict}
                    </p>

                    <div className="overflow-x-auto rounded-xl border border-[var(--hairline)]">
                      <table className="w-full text-left text-[12.5px]">
                        <thead className="bg-[var(--canvas)] font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">
                          <tr>
                            <th className="px-3 py-2">Corredor</th>
                            <th className="px-3 py-2 text-right">Base (s/veh)</th>
                            <th className="px-3 py-2 text-right">Post (s/veh)</th>
                            <th className="px-3 py-2 text-right">Delta</th>
                            <th className="px-3 py-2 text-right">Cola máx (m)</th>
                            <th className="px-3 py-2">Estado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--hairline)] tabular-nums">
                          {simResult.scenario.spillback.byCorridor.map((row) => (
                            <tr key={row.id}>
                              <td className="px-3 py-2 font-medium">{row.name}</td>
                              <td className="px-3 py-2 text-right">{fmt(row.baseDelaySec)}</td>
                              <td className="px-3 py-2 text-right">{fmt(row.phaseDelaySec)}</td>
                              <td className="px-3 py-2 text-right font-mono">
                                {row.deltaDelayPct >= 0 ? "+" : ""}
                                {fmt(row.deltaDelayPct)}%
                              </td>
                              <td className="px-3 py-2 text-right">{fmt(row.maxQueueM, 0)}</td>
                              <td className="px-3 py-2 font-mono text-[11px]">
                                <span
                                  className={
                                    row.status === "improved"
                                      ? "text-[var(--green)]"
                                      : row.status === "spillback_risk"
                                        ? "text-[var(--vermilion)]"
                                        : "text-[var(--ink-muted)]"
                                  }
                                >
                                  {row.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="rounded-full border border-[var(--hairline-mid)] px-4 py-2 text-[13px] font-medium text-[var(--ink-body)] hover:text-[var(--ink)]"
                  >
                    Ir a Pareto y Secuencia →
                  </button>
                </div>
              </section>
            )}

            {/* STEP 4: Pareto, Secuencia y Sensibilidad */}
            {step === 4 && (
              <section className="rounded-2xl border border-[var(--hairline)] bg-[var(--side-lane)] p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <GitBranch className="h-4 w-4 text-[var(--indigo-light)]" />
                    <h2 className="text-[18px] font-semibold">4. Frente de Pareto, secuencia constructiva y sensibilidad</h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      placeholder="Presupuesto máx (MM CLP)"
                      value={maxBudgetMClp}
                      onChange={(e) => setMaxBudgetMClp(e.target.value)}
                      className="w-48 rounded-lg border border-[var(--hairline-mid)] bg-[var(--canvas)] px-3 py-1.5 font-mono text-[12px] text-[var(--ink)]"
                    />
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={handleOptimizeAndSequence}
                      className="inline-flex items-center gap-2 rounded-full bg-[var(--indigo)] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[var(--indigo-hover)] disabled:opacity-50"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      <span>Optimizar y secuenciar</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={handleSensitivity}
                      className="inline-flex items-center gap-2 rounded-full border border-[var(--hairline-mid)] px-4 py-2 text-[13px] font-medium text-[var(--ink-body)] hover:text-[var(--ink)] disabled:opacity-50"
                    >
                      <Activity className="h-3.5 w-3.5" />
                      <span>Sensibilidad</span>
                    </button>
                  </div>
                </div>

                {optResult && (
                  <div className="mb-6 space-y-3">
                    <div className="flex flex-wrap gap-3 font-mono text-[11.5px] text-[var(--ink-muted)]">
                      <span>Combinaciones evaluadas: {optResult.evaluatedCount}</span>
                      <span>· Corridas CTM cacheadas: {optResult.ctmRunsCount}</span>
                      <span>· Descartadas por traslado de fila: {optResult.discardedMovedCount}</span>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-[var(--hairline)]">
                      <table className="w-full text-left text-[12.5px]">
                        <thead className="bg-[var(--canvas)] font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">
                          <tr>
                            <th className="px-3 py-2">Intervenciones (frente de Pareto)</th>
                            <th className="px-3 py-2">Refuerzo</th>
                            <th className="px-3 py-2 text-right">Costo total (MM CLP)</th>
                            <th className="px-3 py-2 text-right">Delta demora</th>
                            <th className="px-3 py-2 text-right">Recuperación (meses)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--hairline)] tabular-nums">
                          {optResult.paretoCandidates.map((c, idx) => (
                            <tr key={`${c.selectedInterventions.join("+")}-${c.useReinforcement}-${idx}`}>
                              <td className="px-3 py-2 font-mono text-[12px]">
                                {c.selectedInterventions.length ? c.selectedInterventions.join(" + ") : "Situación base"}
                              </td>
                              <td className="px-3 py-2">{c.useReinforcement ? "Sí" : "No"}</td>
                              <td className="px-3 py-2 text-right">{fmt(c.totalCostMClp, 1)}</td>
                              <td className="px-3 py-2 text-right font-mono">
                                {c.postDelayDeltaPct >= 0 ? "+" : ""}
                                {fmt(c.postDelayDeltaPct)}%
                              </td>
                              <td className="px-3 py-2 text-right">{c.paybackMonths >= 999 ? "—" : fmt(c.paybackMonths, 1)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {seqResult && (
                  <div className="mb-6 space-y-3">
                    <SequenceCurveSvg paths={seqResult.paths} horizonMonths={seqResult.horizonMonths} />
                    {seqResult.bestPath && (
                      <div className="rounded-xl border border-[rgb(var(--green-rgb)/0.45)] bg-[rgb(var(--green-rgb)/0.1)] px-4 py-3 text-[13px] text-[var(--green)]">
                        Mejor secuencia a {seqResult.horizonMonths} meses: <strong>{seqResult.bestPath.name}</strong> (
                        {fmt(seqResult.bestPath.cumulativeHoursEnd, 0)} horas-persona acumuladas).
                      </div>
                    )}
                  </div>
                )}

                {sensResult && (
                  <div className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
                    <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                      Sensibilidad multi-semilla + demanda ({sensResult.runCount} corridas CTM)
                    </div>
                    <div className="mt-2 grid gap-3 sm:grid-cols-3">
                      <div>
                        <span className="text-[12px] text-[var(--ink-muted)]">Estabilidad del veredicto</span>
                        <div className="tabular-nums text-[20px] font-semibold text-[var(--green)]">
                          {fmt(sensResult.verdictStabilityPct, 1)}%
                        </div>
                      </div>
                      <div>
                        <span className="text-[12px] text-[var(--ink-muted)]">Rango delta demora</span>
                        <div className="tabular-nums text-[20px] font-semibold">
                          {fmt(sensResult.delayDeltaRangePct[0], 1)}% a {fmt(sensResult.delayDeltaRangePct[1], 1)}%
                        </div>
                      </div>
                      <div>
                        <span className="text-[12px] text-[var(--ink-muted)]">Tasa traslado de fila</span>
                        <div className="tabular-nums text-[20px] font-semibold">
                          {fmt(sensResult.movedCongestionRatePct, 1)}%
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setStep(5)}
                    className="rounded-full bg-[var(--indigo)] px-5 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[var(--indigo-hover)]"
                  >
                    Generar Ficha Técnica IMIV →
                  </button>
                </div>
              </section>
            )}

            {/* STEP 5: Ficha Técnica IMIV / SECTRA */}
            {step === 5 && (
              <section className="rounded-2xl border border-[var(--hairline)] bg-[var(--side-lane)] p-6">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[var(--indigo-light)]" />
                    <h2 className="text-[18px] font-semibold">5. Ficha Técnica Vial IMIV / SECTRA (exportable)</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGtfsCsv(SAMPLE_GTFS_CSV)}
                    className="font-mono text-[11px] text-[var(--indigo-light)] underline-offset-2 hover:underline"
                  >
                    Cargar ejemplo paraderos GTFS
                  </button>
                </div>

                <CsvDropzone
                  label="Arrastra aquí frecuencias GTFS / Red Movilidad (opcional)"
                  hint="Columnas: paradero;nombre;lon;lat;buses_h;recorridos"
                  value={gtfsCsv}
                  onChange={setGtfsCsv}
                />

                <label className="block">
                  <span className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                    Paraderos transporte público GTFS (opcional — CSV `paradero;nombre;lon;lat;buses_h;recorridos`)
                  </span>
                  <textarea
                    rows={3}
                    value={gtfsCsv}
                    onChange={(e) => setGtfsCsv(e.target.value)}
                    placeholder="Opcional: pega frecuencias de paraderos Red Movilidad / GTFS para cuantificar horas-persona en buses..."
                    className="mt-1.5 w-full rounded-xl border border-[var(--hairline-mid)] bg-[var(--canvas)] p-3 font-mono text-[12px] text-[var(--ink)]"
                  />
                </label>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={handleGenerateFicha}
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--indigo)] px-5 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[var(--indigo-hover)] disabled:opacity-50"
                  >
                    <FileText className="h-4 w-4" />
                    <span>Compilar Ficha Técnica</span>
                  </button>

                  {fichaResult && (
                    <>
                      <button
                        type="button"
                        onClick={handleDownloadMarkdown}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline-mid)] px-4 py-2 text-[13px] font-medium text-[var(--ink)] hover:border-[var(--indigo-light)]"
                      >
                        <Download className="h-4 w-4" />
                        <span>Descargar .md</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyMarkdown}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline-mid)] px-4 py-2 text-[13px] font-medium text-[var(--ink-body)] hover:text-[var(--ink)]"
                      >
                        <ClipboardCheck className="h-4 w-4" />
                        <span>{copiedMd ? "Copiado" : "Copiar Markdown"}</span>
                      </button>
                    </>
                  )}
                </div>

                {fichaResult && (
                  <div className="mt-6 space-y-4 border-t border-[var(--hairline)] pt-5">
                    <div className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-[16px] font-semibold">{fichaResult.title}</h3>
                        <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                          SHA-256: {fichaResult.reproducibleHash.slice(0, 16)}…
                        </span>
                      </div>
                      <p className="mt-2 text-[13.5px] leading-relaxed text-[var(--ink-body)]">
                        {fichaResult.executiveSummary}
                      </p>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      {fichaResult.sections.map((sec) => (
                        <div
                          key={sec.id}
                          className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] p-4"
                        >
                          <div className="text-[14px] font-semibold text-[var(--ink)]">{sec.heading}</div>
                          <ul className="mt-2 list-disc space-y-1 pl-4 text-[12.5px] text-[var(--ink-body)]">
                            {sec.notes.map((n, idx) => (
                              <li key={idx}>{n}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>

                    <details className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
                      <summary className="cursor-pointer font-mono text-[11.5px] uppercase tracking-[0.06em] text-[var(--indigo-light)]">
                        Ver Markdown completo listo para expediente IMIV
                      </summary>
                      <pre className="mt-3 overflow-x-auto whitespace-pre-wrap font-mono text-[11.5px] text-[var(--ink-body)]">
                        {fichaResult.markdown}
                      </pre>
                    </details>
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </main>

      {bboxPickerOpen && (
        <KnotBboxPickerModal
          initialBbox={spec?.bbox}
          projectorMode={projectorMode}
          onConfirm={handleConfirmCustomBbox}
          onClose={() => setBboxPickerOpen(false)}
        />
      )}
    </div>
  );
}
