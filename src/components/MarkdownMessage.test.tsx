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

  it("renders safe http/https links and neutralizes unsafe protocols", () => {
    const md =
      "[NASA](https://www.nasa.gov) and [Click](javascript:alert('xss'))";

    render(<MarkdownMessage content={md} />);

    const safeLink = screen.getByRole("link", { name: "NASA" });
    expect(safeLink).toHaveAttribute("href", "https://www.nasa.gov");
    expect(safeLink).toHaveAttribute("target", "_blank");
    expect(safeLink).toHaveAttribute("rel", "noopener noreferrer");

    expect(
      screen.queryByRole("link", { name: "Click" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Click")).toBeInTheDocument();
  });
});
