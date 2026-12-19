"use client";
/** WhatsApp link with a message already typed. Nigerian numbers like 0803… become 234803…. */
export function waLink(phone: string, text: string): string {
  let d = phone.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0")) d = "234" + d.slice(1);
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}

export function WhatsAppButton({ phone, text, label = "WhatsApp", className = "" }: { phone?: string | null; text: string; label?: string; className?: string }) {
  if (!phone) return null;
  return (
    <a href={waLink(phone, text)} target="_blank" rel="noreferrer"
      className={`inline-flex items-center gap-1 rounded-full bg-[#1f8a4c] px-3 py-1 text-xs font-semibold text-white hover:bg-[#18703d] ${className}`}>
      <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.6 2 1.1 1 2 1.3 2.3 1.4.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.3Z"/></svg>
      {label}
    </a>
  );
}
