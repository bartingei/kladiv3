const base = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, "aria-hidden": true } as const;

export const HeartIcon = ({ filled = false }) => (
  <svg {...base} fill={filled ? "currentColor" : "none"}><path d="M12 20S4 15 4 9a4.200 4.200 0 0 1 8-2 4.200 4.200 0 0 1 8 2c0 6-8 11-8 11z" /></svg>
);
export const MenuIcon = () => <svg {...base}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
export const CartIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M1 2h4l1 4h17l-3 10H8L4 4H1zM8 18h11v1.500H8z" /><circle cx="9.500" cy="21" r="2" /><circle cx="18" cy="21" r="2" /></svg>;
export const SendIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23 1 1 13l6 3L19 5 10 17v6l4-4 5 2z" /></svg>;
export const TrashIcon = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 1h6l1 2h5v3H3V3h5zM4 8h16l-1 15H5z" /></svg>;
export const UserIcon = () => <svg {...base}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.500-6 8-6s8 2 8 6" /></svg>;
export const SearchIcon = () => <svg {...base}><circle cx="11" cy="11" r="6.500" /><path d="m16 16 5 5" /></svg>;
export const CloseIcon = () => <svg {...base}><path d="m5 5 14 14M19 5 5 19" /></svg>;
export const WhatsAppIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2a10 10 0 0 0-8.600 15L2 22l5.100-1.300A10 10 0 1 0 12 2zm0 18.200c-1.500 0-3-.4-4.200-1.200l-.3-.2-3 .8.800-2.900-.2-.3A8.200 8.200 0 1 1 12 20.200zm4.500-6.100c-.2-.1-1.500-.7-1.700-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.700 6.700 0 0 1-3.300-2.900c-.3-.4.300-.4.700-1.300.1-.2 0-.3 0-.4l-.8-1.800c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.300-.9.900-.9 2.100s.9 2.400 1 2.600c.1.200 1.800 2.700 4.300 3.800 1.600.700 2.200.700 3 .6.500-.1 1.500-.6 1.700-1.200.2-.6.2-1.100.1-1.200z" />
  </svg>
);
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span role="img" aria-label={`${value.toFixed(1)} out of 5 stars`} className="inline-flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" className={value >= n - 0.25 ? "text-gold" : "text-line"}>
          <path fill="currentColor" d="m10 1.500 2.600 5.500 6 .8-4.400 4.200 1.100 6-5.300-3-5.300 3 1.100-6L1.400 7.800l6-.8z" />
        </svg>
      ))}
    </span>
  );
}
