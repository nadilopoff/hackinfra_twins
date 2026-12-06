import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "NudoCero — Gemelo digital de movilidad urbana · El Cortijo / Vespucio Norte";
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
          backgroundColor: "#0B0C0E",
          color: "#F3F4F6",
          padding: "56px 64px",
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
          border: "1px solid #22262C",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "12px",
                height: "12px",
                borderRadius: "999px",
                backgroundColor: "#22C55E",
              }}
            />
            <span style={{ fontSize: "24px", fontWeight: 700, letterSpacing: "-0.02em" }}>
              NudoCero
            </span>
            <span style={{ fontSize: "20px", color: "#9CA3AF" }}>
              El Cortijo / Autopista Vespucio Norte
            </span>
          </div>
          <span
            style={{
              fontSize: "18px",
              color: "#9CA3AF",
              border: "1px solid #22262C",
              borderRadius: "8px",
              padding: "8px 14px",
              backgroundColor: "#121417",
            }}
          >
            Hack Infra Futuro 2026 · Track 02 Patagónica
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "980px" }}>
          <div
            style={{
              fontSize: "58px",
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              color: "#FFFFFF",
            }}
          >
            No elijas una obra, elige una secuencia.
          </div>
          <div style={{ fontSize: "24px", lineHeight: 1.4, color: "#9CA3AF" }}>
            Gemelo digital determinista (CTM multiclase sobre 23 arcos reales de OSM) que mide
            congestión, traslado de fila, impacto durante la construcción y retorno vial.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "16px",
            borderTop: "1px solid #22262C",
            paddingTop: "28px",
          }}
        >
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#121417",
              border: "1px solid #22262C",
              borderRadius: "10px",
              padding: "18px 22px",
            }}
          >
            <span style={{ fontSize: "16px", color: "#9CA3AF" }}>Solo bahía de camiones</span>
            <span style={{ fontSize: "34px", fontWeight: 700, color: "#22C55E", marginTop: "4px" }}>
              51,1 s → 15,2 s
            </span>
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#121417",
              border: "1px solid #22262C",
              borderRadius: "10px",
              padding: "18px 22px",
            }}
          >
            <span style={{ fontSize: "16px", color: "#9CA3AF" }}>Payback vial con refuerzo</span>
            <span style={{ fontSize: "34px", fontWeight: 700, color: "#F3F4F6", marginTop: "4px" }}>
              35,9 m → 0,7 m
            </span>
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#121417",
              border: "1px solid #22262C",
              borderRadius: "10px",
              padding: "18px 22px",
            }}
          >
            <span style={{ fontSize: "16px", color: "#9CA3AF" }}>Anti-spillback y permisos</span>
            <span style={{ fontSize: "34px", fontWeight: 700, color: "#F59E0B", marginTop: "4px" }}>
              192 comb. · Croma
            </span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
