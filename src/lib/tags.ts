/** Normalizes a tag: lowercase, no leading #, spaces become dashes. */
export function normalizeTag(raw: string): string {
  return raw.trim().replace(/^#+/, '').toLowerCase().replace(/\s+/g, '-')
}
