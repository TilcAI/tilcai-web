import { qrMatrix } from "@/lib/roller/qr";

const QUIET = 4;

export function StyledQr({ payload, className, logoSrc = "/brand/tilcai-mark-white.png", title }: { payload: string; className?: string; logoSrc?: string; title?: string }) {
  const { size, dark } = qrMatrix(payload);
  const total = size + QUIET * 2;
  // Logo window: an odd number of modules, about 24 % of the side (≈ 6 % of the area).
  const logo = Math.max(5, Math.round(size * 0.24) | 1);
  const logoStart = (size - logo) / 2;
  const inLogo = (r: number, c: number) => r >= logoStart - 0.5 && r < logoStart + logo - 0.5 && c >= logoStart - 0.5 && c < logoStart + logo - 0.5;
  const inFinder = (r: number, c: number) => (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  const modules: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (dark(r, c) && !inFinder(r, c) && !inLogo(r, c)) modules.push({ r, c });

  const finders = [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ] as const;
  const id = `qr${size}`;

  return (
    <svg className={className} viewBox={`0 0 ${total} ${total}`} role="img" aria-label={title ?? payload} shapeRendering="geometricPrecision">
      <defs>
        <linearGradient id={`${id}-plate`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.55" stopColor="#F3EFF9" />
          <stop offset="1" stopColor="#E3DBF6" />
        </linearGradient>
        <linearGradient id={`${id}-ink`} gradientUnits="userSpaceOnUse" x1={QUIET} y1={QUIET} x2={QUIET + size} y2={QUIET + size}>
          <stop offset="0" stopColor="#090618" />
          <stop offset="0.6" stopColor="#1B1150" />
          <stop offset="1" stopColor="#2C1A86" />
        </linearGradient>
        <linearGradient id={`${id}-eye`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5B34E6" />
          <stop offset="1" stopColor="#1A0F52" />
        </linearGradient>
        <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.9" />
          <stop offset="0.35" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="0.7" stopColor="#C779FF" stopOpacity="0" />
          <stop offset="1" stopColor="#55E5DE" stopOpacity="0.28" />
        </linearGradient>
      </defs>

      {/* Frosted plate with a glass sheen under the modules (never over them: contrast first). */}
      <rect x="0" y="0" width={total} height={total} rx={total * 0.09} fill={`url(#${id}-plate)`} />
      <rect x="0" y="0" width={total} height={total} rx={total * 0.09} fill={`url(#${id}-sheen)`} />
      <rect x="0.15" y="0.15" width={total - 0.3} height={total - 0.3} rx={total * 0.09 - 0.15} fill="none" stroke="#FFFFFF" strokeWidth="0.3" opacity="0.9" />

      <g fill={`url(#${id}-ink)`} data-qr-modules="">
        {modules.map(({ r, c }) => (
          <rect key={`${r}-${c}`} x={QUIET + c + 0.07} y={QUIET + r + 0.07} width="0.86" height="0.86" rx="0.3" data-r={r} data-c={c} />
        ))}
      </g>

      {finders.map(([r, c]) => (
        <g key={`${r}-${c}`} transform={`translate(${QUIET + c} ${QUIET + r})`} data-qr-eye="">
          <path
            fillRule="evenodd"
            fill={`url(#${id}-ink)`}
            d="M2.2 0h2.6A2.2 2.2 0 0 1 7 2.2v2.6A2.2 2.2 0 0 1 4.8 7H2.2A2.2 2.2 0 0 1 0 4.8V2.2A2.2 2.2 0 0 1 2.2 0Zm.3 1A1.5 1.5 0 0 0 1 2.5v2A1.5 1.5 0 0 0 2.5 6h2A1.5 1.5 0 0 0 6 4.5v-2A1.5 1.5 0 0 0 4.5 1Z"
          />
          <rect x="2" y="2" width="3" height="3" rx="0.95" fill={`url(#${id}-eye)`} />
        </g>
      ))}

      {/* Isotipo, white on a night plate, with clear space around it (brand guide §5). */}
      <g transform={`translate(${QUIET + logoStart} ${QUIET + logoStart})`}>
        <rect x="0.15" y="0.15" width={logo - 0.3} height={logo - 0.3} rx={logo * 0.24} fill="#090618" />
        <rect x="0.15" y="0.15" width={logo - 0.3} height={logo - 0.3} rx={logo * 0.24} fill="none" stroke="#7546FF" strokeWidth="0.18" opacity="0.9" />
        <image href={logoSrc} x={logo * 0.18} y={logo * 0.18} width={logo * 0.64} height={logo * 0.64} preserveAspectRatio="xMidYMid meet" />
      </g>
    </svg>
  );
}
