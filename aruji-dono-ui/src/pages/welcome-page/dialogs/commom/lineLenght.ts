export const MIN_LINE_LENGTH = 30;
export const MAX_LINE_LENGTH = 126;
export const UMA_LINE_LENGTH = 49;

export const isValidLineLength = (value: string) => {
  const n = Number(value);
  return n === 0 || (Number.isInteger(n) && n >= MIN_LINE_LENGTH && n <= MAX_LINE_LENGTH);
};