export const COUNT_KEYS = ['done_n', 'goal_n', 'unit'];
export const COUNT_SAVE = false;
const str = v => v === undefined || v === null ? '' : String(v).trim();
const whole = v => /^\d{1,7}$/.test(v) ? Number(v) : null;
export function readCount(done, goal, unit) {
  const d = str(done), g = str(goal), u = str(unit), bad = (field, why) => ({p: null, field, why});
  if (!d && !g) return u ? bad('unit', '수 두 칸을 먼저 적으세요') : {p: null};
  if (d && whole(d) === null) return bad('done_n', '끝낸 수에는 0 이상 숫자만 적으세요');
  if (g && whole(g) === null) return bad('goal_n', '목표 수에는 1 이상 숫자만 적으세요');
  if (g && whole(g) === 0) return bad('goal_n', '목표 수는 1 이상이어야 합니다');
  if (!g) return bad('goal_n', '목표 수도 적으세요');
  if (!d) return bad('done_n', '끝낸 수도 적으세요 · 아직이면 0');
  if (whole(d) > whole(g)) return bad('done_n', '끝낸 수가 목표 수보다 큽니다 · 목표 수를 먼저 고치세요');
  if ([...u].length > 8) return bad('unit', '단위는 8자까지');
  return {p: {n: whole(d), all: whole(g), unit: u}};
}
export const countOf = x => !x ? null : readCount(x.done_n ?? x['끝낸수'], x.goal_n ?? x['목표수'], x.done_n === undefined && x['끝낸수'] === undefined ? '' : x.unit ?? x['단위']).p;
export const pct = p => Math.floor(100 * p.n / p.all);
export function sumCount(L) { const P = L.filter(Boolean); return P.length && P[0].unit && P.every(p => p.unit === P[0].unit) ? {n: P.reduce((a, p) => a + p.n, 0), all: P.reduce((a, p) => a + p.all, 0), unit: P[0].unit, of: P.length} : null; }
