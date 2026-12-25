"use client";

/**
 * Bonnet de Noël vectoriel haute netteté (style Gemini).
 * S'affiche automatiquement pendant la période des fêtes (20 décembre -> 5 janvier).
 */
export function isFestiveSeasonNow(): boolean {
  const now = new Date();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  return (month === 12 && day >= 20) || (month === 1 && day <= 5);
}

export default function SantaHatBadge({
  className = "-top-6 -left-4 w-14 h-14",
}: {
  className?: string;
}) {
  if (!isFestiveSeasonNow()) return null;

  return (
    <svg
      viewBox="0 0 80 80"
      aria-hidden="true"
      className={`pointer-events-none absolute z-20 drop-shadow-[0_6px_10px_rgba(0,0,0,0.35)] -rotate-12 select-none ${className}`}
    >
      <defs>
        <linearGradient id="santa-red" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#EF4444" />
          <stop offset="55%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#991B1B" />
        </linearGradient>
        <linearGradient id="santa-fur" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
      </defs>
      {/* Pompon blanc moelleux */}
      <circle cx="66" cy="36" r="8.5" fill="url(#santa-fur)" stroke="#CBD5E1" strokeWidth="1.2" />
      {/* Corps rouge volumineux du bonnet */}
      <path
        d="M12 52 C14 23, 35 9, 55 17 C64 21, 68 29, 65 36 C56 30, 50 35, 52 50 Z"
        fill="url(#santa-red)"
      />
      {/* Reflet lumineux sur le tissu */}
      <path
        d="M21 45 C24 26, 36 18, 51 21 C41 24, 31 32, 28 46 Z"
        fill="#FCA5A5"
        opacity="0.35"
      />
      {/* Bordure fourrure blanche épaisse */}
      <rect
        x="7"
        y="46"
        width="50"
        height="14"
        rx="7"
        fill="url(#santa-fur)"
        stroke="#CBD5E1"
        strokeWidth="1.4"
      />
    </svg>
  );
}

/**
 * Fine couche de neige blanche posée en haut d'une carte sombre (style Gemini).
 */
export function FestiveSnowCap() {
  if (!isFestiveSeasonNow()) return null;

  return (
    <svg
      viewBox="0 0 1200 28"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute -top-1.5 left-0 right-0 z-10 w-full h-4 sm:h-5 select-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.18)]"
    >
      <path
        d="M0,12 Q90,2 180,10 T380,8 T580,12 T780,7 T980,11 T1200,8 L1200,0 L0,0 Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}
