"use client";

import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { preprocessMathMarkdown } from "@/lib/markdown-math";
import { isAllowedKidSafeUrl } from "@/lib/safe-urls";

interface MarkdownMessageProps {
  content: string;
}

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 className="mt-4 mb-2 font-display text-[20px] leading-snug font-bold text-cleo-ink first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-4 mb-2 font-display text-[17.5px] leading-snug font-bold text-cleo-ink first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-3.5 mb-1.5 font-display text-[15.5px] leading-snug font-bold text-cleo-ink first:mt-0">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="mt-3 mb-1 font-display text-[14.5px] font-bold text-cleo-ink first:mt-0">
      {children}
    </h4>
  ),
  p: ({ children }) => (
    <p className="mt-3 text-[15px] leading-[1.7] text-cleo-ink first:mt-0">
      {children}
    </p>
  ),
  ul: ({ children }) => (
    <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-[15px] leading-[1.7] text-cleo-ink marker:text-cleo-blue first:mt-0">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mt-2.5 list-decimal space-y-1.5 pl-5 text-[15px] leading-[1.7] text-cleo-ink marker:font-semibold marker:text-cleo-blue first:mt-0">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-0.5">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold text-cleo-ink">{children}</strong>
  ),
  em: ({ children }) => <em className="italic text-cleo-ink">{children}</em>,
  del: ({ children }) => (
    <del className="text-cleo-muted line-through">{children}</del>
  ),
  blockquote: ({ children }) => (
    <blockquote className="mt-3 rounded-r-xl border-l-[3px] border-cleo-blue bg-cleo-sidebar py-2 pr-4 pl-3.5 text-[14.5px] text-cleo-ink-secondary first:mt-0">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-4 border-t border-cleo-border" />,
  a: ({ href, children }) => {
    if (!isAllowedKidSafeUrl(href)) {
      return <span className="font-medium text-cleo-ink">{children}</span>;
    }

    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-cleo-blue-strong underline decoration-cleo-blue/40 underline-offset-2 transition-colors hover:text-cleo-blue-hover hover:decoration-cleo-blue-strong"
      >
        {children}
      </a>
    );
  },
  img: ({ alt }) => {
    if (typeof alt === "string" && alt.trim().length > 0) {
      return <span className="italic text-cleo-muted">{alt}</span>;
    }
    return null;
  },
  pre: ({ children }) => (
    <pre className="mt-3 overflow-x-auto rounded-[14px] border border-cleo-border bg-cleo-sidebar p-3.5 font-mono text-[13px] leading-relaxed text-cleo-ink first:mt-0 [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-inherit">
      {children}
    </pre>
  ),
  code: ({ className, children, ...props }) => {
    const isBlock =
      typeof className === "string" && className.includes("language-");
    if (isBlock) {
      return (
        <code className={`font-mono text-[13px] ${className}`} {...props}>
          {children}
        </code>
      );
    }

    return (
      <code
        className="rounded-md bg-cleo-code-bg px-1.5 py-0.5 font-mono text-[13px] text-cleo-code-ink"
        {...props}
      >
        {children}
      </code>
    );
  },
  table: ({ children }) => (
    <div className="mt-3 overflow-x-auto rounded-[12px] border border-cleo-border first:mt-0">
      <table className="w-full border-collapse text-left text-[13.5px]">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="border-b border-cleo-border bg-cleo-sidebar text-cleo-ink">
      {children}
    </thead>
  ),
  th: ({ children }) => (
    <th className="px-3 py-2 font-semibold text-cleo-ink">{children}</th>
  ),
  td: ({ children }) => (
    <td className="border-t border-cleo-border px-3 py-2 text-cleo-ink">
      {children}
    </td>
  ),
};

export function MarkdownMessage({ content }: MarkdownMessageProps) {
  const processedContent = preprocessMathMarkdown(content);

  return (
    <div className="cleo-markdown min-w-0 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
        components={markdownComponents}
      >
        {processedContent}
      </ReactMarkdown>
    </div>
  );
}
