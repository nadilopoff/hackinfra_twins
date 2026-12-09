"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRemoteSession, getRemoteSession, type RemoteSessionState } from "@/lib/api";
import { judgeUrl } from "@/lib/remote";

export interface UseRemoteJudgeSessionOptions {
  onRemoteUpdate: (next: RemoteSessionState) => void;
}

export function useRemoteJudgeSession({ onRemoteUpdate }: UseRemoteJudgeSessionOptions) {
  const [qrOpen, setQrOpen] = useState(false);
  const [remoteSession, setRemoteSession] = useState<RemoteSessionState | null>(null);
  const [judgeClosedSeq, setJudgeClosedSeq] = useState<number | null>(null);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteBanner, setRemoteBanner] = useState<string | null>(null);
  const [remoteOffline, setRemoteOffline] = useState(false);
  const [remoteError, setRemoteError] = useState(false);
  const lastSeqRef = useRef<number>(0);
  const onRemoteUpdateRef = useRef(onRemoteUpdate);
  onRemoteUpdateRef.current = onRemoteUpdate;

  const judgeTakeover = Boolean(
    remoteSession &&
      (remoteSession.optimizer || remoteSession.stage === "social") &&
      remoteSession.stage !== "hoy" &&
      judgeClosedSeq !== remoteSession.seq
  );

  // Poll del control remoto (QR) cada 0,6 s, encadenado
  useEffect(() => {
    const sid = remoteSession?.sessionId;
    if (!sid) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let fails = 0;

    const tick = async () => {
      try {
        const next = await getRemoteSession(sid);
        if (cancelled || !next) return;
        fails = 0;
        setRemoteOffline(false);
        if (next.seq !== lastSeqRef.current) {
          lastSeqRef.current = next.seq;
          setRemoteSession(next);
          setQrOpen(false); // la primera elección del juez cierra el modal del QR
          onRemoteUpdateRef.current(next);
          setRemoteBanner(
            next.optimizer && next.stage !== "social"
              ? `Optimizador · ${next.optimizer.objectiveLabel.toLowerCase()}: ${next.optimizer.winner?.label ?? "ninguna combinación cumple"}`
              : next.stage === "social"
                ? "Lo que gana la gente"
                : next.question
                  ? `Pregunta del juez: “${next.question}”`
                  : `Juez seleccionó: ${next.label}`
          );
        }
      } catch {
        if (cancelled) return;
        fails += 1;
        if (fails >= 3) setRemoteOffline(true);
      } finally {
        if (!cancelled) timer = setTimeout(tick, 600);
      }
    };
    timer = setTimeout(tick, 600);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      setRemoteOffline(false);
    };
  }, [remoteSession?.sessionId]);

  const handleOpenQr = useCallback(async () => {
    setQrOpen(true);
    if (!remoteSession) {
      setRemoteLoading(true);
      setRemoteError(false);
      try {
        const created = await createRemoteSession();
        lastSeqRef.current = created.seq;
        setRemoteSession(created);
      } catch {
        setRemoteSession(null);
        setRemoteError(true);
      } finally {
        setRemoteLoading(false);
      }
    }
  }, [remoteSession]);

  const handleCreateNewQr = useCallback(async () => {
    setRemoteLoading(true);
    setRemoteError(false);
    try {
      const created = await createRemoteSession();
      lastSeqRef.current = created.seq;
      setRemoteSession(created);
      setRemoteBanner(null);
    } catch {
      setRemoteError(true);
    } finally {
      setRemoteLoading(false);
    }
  }, []);

  const remoteUrl = useMemo(
    () => (remoteSession?.sessionId ? judgeUrl(remoteSession.sessionId) : ""),
    [remoteSession?.sessionId]
  );

  return {
    qrOpen,
    setQrOpen,
    remoteSession,
    judgeClosedSeq,
    setJudgeClosedSeq,
    judgeTakeover,
    remoteLoading,
    remoteBanner,
    setRemoteBanner,
    remoteOffline,
    remoteError,
    remoteUrl,
    handleOpenQr,
    handleCreateNewQr,
  };
}
