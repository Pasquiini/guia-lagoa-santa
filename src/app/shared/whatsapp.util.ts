export function toE164(brNumber: string, defaultCountry = '55'): string | null {
  if (!brNumber) return null;
  const digits = brNumber.replace(/\D+/g, '');
  const withDDI = digits.startsWith(defaultCountry) ? digits : defaultCountry + digits;
  return withDDI.replace(/^55(0+)/, '55');
}

export function waLink(number: string, message?: string) {
  const n = toE164(number);
  if (!n) return null;
  const base = `https://wa.me/${n}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
