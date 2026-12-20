"use client";

import React, { useRef, useState } from "react";
import { Upload, X } from "lucide-react";

interface CsvDropzoneProps {
  label: string;
  hint: string;
  value: string;
  onChange: (text: string) => void;
  accept?: string;
}

export function CsvDropzone({
  label,
  hint,
  value,
  onChange,
  accept = ".csv,.txt,text/csv,text/plain",
}: CsvDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [readError, setReadError] = useState<string | null>(null);

  const rowCount = value
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean).length;

  function loadFile(file: File | undefined) {
    if (!file) return;
    setReadError(null);
    if (file.size > 200_000) {
      setReadError("El archivo supera el límite de 200 KB permitido por la API.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      setFileName(file.name);
      onChange(text);
    };
    reader.onerror = () => {
      setReadError("No se pudo leer el archivo seleccionado.");
    };
    reader.readAsText(file, "utf-8");
  }

  return (
    <div className="mb-3">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          loadFile(e.dataTransfer.files?.[0]);
        }}
        className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3 transition-colors ${
          dragging
            ? "border-[var(--indigo-light)] bg-[rgb(var(--indigo-rgb)/0.16)]"
            : "border-[var(--hairline-strong)] bg-[var(--canvas)] hover:border-[var(--indigo-light)]"
        }`}
      >
        <div className="flex items-center gap-3">
          <Upload className="h-4 w-4 shrink-0 text-[var(--indigo-light)]" />
          <div>
            <div className="text-[13px] font-medium text-[var(--ink)]">{label}</div>
            <div className="font-mono text-[11px] text-[var(--ink-muted)]">
              {fileName ? `${fileName} · ${Math.max(0, rowCount - 1)} filas` : hint}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {value.trim() && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFileName(null);
                onChange("");
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--hairline-mid)] px-2.5 py-1 font-mono text-[10.5px] text-[var(--ink-muted)] hover:text-[var(--ink)]"
            >
              <X className="h-3 w-3" />
              Limpiar
            </button>
          )}
          <span className="rounded-full border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-3 py-1 font-mono text-[11px] text-[var(--ink-body)]">
            Subir .csv
          </span>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            loadFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>

      {readError && <p className="mt-1.5 font-mono text-[11px] text-[var(--vermilion)]">{readError}</p>}
    </div>
  );
}
