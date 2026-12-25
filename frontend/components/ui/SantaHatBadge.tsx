"use client";

/**
 * Petit bonnet de Noël vectoriel posé sur le coin du logo KORYXA.
 * S'affiche automatiquement pendant la période des fêtes (20 décembre -> 5 janvier).
 */
export default function SantaHatBadge({ className = "-top-2.5 -left-2 w-6 h-6" }: { className?: string }) {
  const now = new Date();
  const month = now.getMonth() + 1; // 1..12
  const day = now.getDate();
  const isFestiveSeason = (month === 12 && day >= 20) || (month === 1 && day <= 5);
  if (!isFestiveSeason) return null;

  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={`pointer-events-none absolute z-10 drop-shadow-[0_2px_3px_rgba(0,0,0,0.28)] -rotate-12 select-none ${className}`}
    >
      {/* Pompon blanc */}
      <circle cx="54" cy="30" r="6.5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
      {/* Corps rouge du bonnet */}
      <path
        d="M11 43 C13 22, 28 11, 44 16 C51 18, 54 24, 53 29 C46 25, 42 29, 43 41 Z"
        fill="#DC2626"
      />
      {/* Reflet subtil sur le bonnet */}
      <path
        d="M18 36 C21 23, 30 17, 42 19 C34 21, 26 27, 23 38 Z"
        fill="#EF4444"
        opacity="0.7"
      />
      {/* Bordure fourrure blanche */}
      <rect
        x="7"
        y="38"
        width="40"
        height="11"
        rx="5.5"
        fill="#FFFFFF"
        stroke="#E2E8F0"
        strokeWidth="1.5"
      />
    </svg>
  );
}
