/**
 * Splits pasted or typed text into one task per line.
 * Strips list markers people paste from notes apps: "- ", "* ", "• ", "1. ", "[ ] ", "- [x] ".
 */
export function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^\s*(?:[-*•‣◦▪]|\d+[.)])\s+/, '')
        .replace(/^\s*\[[ xX]?\]\s*/, '')
        .trim(),
    )
    .filter(Boolean)
}
