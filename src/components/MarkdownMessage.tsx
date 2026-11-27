"use client";

import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface MarkdownMessageProps {
  content: string;
}

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 className="mt-4 mb-2 font-display text-[20px] leading-snug font-bold text-[#0f172a] first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-4 mb-2 font-display text-[17.5px] leading-snug font-bold text-[#0f172a] first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-3.5 mb-1.5 font-display text-[15.5px] leading-snug font-bold text-[#0f172a] first:mt-0">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="mt-3 mb-1 font-display text-[14.5px] font-bold text-[#0f172a] first:mt-0">
      {children}
    </h4>
  ),
  p: ({ children }) => (
    <p className="mt-3 text-[15px] leading-[1.7] text-[#0f172a] first:mt-0">
      {children}
    </p>
  ),
  ul: ({ children }) => (
    <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-[15px] leading-[1.7] text-[#0f172a] marker:text-[#3b82f6] first:mt-0">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mt-2.5 list-decimal space-y-1.5 pl-5 text-[15px] leading-[1.7] text-[#0f172a] marker:font-semibold marker:text-[#3b82f6] first:mt-0">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-0.5">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold text-[#0f172a]">{children}</strong>
  ),
  em: ({ children }) => <em className="italic text-[#0f172a]">{children}</em>,
  del: ({ children }) => (
    <del className="text-[#52637a] line-through">{children}</del>
  ),
  blockquote: ({ children }) => (
    <blockquote className="mt-3 rounded-r-xl border-l-[3px] border-[#3b82f6] bg-[#f6f9fd] py-2 pr-4 pl-3.5 text-[14.5px] text-[#334155] first:mt-0">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-4 border-t border-[#e1eaf6]" />,
  a: ({ href, children }) => {
    const isSafeUrl =
      typeof href === "string" &&
      (href.startsWith("https://") || href.startsWith("http://"));

    if (!isSafeUrl) {
      return <span className="font-medium text-[#0f172a]">{children}</span>;
    }

    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-[#2563eb] underline decoration-[#3b82f6]/40 underline-offset-2 transition-colors hover:text-[#1d4ed8] hover:decoration-[#2563eb]"
      >
        {children}
      </a>
    );
  },
  pre: ({ children }) => (
    <pre className="mt-3 overflow-x-auto rounded-[14px] border border-[#e1eaf6] bg-[#f6f9fd] p-3.5 font-mono text-[13px] leading-relaxed text-[#0f172a] first:mt-0 [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-inherit">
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
        className="rounded-md bg-[#edf3fb] px-1.5 py-0.5 font-mono text-[13px] text-[#1e3a8a]"
        {...props}
      >
        {children}
      </code>
    );
  },
  table: ({ children }) => (
    <div className="mt-3 overflow-x-auto rounded-[12px] border border-[#e1eaf6] first:mt-0">
      <table className="w-full border-collapse text-left text-[13.5px]">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="border-b border-[#e1eaf6] bg-[#f6f9fd] text-[#0f172a]">
      {children}
    </thead>
  ),
  th: ({ children }) => (
    <th className="px-3 py-2 font-semibold text-[#0f172a]">{children}</th>
  ),
  td: ({ children }) => (
    <td className="border-t border-[#e1eaf6] px-3 py-2 text-[#0f172a]">
      {children}
    </td>
  ),
};

export function MarkdownMessage({ content }: MarkdownMessageProps) {
  return (
    <div className="cleo-markdown min-w-0 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={markdownComponents}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
