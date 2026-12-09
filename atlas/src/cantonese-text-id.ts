// A compact content ID, not a security primitive. The build checks the whole
// corpus for collisions and emits a new path whenever a paragraph is edited.
export function cantoneseTextId(input: string): string {
  const text = input.trim().normalize('NFC');
  let a = 2166136261, b = 5381;
  for (let i = 0; i < text.length; i++) {
    const n = text.charCodeAt(i);
    a = Math.imul(a ^ n, 16777619);
    b = Math.imul(b, 33) ^ n;
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}
