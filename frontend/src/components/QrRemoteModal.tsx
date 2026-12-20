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

  useEffect(() => {
    if (!open || !remoteUrl.trim()) {
      setQrSvg("");
      setQrError(false);
      return;
    }

    let cancelled = false;
    setQrError(false);

    QRCode.toDataURL(remoteUrl, {
      margin: 2,
      width: 240,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0e0e12",
        light: "#FFFFFF",
      },
    })
      .then((dataUrl) => {
        if (!cancelled) setQrSvg(dataUrl);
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a0a0e]/[0.82] p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-remote-title"
      onClick={onClose}
    >
      <div
        className="animate-surface-enter relative w-full max-w-[388px] overflow-hidden rounded-[12px] border border-[#2a2a34] bg-[#0e0e12] p-5 text-[#f7f7f9] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="absolute inset-x-0 top-0 h-[3px] bg-[#4c5cc8]" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#8893e8]">
              <Smartphone className="h-3.5 w-3.5" />
              Tú decides
            </div>
            <h2 id="qr-remote-title" className="mt-1 text-lg font-extrabold tracking-[-0.02em] text-[#f7f7f9]">
              Escanea desde tu celular
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana QR"
            className="pressable inline-flex h-8 w-8 items-center justify-center rounded-[7px] border border-[#2a2a34] bg-[#17171c] text-[#a8a8b2] hover:border-[#3a3a48] hover:text-[#f7f7f9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[#a8a8b2]">
          Escanea y elige qué te importa más: menos taco, menos plata o menos molestia en la obra. El gemelo ya probó 192
          combinaciones con la misma demanda y te muestra aquí la ganadora.
        </p>

        <div className="mt-4 flex flex-col items-center">
          <div className="flex h-[220px] w-[220px] items-center justify-center rounded-[10px] bg-white p-3 shadow-md">
            {loading ? (
              <span className="font-mono text-xs font-medium text-[#62626e]">Creando sesión…</span>
            ) : qrSvg ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrSvg}
                alt={`Código QR para sesión ${displayCode}`}
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="px-3 text-center text-xs text-[#62626e]">
                {qrError
                  ? "No se pudo generar el QR"
                  : error
                  ? "No hay conexión con el servidor del control remoto"
                  : "Sin enlace de sesión"}
              </span>
            )}
          </div>

          <div className="mt-3 w-full rounded-[8px] border border-[#2a2a34] bg-[#0a0a0e] px-3 py-2.5 text-center">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#62626e]">
              Código de sesión
            </div>
            <div className="mt-0.5 font-mono text-2xl font-bold tracking-[0.26em] tabular-nums text-[#f7f7f9]">
              {displayCode}
            </div>
          </div>
        </div>

        {error && !loading && (
          <p className="mt-2.5 text-xs leading-snug text-[var(--amber)]">
            {sessionId
              ? "No se pudo crear una nueva; sigue valiendo el código actual."
              : "Plan B: usa el panel «Prueba rápida del presentador» de la pantalla."}
          </p>
        )}

        {remoteUrl && (
          <div
            title={remoteUrl}
            className="mt-2.5 truncate rounded-[6px] border border-[#1b1b22] bg-[#0a0a0e] px-2.5 py-1.5 font-mono text-[11px] text-[#a8a8b2]"
          >
            {remoteUrl}
          </div>
        )}

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!remoteUrl || loading}
            className="pressable inline-flex flex-1 items-center justify-center gap-1.5 rounded-[7px] bg-[#4c5cc8] px-3 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-white hover:bg-[#3a48b8] disabled:opacity-40"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#35c98a]" />
                <span>Link copiado</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copiar link</span>
              </>
            )}
          </button>

          {onCreateNew && (
            <button
              type="button"
              onClick={onCreateNew}
              disabled={loading}
              title="Generar un nuevo código de sesión"
              className={`pressable inline-flex items-center justify-center gap-1.5 rounded-[7px] border px-3 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.05em] disabled:opacity-40 ${
                error && !sessionId
                  ? "border-[#4c5cc8] bg-[#4c5cc8] text-white hover:bg-[#5d6cd6]"
                  : "border-[#2a2a34] bg-[#17171c] text-[#a8a8b2] hover:border-[#3a3a48] hover:text-[#f7f7f9]"
              }`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              {error && !sessionId ? "Reintentar" : "Nueva"}
            </button>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 rounded-[7px] border border-[#2a2a34] bg-[#17171c] px-3 py-2 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                hasJudgeAction ? "bg-[#35c98a]" : sessionId ? "live-dot-pulse bg-[#8893e8]" : "bg-[#62626e]"
              }`}
            />
            <div className="min-w-0 truncate">
              {hasJudgeAction ? (
                <>
                  <span className="text-[#a8a8b2]">Última acción: </span>
                  <span className="font-semibold text-[#f7f7f9]">{lastActionLabel}</span>
                </>
              ) : (
                <span className="text-[#a8a8b2]">{sessionId ? "Esperando acción del juez…" : "Sin sesión activa"}</span>
              )}
            </div>
          </div>
          {seq !== undefined && seq > 0 && (
            <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-[#62626e]">#{seq}</span>
          )}
        </div>
      </div>
    </div>
  );
}
