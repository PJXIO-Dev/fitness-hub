/**
 * Evenly spaced, round axis values that cover every reading.
 * Bars pass zero, because their length only reads correctly from a zero baseline.
 */
export function axisTicks(values, { zero = false, intervals = 4 } = {}) {
  if (!values.length) return [];
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (zero) min = Math.min(0, min);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const rough = (max - min) / intervals;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = power * [1, 2, 5, 10].find(n => n * power >= rough * 0.999);
  const first = Math.floor(min / step + 1e-9);
  const last = Math.ceil(max / step - 1e-9);
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
}
