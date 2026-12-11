import { TranslationEntryAttempt } from "../drivers/serverDriver";

export const sameAttempts = (
  a: TranslationEntryAttempt[],
  b: TranslationEntryAttempt[],
): boolean => {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = a.length - 1; i >= 0; i--) {
    const x = a[i];
    const y = b[i];
    if (
      x.from_cache !== y.from_cache ||
      x.label !== y.label ||
      x.jp !== y.jp ||
      x.translation !== y.translation
    ) {
      return false;
    }
  }
  return true;
};