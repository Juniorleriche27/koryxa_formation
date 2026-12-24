import { ImageResponse } from "next/og";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "https://koryxa-formation.onrender.com";

export default async function SeriesOgImage({ params }: { params: { id: string } }) {
  let title = "Série originale KORYXA";
  let premise = "Histoires originales et séries à épisodes à lire gratuitement sur KORYXA.";
  let countLabel = "SÉRIE À ÉPISODES";

  try {
    const res = await fetch(`${API_BASE_URL}/stories/series/${encodeURIComponent(params.id)}`, {
      next: { revalidate: 120 },
    });
    if (res.ok) {
      const ser = await res.json();
      if (ser?.title) title = String(ser.title);
      if (ser?.premise) premise = String(ser.premise).slice(0, 175);
      const count = Array.isArray(ser?.episodes) ? ser.episodes.length : 0;
      if (count > 0) {
        countLabel = `SÉRIE KORYXA · ${count} ÉPISODE${count > 1 ? "S" : ""}`;
      }
    }
  } catch {
    // fallback defaults
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 76px",
          background: "linear-gradient(135deg, #0B2545 0%, #103561 55%, #007A50 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              background: "rgba(255,255,255,0.14)",
              border: "1px solid rgba(110,231,183,0.45)",
              borderRadius: 999,
              padding: "10px 24px",
              fontSize: 20,
              fontWeight: 800,
              letterSpacing: 2,
              color: "#A7F3D0",
            }}
          >
            {countLabel}
          </div>
          <div style={{ display: "flex", fontSize: 28, fontWeight: 900, letterSpacing: 1 }}>
            <span>KORY</span>
            <span style={{ color: "#34D399" }}>XA</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div
            style={{
              fontSize: 64,
              fontWeight: 900,
              lineHeight: 1.08,
              color: "#FFFFFF",
              letterSpacing: -1,
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: 27,
              lineHeight: 1.42,
              color: "#E2E8F0",
              maxWidth: 980,
            }}
          >
            {premise}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.2)",
            paddingTop: 24,
            fontSize: 22,
            fontWeight: 700,
            color: "#A7F3D0",
          }}
        >
          <span>Lecture gratuite · Mode Scène &amp; Classique</span>
          <span>formation.koryxa.fr/histoires</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
