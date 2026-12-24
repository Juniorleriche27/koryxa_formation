import { ImageResponse } from "next/og";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "https://koryxa-formation.onrender.com";

export default async function StoryOgImage({ params }: { params: { id: string } }) {
  let title = "KORYXA Histoires";
  let hook = "Histoires originales et séries à épisodes à lire gratuitement.";
  let badge = "HISTOIRE KORYXA";

  try {
    const res = await fetch(`${API_BASE_URL}/stories/${encodeURIComponent(params.id)}`, {
      next: { revalidate: 120 },
    });
    if (res.ok) {
      const st = await res.json();
      if (st?.title) title = String(st.title);
      if (st?.hook) hook = String(st.hook).slice(0, 175);
      if (st?.series?.title) {
        badge = `${String(st.series.title).toUpperCase()} · ÉPISODE ${st.episode_number || 1}`;
      } else if (st?.reading_time_minutes) {
        badge = `HISTOIRE KORYXA · ${st.reading_time_minutes} MIN DE LECTURE`;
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
              fontSize: 19,
              fontWeight: 800,
              letterSpacing: 1.5,
              color: "#A7F3D0",
            }}
          >
            {badge}
          </div>
          <div style={{ display: "flex", fontSize: 28, fontWeight: 900, letterSpacing: 1 }}>
            <span>KORY</span>
            <span style={{ color: "#34D399" }}>XA</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div
            style={{
              fontSize: 58,
              fontWeight: 900,
              lineHeight: 1.1,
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
            {hook}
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
