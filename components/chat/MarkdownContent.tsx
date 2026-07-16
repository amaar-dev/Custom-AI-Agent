"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";

interface MarkdownContentProps {
  content: string;
}

/**
 * Renders Markdown (GitHub Flavored Markdown) with syntax-highlighted fenced
 * code blocks. Used for assistant messages.
 *
 * Streaming-safe: it simply re-renders as `content` grows token-by-token, so
 * partial Markdown renders progressively without special handling.
 */
export default function MarkdownContent({ content }: MarkdownContentProps) {
  return (
    <div className="markdown-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
