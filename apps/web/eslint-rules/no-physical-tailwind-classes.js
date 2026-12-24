// @ts-check

/**
 * Fails on physical Tailwind classes (ml-2, left-0, text-right, ...) and
 * points to the logical ones (ms-2, inset-s-0, text-end, ...), which flip
 * with the text direction, so the same markup works in Arabic (RTL) and
 * English (LTR). Autofixable.
 *
 * Checks string literals and template literals in className/class
 * attributes and in the arguments of class helpers (cn, clsx, cva, ...),
 * including nested arrays, objects (keys and values), conditionals and
 * logical expressions. A class stored in a variable elsewhere is not seen.
 */

/** Physical prefix -> logical prefix. `bare`: the prefix alone is a class too. */
const PREFIXES = [
  { physical: "scroll-ml", logical: "scroll-ms" },
  { physical: "scroll-mr", logical: "scroll-me" },
  { physical: "scroll-pl", logical: "scroll-ps" },
  { physical: "scroll-pr", logical: "scroll-pe" },
  { physical: "ml", logical: "ms" },
  { physical: "mr", logical: "me" },
  { physical: "pl", logical: "ps" },
  { physical: "pr", logical: "pe" },
  // Tailwind 4.2 deprecated start-*/end-* in favor of inset-s-*/inset-e-*.
  { physical: "left", logical: "inset-s" },
  { physical: "right", logical: "inset-e" },
  { physical: "border-l", logical: "border-s", bare: true },
  { physical: "border-r", logical: "border-e", bare: true },
  { physical: "rounded-tl", logical: "rounded-ss", bare: true },
  { physical: "rounded-tr", logical: "rounded-se", bare: true },
  { physical: "rounded-bl", logical: "rounded-es", bare: true },
  { physical: "rounded-br", logical: "rounded-ee", bare: true },
  { physical: "rounded-l", logical: "rounded-s", bare: true },
  { physical: "rounded-r", logical: "rounded-e", bare: true },
];

/** Whole utilities with no value. */
const EXACT = new Map([
  ["text-left", "text-start"],
  ["text-right", "text-end"],
  ["float-left", "float-start"],
  ["float-right", "float-end"],
  ["clear-left", "clear-start"],
  ["clear-right", "clear-end"],
]);

const CLASS_HELPERS = new Set(["cn", "clsx", "cva", "cx", "twMerge", "twJoin"]);
const CLASS_ATTRIBUTES = new Set(["className", "class"]);

/**
 * Splits "md:hover:ml-2" into ["md:hover:", "ml-2"]: the variants end at the
 * last ":" outside brackets, so "[&_.ml-2]:ml-2" keeps its selector as is.
 *
 * @param {string} token
 */
function splitVariants(token) {
  let depth = 0;
  let cut = -1;
  for (let i = 0; i < token.length; i++) {
    const char = token[i];
    if (char === "[" || char === "(") depth++;
    else if (char === "]" || char === ")") depth--;
    else if (char === ":" && depth === 0) cut = i;
  }
  return [token.slice(0, cut + 1), token.slice(cut + 1)];
}

/**
 * The logical version of a class, or null if it isn't a physical one.
 *
 * @param {string} token
 * @returns {string | null}
 */
export function toLogical(token) {
  const [variants, utility] = splitVariants(token);
  let core = utility;
  let before = "";
  let after = "";
  // Important: "!ml-2" (Tailwind 3) or "ml-2!" (Tailwind 4).
  if (core.startsWith("!")) {
    before = "!";
    core = core.slice(1);
  }
  if (core.endsWith("!")) {
    after = "!";
    core = core.slice(0, -1);
  }
  // Negative values: "-ml-2".
  if (core.startsWith("-")) {
    before += "-";
    core = core.slice(1);
  }

  const exact = EXACT.get(core);
  if (exact !== undefined) {
    return `${variants}${before}${exact}${after}`;
  }
  for (const { physical, logical, bare } of PREFIXES) {
    if (
      core.startsWith(`${physical}-`) ||
      (bare === true && core === physical)
    ) {
      return `${variants}${before}${logical}${core.slice(physical.length)}${after}`;
    }
  }
  return null;
}

/** @type {import("eslint").Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Use logical Tailwind classes (ms-, pe-, inset-s-, text-end, ...) instead of physical ones, so layouts flip in RTL.",
    },
    fixable: "code",
    schema: [],
    messages: {
      physical:
        'Use the logical class "{{logical}}" instead of "{{physical}}": physical sides don\'t flip in right-to-left languages like Arabic.',
    },
  },
  create(context) {
    const sourceCode = context.sourceCode;

    /**
     * Reports each physical class in a string, with a fix for that class only.
     *
     * @param {string} text the string's content as written in the source
     * @param {number} start offset of `text` in the file
     */
    function checkText(text, start) {
      for (const match of text.matchAll(/\S+/g)) {
        const physical = match[0];
        const logical = toLogical(physical);
        if (logical === null) continue;
        const from = start + match.index;
        const to = from + physical.length;
        context.report({
          loc: {
            start: sourceCode.getLocFromIndex(from),
            end: sourceCode.getLocFromIndex(to),
          },
          messageId: "physical",
          data: { physical, logical },
          fix: (fixer) => fixer.replaceTextRange([from, to], logical),
        });
      }
    }

    /** @param {any} node */
    function visit(node) {
      if (node === null || node === undefined) return;
      switch (node.type) {
        case "Literal":
          if (typeof node.value === "string") {
            // Between the quotes, as written (escapes included).
            const raw = sourceCode.getText(node).slice(1, -1);
            checkText(raw, node.range[0] + 1);
          }
          break;
        case "TemplateLiteral":
          for (const quasi of node.quasis) {
            // A quasi's range includes its delimiters: "`" or "}" before,
            // and "`" or "${" after.
            const end = quasi.range[1] - (quasi.tail ? 1 : 2);
            checkText(quasi.value.raw, end - quasi.value.raw.length);
          }
          for (const expression of node.expressions) visit(expression);
          break;
        case "JSXExpressionContainer":
          visit(node.expression);
          break;
        case "ArrayExpression":
          for (const element of node.elements) visit(element);
          break;
        case "ObjectExpression":
          for (const property of node.properties) {
            if (property.type === "Property") {
              visit(property.key);
              visit(property.value);
            }
          }
          break;
        case "ConditionalExpression":
          visit(node.consequent);
          visit(node.alternate);
          break;
        case "LogicalExpression":
          visit(node.left);
          visit(node.right);
          break;
        case "CallExpression":
          // Nested helpers are checked by the CallExpression visitor below.
          break;
        default:
          break;
      }
    }

    return {
      /** @param {any} node */
      JSXAttribute(node) {
        if (
          node.name.type === "JSXIdentifier" &&
          CLASS_ATTRIBUTES.has(node.name.name)
        ) {
          visit(node.value);
        }
      },
      /** @param {any} node */
      CallExpression(node) {
        if (
          node.callee.type === "Identifier" &&
          CLASS_HELPERS.has(node.callee.name)
        ) {
          for (const argument of node.arguments) visit(argument);
        }
      },
    };
  },
};

export default rule;
