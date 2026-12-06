import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "nud0 — Gemelo digital determinista · El Cortijo / Vespucio Norte";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0E0E12",
          color: "#F7F7F9",
          padding: "56px 64px",
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
          border: "1px solid #1B1B22",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
              <rect x="2" y="2" width="20" height="20" rx="4.5" fill="#F7F7F9" />
              <path d="M2 12C8 12 10 8 12 2" stroke="#0E0E12" strokeWidth="2.55" strokeLinecap="round" />
              <path d="M12 22C14 16 16 12 22 12" stroke="#0E0E12" strokeWidth="2.55" strokeLinecap="round" />
              <circle cx="12" cy="12" r="2.35" fill="#4C5CC8" />
            </svg>
            <div style={{ display: "flex", alignItems: "baseline", gap: "14px" }}>
              <span style={{ fontSize: "34px", fontWeight: 800, letterSpacing: "-0.045em", color: "#F7F7F9" }}>
                nud0
              </span>
              <span style={{ fontSize: "19px", color: "#A8A8B2" }}>
                Caso piloto: El Cortijo / Vespucio Norte
              </span>
            </div>
          </div>
          <span
            style={{
              fontSize: "15px",
              fontWeight: 600,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "#8893E8",
              border: "1px solid #2A2A34",
              borderRadius: "6px",
              padding: "8px 14px",
              backgroundColor: "#17171C",
            }}
          >
            HACK INFRA FUTURO 2026 · TRACK 02 PATAGÓNICA
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "1000px" }}>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 800,
              lineHeight: 1.04,
              letterSpacing: "-0.04em",
              color: "#FFFFFF",
            }}
          >
            No elijas una obra, elige una secuencia.
          </div>
          <div style={{ fontSize: "23px", lineHeight: 1.4, color: "#A8A8B2" }}>
            Gemelo digital para cualquier nudo con congestión: mide la demora, si la obra traslada
            la fila a otra calle y lo que cuesta mientras se construye.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "16px",
            borderTop: "1px solid #2A2A34",
            paddingTop: "28px",
          }}
        >
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#17171C",
              border: "1px solid #2A2A34",
              borderRadius: "8px",
              padding: "18px 22px",
            }}
          >
            <span style={{ fontSize: "13px", letterSpacing: "0.06em", textTransform: "uppercase", color: "#A8A8B2" }}>
              COMPARA ALTERNATIVAS
            </span>
            <span style={{ fontSize: "34px", fontWeight: 800, color: "#35C98A", marginTop: "6px" }}>
              Misma demanda
            </span>
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#17171C",
              border: "1px solid #2A2A34",
              borderRadius: "8px",
              padding: "18px 22px",
            }}
          >
            <span style={{ fontSize: "13px", letterSpacing: "0.06em", textTransform: "uppercase", color: "#A8A8B2" }}>
              CUENTA LO QUE CUESTA
            </span>
            <span style={{ fontSize: "34px", fontWeight: 800, color: "#8893E8", marginTop: "6px" }}>
              Los meses de obra
            </span>
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#17171C",
              border: "1px solid #2A2A34",
              borderRadius: "8px",
              padding: "18px 22px",
            }}
          >
            <span style={{ fontSize: "13px", letterSpacing: "0.06em", textTransform: "uppercase", color: "#A8A8B2" }}>
              ¿MUEVE EL TACO? · PERMISOS
            </span>
            <span style={{ fontSize: "34px", fontWeight: 800, color: "#F5A623", marginTop: "6px" }}>
              192 comb. · Croma
            </span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
