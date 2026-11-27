import { describe, expect, it } from "vitest";
import { preprocessMathMarkdown } from "./markdown-math";

describe("preprocessMathMarkdown", () => {
  it("preserves inline and display dollar math", () => {
    const input =
      "Inline $x + y = z$ and $\\rightarrow$ $\\sim\\sim\\sim\\sim$ $\\text{m m m m}$ $\\uparrow$.\n\n$$\na^2 + b^2 = c^2\n$$";
    expect(preprocessMathMarkdown(input)).toBe(input);
  });

  it("normalizes \\(...\\) and \\[...\\] delimiters", () => {
    expect(preprocessMathMarkdown("Solve \\( x + 1 = 2 \\) today.")).toBe(
      "Solve $x + 1 = 2$ today.",
    );
    expect(
      preprocessMathMarkdown("\\[\n\\frac{1}{2} + \\frac{1}{2} = 1\n\\]"),
    ).toBe("$$\n\\frac{1}{2} + \\frac{1}{2} = 1\n$$");
  });

  it("escapes currency dollar signs while keeping real math on the same line", () => {
    expect(preprocessMathMarkdown("Costs $5 and $10, so $x = 15$.")).toBe(
      "Costs \\$5 and \\$10, so $x = 15$.",
    );
    expect(preprocessMathMarkdown("Price range is $5-$10.")).toBe(
      "Price range is \\$5-\\$10.",
    );
    expect(preprocessMathMarkdown("Just $5.00 today.")).toBe(
      "Just \\$5.00 today.",
    );
  });

  it("handles mid-stream incomplete dollar math without throwing", () => {
    expect(preprocessMathMarkdown("$\\frac{1")).toBe("\\$\\frac{1");
  });

  it("leaves fenced code blocks and inline code spans untouched", () => {
    const md = [
      "Use `$x$` or `\\(y\\)` or `` `$5` `` inline.",
      "",
      "```latex",
      "$\\rightarrow$",
      "\\[x + 1\\]",
      "Costs $5 and $10",
      "```",
      "",
      "~~~bash",
      "echo $HOME and $5",
      "~~~",
    ].join("\n");

    expect(preprocessMathMarkdown(md)).toBe(md);
  });
});
