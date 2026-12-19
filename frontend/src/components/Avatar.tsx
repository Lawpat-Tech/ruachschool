/* eslint-disable @next/next/no-img-element */
export function Avatar({ name, url, size = 40, className = "" }: { name: string; url?: string | null; size?: number; className?: string }) {
  if (url) return <img src={url} alt={name} width={size} height={size} style={{ width: size, height: size }} className={`shrink-0 rounded-full object-cover ${className}`} />;
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 4;
  const bg = ["bg-wine", "bg-flame", "bg-cross", "bg-wine-dark"][hue];
  return <span style={{ width: size, height: size, fontSize: Math.max(11, size / 2.8) }} className={`${bg} inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold text-cream ${className}`}>{initials}</span>;
}
