import { RuleTester } from "eslint";
import { describe, expect, it } from "vitest";

import rule, {
  toLogical,
} from "../eslint-rules/no-physical-tailwind-classes.js";

// RuleTester runs its cases through the test framework's hooks.
RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: "latest",
    sourceType: "module",
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

describe("toLogical", () => {
  it.each([
    ["ml-2", "ms-2"],
    ["mr-auto", "me-auto"],
    ["pl-4", "ps-4"],
    ["pr-[3px]", "pe-[3px]"],
    ["left-0", "inset-s-0"],
    ["right-1/2", "inset-e-1/2"],
    ["-left-2", "-inset-s-2"],
    ["-ml-1", "-ms-1"],
    ["text-left", "text-start"],
    ["text-right", "text-end"],
    ["float-left", "float-start"],
    ["clear-right", "clear-end"],
    ["border-l", "border-s"],
    ["border-r-2", "border-e-2"],
    ["border-l-red-500", "border-s-red-500"],
    ["rounded-l", "rounded-s"],
    ["rounded-r-lg", "rounded-e-lg"],
    ["rounded-tl", "rounded-ss"],
    ["rounded-tr-md", "rounded-se-md"],
    ["rounded-bl-none", "rounded-es-none"],
    ["rounded-br", "rounded-ee"],
    ["scroll-ml-4", "scroll-ms-4"],
    ["scroll-pr-2", "scroll-pe-2"],
    // Variants, important (both forms), arbitrary variants.
    ["md:ml-2", "md:ms-2"],
    ["md:hover:text-right", "md:hover:text-end"],
    ["data-[state=open]:pl-2", "data-[state=open]:ps-2"],
    ["!ml-2", "!ms-2"],
    ["ml-2!", "ms-2!"],
    ["md:-mr-4!", "md:-me-4!"],
    ["[&_.ml-2]:ml-2", "[&_.ml-2]:ms-2"],
  ])("%s -> %s", (physical, logical) => {
    expect(toLogical(physical)).toBe(logical);
  });

  it.each([
    "ms-2",
    "pe-4",
    "inset-s-0",
    "text-start",
    "border-s",
    "rounded-s-lg",
    // Lookalikes that are not physical sides.
    "border-lime-500",
    "border-red-500",
    "border-x",
    "rounded-lg",
    "rounded-full",
    "prose",
    "place-items-center",
    "mx-auto",
    "px-4",
    "inset-x-0",
    "text-lg",
    "[&_.ml-2]:block",
  ])("%s is not physical", (token) => {
    expect(toLogical(token)).toBeNull();
  });
});

ruleTester.run("no-physical-tailwind-classes", rule, {
  valid: [
    `<div className="ms-2 pe-4 text-start border-s rounded-e-lg" />`,
    `<div className="border-lime-500 rounded-lg mx-auto" />`,
    `cn("ms-2", { "pe-4": open }, ["text-end"])`,
    // Strings outside class attributes and helpers are not classes.
    `const label = "ml-2"; <div title="text-left" />`,
    `other("ml-2")`,
  ],
  invalid: [
    {
      code: `<div className="ml-2 text-right" />`,
      output: `<div className="ms-2 text-end" />`,
      errors: [
        {
          messageId: "physical",
          data: { physical: "ml-2", logical: "ms-2" },
        },
        {
          messageId: "physical",
          data: { physical: "text-right", logical: "text-end" },
        },
      ],
    },
    {
      code: `<div class="md:border-l rounded-tl" />`,
      output: `<div class="md:border-s rounded-ss" />`,
      errors: 2,
    },
    {
      code: "<div className={`pl-2 ${active ? 'mr-1' : 'ms-1'} left-0`} />",
      output:
        "<div className={`ps-2 ${active ? 'me-1' : 'ms-1'} inset-s-0`} />",
      errors: 3,
    },
    {
      code: `cn("pl-2", open && "pr-4", { "float-left": wide }, ["-mr-1"])`,
      output: `cn("ps-2", open && "pe-4", { "float-start": wide }, ["-me-1"])`,
      errors: 4,
    },
    {
      code: `cva("ml-2", { variants: { side: { start: "rounded-l-md" } } })`,
      output: `cva("ms-2", { variants: { side: { start: "rounded-s-md" } } })`,
      errors: 2,
    },
    {
      code: `<div className={cn("p-2", clsx("right-0!"))} />`,
      output: `<div className={cn("p-2", clsx("inset-e-0!"))} />`,
      errors: 1,
    },
  ],
});
