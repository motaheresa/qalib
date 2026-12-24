import type { Rule } from "eslint";

declare const rule: Rule.RuleModule;
export default rule;
export function toLogical(token: string): string | null;
