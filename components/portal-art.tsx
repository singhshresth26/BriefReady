// The two curtains share a curve. Each successive line shifts its control
// points to make a fold without moving individual paths while scrolling.
const folds = Array.from({ length: 56 }, (_, i) => {
  const t = i / 55;
  const x = Math.round(380 * t);
  const y = Math.round(430 * t);
  return `M-40 ${108 + y} C${410 - x} ${Math.round(260 - y / 3)} ${-210 + x} ${Math.round(700 + y / 3)} ${530 + x} 940`;
});

export function PortalArt() {
  return (
    <div className="portal-art" aria-hidden="true">
      <div className="inside">
        <svg viewBox="0 0 900 900" fill="none">
          <defs>
            <linearGradient id="portal-light" x1="0" y1="0" x2="1" y2="1">
              <stop stopColor="#ffa460" />
              <stop offset=".53" stopColor="#f9ddad" stopOpacity=".32" />
              <stop offset="1" stopColor="#68dfdc" />
            </linearGradient>
          </defs>
          <g stroke="url(#portal-light)" strokeWidth="1.1">
            {Array.from({ length: 48 }, (_, i) => (
              <ellipse
                key={i}
                cx="450"
                cy="450"
                rx={208 + i * 4}
                ry={132 + i * 3}
                transform={`rotate(${-36 + i * 2.8} 450 450)`}
              />
            ))}
          </g>
        </svg>
      </div>
      {(["left", "right"] as const).map((side) => (
        <div key={side} className={`door ${side}-door`}>
          <svg viewBox="0 0 720 900" preserveAspectRatio="none" fill="none">
            <defs>
              <linearGradient id={side + "-light"} x1="0" x2="0.85" y1="0" y2="1">
                <stop stopColor="currentColor" stopOpacity=".14" />
                <stop offset=".29" stopColor="currentColor" />
                <stop offset=".65" stopColor="currentColor" stopOpacity=".42" />
                <stop offset="1" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            <g stroke={`url(#${side}-light)`}>
              {folds.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  strokeWidth="1"
                  strokeOpacity={0.15 + 0.68 * Math.sin((i * Math.PI) / 55)}
                />
              ))}
            </g>
          </svg>
        </div>
      ))}
    </div>
  );
}
