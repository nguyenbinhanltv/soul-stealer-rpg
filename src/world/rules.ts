/** How long a deleted fighter can still be kept. The owner's decision of 28/12/2026. */
export const eraseDays = 30;
export class RuleError extends Error {}
export function requireRule(ok: unknown, message: string): asserts ok {
  if (!ok) throw new RuleError(message);
}
