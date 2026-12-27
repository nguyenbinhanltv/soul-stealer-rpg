export class RuleError extends Error {}
export function requireRule(ok: unknown, message: string): asserts ok {
  if (!ok) throw new RuleError(message);
}
