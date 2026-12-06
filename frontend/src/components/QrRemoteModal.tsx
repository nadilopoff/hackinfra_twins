"use client";

import React, { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, RefreshCw, Smartphone, X } from "lucide-react";

export interface QrRemoteModalProps {
  open: boolean;
  onClose: () => void;
  sessionId: string | null;
  remoteUrl: string;
  lastActionLabel?: string;
  seq?: number;
  loading?: boolean;
  /** No se pudo crear la sesión (API caída) */
  error?: boolean;
  onCreateNew?: () => void;
}

export function QrRemoteModal({
  open,
  onClose,
  sessionId,
  remoteUrl,
  lastActionLabel,
  seq,
  loading = false,
  error = false,
  onCreateNew,
}: QrRemoteModalProps) {
  const [qrSvg, setQrSvg] = useState<string>("");
  const [qrError, setQrError] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // Generate crisp 100% offline SVG QR whenever modal opens or URL changes
  useEffect(() => {
    if (!open || !remoteUrl.trim()) {
      setQrSvg("");
      setQrError(false);
      return;
    }

    let cancelled = false;
    setQrError(false);

    QRCode.toString(remoteUrl, {
      type: "svg",
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0B0C0E",
        light: "#FFFFFF",
      },
    })
      .then((svg) => {
        if (!cancelled) {
          setQrSvg(svg);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrSvg("");
          setQrError(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, remoteUrl]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleCopy = useCallback(async () => {
    if (!remoteUrl.trim()) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(remoteUrl);
      } else {
        const ta = document.createElement("textarea");
        ta.value = remoteUrl;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }, [remoteUrl]);

  if (!open) return null;

  const hasJudgeAction = Boolean(lastActionLabel) && (seq === undefined || seq > 1);
  const displayCode = sessionId ? sessionId.toUpperCase() : "------";
  const motionClass =
    "transition-all duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98]";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-remote-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[376px] rounded-xl border border-[#22262C] bg-[#121417] p-5 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <Smartphone className="h-3.5 w-3.5 text-sky-400" />
              Tú decides
            </div>
            <h2 id="qr-remote-title" className="mt-0.5 text-base font-semibold text-slate-50">
              Escanea desde tu celular
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana QR"
            className={`inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#22262C] bg-[#0B0C0E] text-slate-400 hover:border-[#3A414B] hover:text-slate-100 ${motionClass}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
          Escanea y elige qué te importa más: menos taco, menos plata o menos molestia en la obra. El gemelo ya probó 192
          combinaciones con la misma demanda y te muestra aquí la ganadora.
        </p>

        {/* Crisp offline SVG QR on clean white background */}
        <div className="mt-4 flex flex-col items-center">
          <div className="flex h-[220px] w-[220px] items-center justify-center rounded-lg bg-white p-3 shadow-sm">
            {loading ? (
              <span className="text-xs font-medium text-slate-500">Creando sesión…</span>
            ) : qrSvg ? (
              <div
                className="h-full w-full [&>svg]:h-full [&>svg]:w-full"
                aria-label={`Código QR para sesión ${displayCode}`}
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            ) : (
              <span className="px-3 text-center text-xs text-slate-500">
                {qrError
                  ? "No se pudo generar el QR"
                  : error
                  ? "No hay conexión con el servidor del control remoto"
                  : "Sin enlace de sesión"}
              </span>
            )}
          </div>

          {/* 6-char session code */}
          <div className="mt-3 w-full rounded-md border border-[#22262C] bg-[#0B0C0E] px-3 py-2 text-center">
            <div className="text-[11px] text-slate-400">Código de sesión</div>
            <div className="mt-0.5 font-mono text-2xl font-semibold tracking-[0.24em] text-slate-50 tabular-nums">
              {displayCode}
            </div>
          </div>
        </div>

        {error && !loading && (
          <p className="mt-2.5 text-xs leading-snug text-amber-300">
            {sessionId
              ? "No se pudo crear una nueva; sigue valiendo el código actual."
              : "Plan B: usa el panel «Prueba rápida del presentador» de la pantalla."}
          </p>
        )}

        {/* URL & Actions */}
        {remoteUrl && (
          <div
            title={remoteUrl}
            className="mt-2.5 truncate rounded border border-[#22262C] bg-[#0B0C0E] px-2.5 py-1.5 font-mono text-[11px] text-slate-400"
          >
            {remoteUrl}
          </div>
        )}

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!remoteUrl || loading}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[#2B3038] bg-[#181B20] px-3 py-2 text-xs font-medium text-slate-100 hover:border-[#3A414B] hover:bg-[#1E2229] disabled:opacity-40 ${motionClass}`}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">Link copiado</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-slate-300" />
                Copiar link
              </>
            )}
          </button>

          {onCreateNew && (
            <button
              type="button"
              onClick={onCreateNew}
              disabled={loading}
              title="Generar un nuevo código de sesión"
              className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium disabled:opacity-40 ${
                error && !sessionId
                  ? "border-sky-500 bg-sky-500 text-white hover:bg-sky-400"
                  : "border-[#22262C] bg-[#0B0C0E] text-slate-300 hover:border-[#3A414B] hover:text-slate-100"
              } ${motionClass}`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              {error && !sessionId ? "Reintentar" : "Nueva"}
            </button>
          )}
        </div>

        {/* Live Status Strip */}
        <div className="mt-3 flex items-center justify-between gap-2 rounded-md border border-[#22262C] bg-[#0B0C0E] px-3 py-2 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                hasJudgeAction ? "bg-emerald-500" : sessionId ? "animate-pulse bg-sky-400" : "bg-slate-500"
              }`}
            />
            <div className="min-w-0 truncate">
              {hasJudgeAction ? (
                <>
                  <span className="text-slate-400">Última acción: </span>
                  <span className="font-medium text-slate-100">{lastActionLabel}</span>
                </>
              ) : (
                <span className="text-slate-300">{sessionId ? "Esperando acción del juez…" : "Sin sesión activa"}</span>
              )}
            </div>
          </div>
          {seq !== undefined && seq > 0 && (
            <span className="shrink-0 font-mono text-[10.5px] text-slate-500 tabular-nums">
              #{seq}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
