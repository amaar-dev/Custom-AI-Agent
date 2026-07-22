"use client";

import { useState } from "react";
import type { Message as MessageModel } from "@/types/message";
import { cn, formatTime } from "@/lib/utils";
import MarkdownContent from "./MarkdownContent";

interface MessageProps {
  message: MessageModel;
  onResend: (content: string) => void;
  retry?: () => void;
  hasError?: boolean;
}

const CopyIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const CheckIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

const ResendIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M3 2v6h6" />
    <path d="M3 8a9 9 0 1 0 3-5.7L3 8" />
  </svg>
);

export default function Message({
  message,
  onResend,
  retry,
  hasError,
}: MessageProps) {
  const isUser = message.role === "user";
  const isLastAssistant =
    !isUser &&
    hasError &&
    retry &&
    message.id !== "thinking";
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be unavailable (e.g. insecure context); ignore.
    }
  }

  return (
    <div className={cn("flex flex-col", isUser ? "items-end" : "items-start")}>
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-4 py-2",
          isUser
            ? "whitespace-pre-wrap bg-blue-600 text-white"
            : "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100",
          isLastAssistant && "border border-red-200 dark:border-red-800",
        )}
      >
        {isUser ? (
          message.content
        ) : (
          <MarkdownContent content={message.content} />
        )}
      </div>

      <div
        className={cn(
          "mt-1 flex items-center gap-2 px-1 text-xs text-zinc-500 dark:text-zinc-400",
          isUser ? "flex-row-reverse" : "flex-row",
        )}
      >
        <span>{formatTime(message.createdAt)}</span>

        {!isUser && (
          <>
            {isLastAssistant && (
              <button
                type="button"
                onClick={retry}
                aria-label="Retry"
                className="flex items-center gap-1 rounded p-1 transition-colors hover:bg-accent dark:hover:bg-[#303030] text-red-600 dark:text-red-400"
              >
                <ResendIcon className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy message"
              className="flex items-center gap-1 rounded p-1 transition-colors hover:bg-accent dark:hover:bg-[#303030]"
            >
              {copied ? (
                <>
                  <CheckIcon className="h-3.5 w-3.5" />
                  <span>Copied</span>
                </>
              ) : (
                <CopyIcon className="h-3.5 w-3.5" />
              )}
            </button>
          </>
        )}

        {isUser && (
          <button
            type="button"
            onClick={() => onResend(message.content)}
            aria-label="Resend message"
            className="flex items-center gap-1 rounded p-1 transition-colors hover:bg-accent dark:hover:bg-[#303030]"
          >
            <ResendIcon className="h-3.5 w-3.5" />
            <span>Resend</span>
          </button>
        )}
      </div>
    </div>
  );
}
