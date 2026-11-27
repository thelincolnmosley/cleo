/**
 * Preprocesses Markdown before passing it to `react-markdown` + `remark-math`:
 * 1. Leaves fenced code blocks and inline code spans untouched.
 * 2. Normalizes LaTeX bracket delimiters (`\(...\)` -> `$...$`, `\[...\]` -> `$$...$$`).
 * 3. Escapes literal currency dollar signs (e.g. `$5 and $10`, `$5-$10`) as `\$`
 *    so `remark-math` does not misinterpret them as inline math.
 */

const FENCE_OPEN_RE = /^[ ]{0,3}(`{3,}|~{3,})/;

function countPrecedingBackslashes(text: string, index: number): number {
  let count = 0;
  let i = index - 1;
  while (i >= 0 && text[i] === "\\") {
    count += 1;
    i -= 1;
  }
  return count;
}

function normalizeBracketMath(segment: string): string {
  let out = "";
  let i = 0;

  while (i < segment.length) {
    if (
      segment[i] === "\\" &&
      i + 1 < segment.length &&
      (segment[i + 1] === "[" || segment[i + 1] === "(") &&
      countPrecedingBackslashes(segment, i) % 2 === 0
    ) {
      const openChar = segment[i + 1];
      const closeChar = openChar === "[" ? "]" : ")";
      let j = i + 2;
      let closeIndex = -1;

      while (j < segment.length - 1) {
        if (
          segment[j] === "\\" &&
          segment[j + 1] === closeChar &&
          countPrecedingBackslashes(segment, j) % 2 === 0
        ) {
          closeIndex = j;
          break;
        }
        j += 1;
      }

      if (closeIndex !== -1) {
        const inner = segment.slice(i + 2, closeIndex);
        if (openChar === "[") {
          out += `$$${inner}$$`;
        } else {
          const trimmed = inner.trim();
          out += trimmed.length > 0 ? `$${trimmed}$` : "\\(\\)";
        }
        i = closeIndex + 2;
        continue;
      }
    }

    out += segment[i];
    i += 1;
  }

  return out;
}

function findClosingDoubleDollar(text: string, start: number): number {
  let j = start;
  while (j < text.length - 1) {
    if (text[j] === "\\") {
      j += 2;
      continue;
    }
    if (text[j] === "$" && text[j + 1] === "$") {
      return j;
    }
    j += 1;
  }
  return -1;
}

function findFirstSingleClosingDollar(text: string, start: number): number {
  let j = start;
  while (j < text.length) {
    const ch = text[j];
    if (ch === "\n" || ch === "\r") {
      return -1;
    }
    if (ch === "\\") {
      if (j + 1 < text.length && text[j + 1] !== "\n" && text[j + 1] !== "\r") {
        j += 2;
        continue;
      }
      return -1;
    }
    if (ch === "$") {
      return j;
    }
    j += 1;
  }
  return -1;
}

function protectCurrencyDollars(text: string): string {
  let out = "";
  let i = 0;

  while (i < text.length) {
    if (text[i] === "\\") {
      if (
        i + 1 < text.length &&
        (text[i + 1] === "\\" || text[i + 1] === "$")
      ) {
        out += text.slice(i, i + 2);
        i += 2;
        continue;
      }
      out += text[i];
      i += 1;
      continue;
    }

    if (text[i] === "$") {
      if (i + 1 < text.length && text[i + 1] === "$") {
        const closeIdx = findClosingDoubleDollar(text, i + 2);
        if (closeIdx !== -1) {
          out += text.slice(i, closeIdx + 2);
          i = closeIdx + 2;
        } else {
          out += "\\$\\$";
          i += 2;
        }
        continue;
      }

      const nextChar = text[i + 1];
      const hasValidOpening =
        nextChar !== undefined &&
        nextChar !== "\n" &&
        nextChar !== "\r" &&
        !/\s/.test(nextChar) &&
        nextChar !== "$";

      if (!hasValidOpening) {
        out += "\\$";
        i += 1;
        continue;
      }

      const closeIdx = findFirstSingleClosingDollar(text, i + 1);
      if (closeIdx === -1) {
        out += "\\$";
        i += 1;
        continue;
      }

      const isSingleDollar =
        closeIdx + 1 >= text.length || text[closeIdx + 1] !== "$";
      const prevChar = text[closeIdx - 1];
      const afterChar = text[closeIdx + 1];
      const hasValidClosing =
        isSingleDollar &&
        !/\s/.test(prevChar) &&
        (afterChar === undefined ||
          (!/[0-9]/.test(afterChar) && afterChar !== "\\"));

      if (hasValidClosing) {
        out += text.slice(i, closeIdx + 1);
        i = closeIdx + 1;
      } else {
        out += "\\$";
        i += 1;
      }
      continue;
    }

    out += text[i];
    i += 1;
  }

  return out;
}

function processNonFencedSegment(segment: string): string {
  let out = "";
  let i = 0;
  let plainStart = 0;

  while (i < segment.length) {
    if (segment[i] === "`") {
      let tickCount = 0;
      while (i + tickCount < segment.length && segment[i + tickCount] === "`") {
        tickCount += 1;
      }

      // Find a matching closing run of exact length `tickCount`.
      let j = i + tickCount;
      let closeStart = -1;
      while (j < segment.length) {
        if (segment[j] === "`") {
          let runLength = 0;
          while (
            j + runLength < segment.length &&
            segment[j + runLength] === "`"
          ) {
            runLength += 1;
          }
          if (runLength === tickCount) {
            closeStart = j;
            break;
          }
          j += runLength;
          continue;
        }
        j += 1;
      }

      if (closeStart !== -1) {
        if (i > plainStart) {
          out += protectCurrencyDollars(
            normalizeBracketMath(segment.slice(plainStart, i)),
          );
        }
        const closeEnd = closeStart + tickCount;
        out += segment.slice(i, closeEnd);
        i = closeEnd;
        plainStart = closeEnd;
        continue;
      }

      i += tickCount;
      continue;
    }

    i += 1;
  }

  if (plainStart < segment.length) {
    out += protectCurrencyDollars(
      normalizeBracketMath(segment.slice(plainStart)),
    );
  }

  return out;
}

