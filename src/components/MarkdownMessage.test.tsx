import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MarkdownMessage } from "./MarkdownMessage";

describe("MarkdownMessage", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders headings, lists, emphasis, inline code, code blocks, and GFM tables", () => {
    const md = [
      "## Fun Space Facts",
      "",
      "Venus has a **super long** day and *thick* clouds. Try `print('hi')`!",
      "",
      "- Mercury",
      "- Venus",
      "",
      "```python",
      "print('Hello, stars!')",
      "```",
      "",
      "| Planet | Moons |",
      "| --- | --- |",
      "| Earth | 1 |",
    ].join("\n");

    render(<MarkdownMessage content={md} />);

    expect(
      screen.getByRole("heading", { level: 2, name: /fun space facts/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("super long").tagName).toBe("STRONG");
    expect(screen.getByText("thick").tagName).toBe("EM");
    expect(screen.getByText("print('hi')").tagName).toBe("CODE");
    expect(screen.getByText("Mercury")).toBeInTheDocument();
    expect(screen.getByText("print('Hello, stars!')")).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("Earth")).toBeInTheDocument();
  });

  it("renders only allowlisted HTTPS links and neutralizes non-allowlisted, HTTP, and unsafe links", () => {
    const md = [
      "[NASA](https://www.nasa.gov)",
      "[HTTP NASA](http://www.nasa.gov)",
      "[Unknown Site](https://example.com)",
      "[Click](javascript:alert('xss'))",
    ].join(" and ");

    render(<MarkdownMessage content={md} />);

    const safeLink = screen.getByRole("link", { name: "NASA" });
    expect(safeLink).toHaveAttribute("href", "https://www.nasa.gov");
    expect(safeLink).toHaveAttribute("target", "_blank");
    expect(safeLink).toHaveAttribute("rel", "noopener noreferrer");

    for (const label of ["HTTP NASA", "Unknown Site", "Click"]) {
      expect(
        screen.queryByRole("link", { name: label }),
      ).not.toBeInTheDocument();
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it("blocks external markdown images and renders alt text as plain span", () => {
    const md = "Check this out: ![Rocket photo](https://example.com/pixel.png)";

    const { container } = render(<MarkdownMessage content={md} />);

    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("Rocket photo")).toBeInTheDocument();
  });

  it("renders inline LaTeX expressions from explanations via KaTeX", () => {
    const md = [
      "- **Red & Yellow Light** $\\rightarrow$ $\\sim\\sim\\sim\\sim$ $\\rightarrow$",
      "- **Blue Light** $\\rightarrow$ $\\text{m m m m}$ $\\rightarrow$ BOOM!",
      "",
      "STEP 4: Your Eyes [ YOU ] $\\uparrow$",
    ].join("\n");

    const { container } = render(<MarkdownMessage content={md} />);

    const katexNodes = container.querySelectorAll(".katex");
    expect(katexNodes.length).toBe(7);

    const katexHtmlNodes = container.querySelectorAll(".katex-html");
    for (const node of katexHtmlNodes) {
      expect(node.textContent).not.toContain("\\rightarrow");
      expect(node.textContent).not.toContain("\\uparrow");
      expect(node.textContent).not.toContain("\\sim");
      expect(node.textContent).not.toContain("\\text");
    }
    expect(container.textContent).toContain("m m m m");
  });

  it("renders display math and bracket delimiters without wrapping in <pre>", () => {
    const md = [
      "Inline \\( x + 1 = 2 \\) math.",
      "",
      "$$",
      "a^2 + b^2 = c^2",
      "$$",
      "",
      "\\[",
      "\\frac{1}{2}",
      "\\]",
    ].join("\n");

    const { container } = render(<MarkdownMessage content={md} />);

    expect(container.querySelectorAll(".katex-display").length).toBe(2);
    expect(container.querySelectorAll(".katex").length).toBe(3);
    expect(container.querySelector("pre")).toBeNull();
  });

  it("preserves currency values as literal text without KaTeX rendering", () => {
    const md = "A notebook costs $5 and a pencil costs $2, or $5-$10 total.";

    const { container } = render(<MarkdownMessage content={md} />);

    expect(container.querySelectorAll(".katex").length).toBe(0);
    expect(container.textContent).toContain(
      "A notebook costs $5 and a pencil costs $2, or $5-$10 total.",
    );
  });

  it("keeps dollar signs inside inline code and fenced code blocks unrendered", () => {
    const md = [
      "Write `$\\rightarrow$` in markdown.",
      "",
      "```tex",
      "$a + b = c$",
      "```",
    ].join("\n");

    const { container } = render(<MarkdownMessage content={md} />);

    expect(container.querySelectorAll(".katex").length).toBe(0);
    expect(screen.getByText("$\\rightarrow$").tagName).toBe("CODE");
    expect(screen.getByText("$a + b = c$")).toBeInTheDocument();
  });

  it("handles malformed and partial streaming LaTeX gracefully", () => {
    const md = "Partial $\\frac{1 and unknown $\\invalidcmd{x}$!";

    const { container } = render(<MarkdownMessage content={md} />);

    expect(container.textContent).toContain("Partial");
    expect(container.querySelectorAll(".katex").length).toBeGreaterThanOrEqual(
      1,
    );
  });
});
