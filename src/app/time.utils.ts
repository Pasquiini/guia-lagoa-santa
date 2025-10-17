export type OpeningHours = Record<string, [string, string][]>; // { mon: [["09:00","18:00"], ...] }

export function isOpenNow(oh?: OpeningHours, tzOffsetMinutes?: number): boolean {
  if (!oh) return false;
  // pega horário local do navegador; se quiser forçar fuso, aplique tzOffsetMinutes
  const now = new Date();
  if (typeof tzOffsetMinutes === 'number') {
    const localOffset = now.getTimezoneOffset();
    now.setMinutes(now.getMinutes() - localOffset + tzOffsetMinutes);
  }
  const dayIdx = now.getDay(); // 0=Dom,1=Seg,...6=Sáb
  const dayKey = ['sun','mon','tue','wed','thu','fri','sat'][dayIdx];
  const ranges = (oh as any)[dayKey] as [string, string][] | undefined;
  if (!ranges?.length) return false;

  const pad = (n:number)=> n.toString().padStart(2,'0');
  const cur = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return ranges.some(([start,end]) => start <= cur && cur <= end);
}