export function preprocessMathMarkdown(markdown: string): string {
  if (!markdown) return markdown;

  const lines = markdown.split(/(\r?\n)/);
  const resultParts: string[] = [];
  let plainBuffer = "";
  let activeFenceChar: string | null = null;
  let activeFenceLength = 0;

  for (let idx = 0; idx < lines.length; idx += 2) {
    const line = lines[idx] ?? "";
    const newline = lines[idx + 1] ?? "";
    const lineWithNewline = line + newline;

    if (activeFenceChar !== null) {
      resultParts.push(lineWithNewline);
      const closeMatch = line.match(/^[ ]{0,3}(`{3,}|~{3,})[ ]*$/);
      if (
        closeMatch &&
        closeMatch[1][0] === activeFenceChar &&
        closeMatch[1].length >= activeFenceLength
      ) {
        activeFenceChar = null;
        activeFenceLength = 0;
      }
      continue;
    }

    const openMatch = line.match(FENCE_OPEN_RE);
    if (openMatch) {
      const fence = openMatch[1];
      const fenceChar = fence[0];
      const rest = line.slice(openMatch[0].length);
      // Backtick info strings cannot contain backticks per CommonMark.
      const validOpen = fenceChar !== "`" || !rest.includes("`");
      if (validOpen) {
        if (plainBuffer.length > 0) {
          resultParts.push(processNonFencedSegment(plainBuffer));
          plainBuffer = "";
        }
        activeFenceChar = fenceChar;
        activeFenceLength = fence.length;
        resultParts.push(lineWithNewline);
        continue;
      }
    }

    plainBuffer += lineWithNewline;
  }

  if (plainBuffer.length > 0) {
    resultParts.push(processNonFencedSegment(plainBuffer));
  }

  return resultParts.join("");
}
