import { HttpError } from './errors.ts';

export function requireText(value: unknown, field: string, limit: number): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text || text.length > limit) {
    throw new HttpError(400, `Expected ${field} (1-${limit} characters)`);
  }
  return text;
}
