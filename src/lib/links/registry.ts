/**
 * Every tracked link printed or published by TilcAI. One entry per physical piece (or per
 * digital placement), never reused: when a piece is reprinted with a change, it gets a new code.
 * Rules: docs/link-analytics.md.
 */
export interface TrackedLink {
  /** `<piece><nn>`: two letters for the kind of piece and two digits for its edition. Lowercase. */
  code: string;
  /** Where the visitor lands. A path of this site; UTM parameters are added on redirect. */
  destination: string;
  /** utm_campaign: the event or initiative, `snake_case` with the year. */
  campaign: string;
  /** utm_source: the piece itself. */
  source: string;
  /** utm_medium: `print`, `merch`, `social`, `email`, `partner`… */
  medium: string;
  /** Free description: size, where it stands, who owns it. Never personal data. */
  description: string;
  /** ISO date the piece goes live. Scans before it are flagged `preLaunch` (tests, proofs). */
  liveFrom: string;
  /** ISO date after which the link keeps redirecting but marks visits `expired`. */
  liveUntil?: string;
}

export const PIECE_KINDS = {
  rl: "roller / roll-up",
  bn: "banner",
  fl: "flyer",
  st: "sticker",
  mc: "merch (gorra, camiseta…)",
  pt: "poster",
  sl: "slide de presentación",
  so: "publicación en redes",
  em: "email",
} as const;

export const TRACKED_LINKS: readonly TrackedLink[] = [
  {
    code: "rl01",
    destination: "/links",
    campaign: "roller_glass_2026",
    source: "roller_80x200",
    medium: "print",
    description: "Roller 100 × 200 cm, edición 01: glassmorphism 3D, titular superior, mascotas sosteniendo el QR inferior, barra CTA y pastilla Powered by Stellar.",
    liveFrom: "2026-12-15",
  },
];

export const findLink = (code: string): TrackedLink | undefined => TRACKED_LINKS.find((link) => link.code === code);
