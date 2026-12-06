export function Logo({ dark = false, size = 22 }: { dark?: boolean; size?: number }) {
  const stroke = dark ? "#F6F3EC" : "#15131C";
  const side = dark ? "#5E5A66" : "#B8B2C2";
  return (
    <span className="flex items-center gap-2.5">
      <svg width={size * 2} height={size} viewBox="0 0 44 20" aria-hidden="true">
        <path d="M2 4 C 12 18, 32 18, 42 4" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        <circle cx="22" cy="14" r="4" fill="#E8A33D" />
        <circle cx="10" cy="11" r="3" fill={side} />
        <circle cx="34" cy="11" r="3" fill={side} />
      </svg>
      <span className="font-display font-bold" style={{ fontSize: size }}>
        Šnúra
      </span>
    </span>
  );
}
