import { normalizeDecimal, parseQuantity } from "../today/numbers";

/** Suma exacta de milésimas para que diez toques de 0.1 den 1. */
export function addQuantity(current: string, increment: string): string | null {
  const a = parseQuantity(current);
  const b = parseQuantity(increment);
  if (!a.ok || !b.ok || b.value === null) return null;
  const milli = (s: string) => {
    const [whole = "0", fraction = ""] = s.split(".");
    return BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, "0"));
  };
  const sum = milli(a.value ?? "0") + milli(b.value);
  return normalizeDecimal(`${sum / 1000n}.${String(sum % 1000n).padStart(3, "0")}`);
}
