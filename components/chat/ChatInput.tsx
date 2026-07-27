"use client";

import * as React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { cn } from "@/lib/utils";
import { INPUT_PLACEHOLDER } from "@/lib/constants";
import { TOOL_DEFINITIONS } from "@/lib/tools";
import type { ToolId } from "@/lib/tools";
import ModelSelector from "./ModelSelector";

/* -------------------------------------------------------------------------- */
/* Radix Tooltip primitives                                                   */
/* -------------------------------------------------------------------------- */

const TooltipProvider = TooltipPrimitive.Provider;
const Tooltip = TooltipPrimitive.Root;
const TooltipTrigger = TooltipPrimitive.Trigger;

const TooltipContent = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content> & {
    showArrow?: boolean;
  }
>(({ className, sideOffset = 4, showArrow = false, ...props }, ref) => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      className={cn(
        "relative z-50 max-w-[280px] rounded-md bg-popover text-popover-foreground px-1.5 py-1 text-xs animate-in fade-in-0 zoom-in-95",
        className,
      )}
      {...props}
    >
      {props.children}
      {showArrow && (
        <TooltipPrimitive.Arrow className="-my-px fill-popover" />
      )}
    </TooltipPrimitive.Content>
  </TooltipPrimitive.Portal>
));
TooltipContent.displayName = TooltipPrimitive.Content.displayName;

/* -------------------------------------------------------------------------- */
/* Icons                                                                      */
/* -------------------------------------------------------------------------- */

const SendIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <path
      d="M12 5.25L12 18.75"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M18.75 12L12 5.25L5.25 12"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* -------------------------------------------------------------------------- */
/* ChatInput                                                                  */
/* -------------------------------------------------------------------------- */

interface ChatInputProps {
  /** Current input value (controlled by the parent via `useChatState`). */
  value: string;
  /** Called with the next value whenever the textarea changes. */
  onChange: (value: string) => void;
  /** Called when the user submits (Enter without Shift, or the send button). */
  onSubmit: () => void;
  /** Whether sending is disabled (e.g. while a response is streaming). */
  sendDisabled: boolean;
  /** Currently selected model id (rendered in the bottom-left action row). */
  model: string;
  /** Called when the user selects a different model. */
  onModelChange: (modelId: string) => void;
  /** Tool IDs enabled for the next submitted request only. */
  enabledTools: ToolId[];
  /** Updates the request-scoped tool selection. */
  onEnabledToolsChange: (tools: ToolId[]) => void;
}

/**
 * ChatInput — the message input, based on the PromptBox design.
 *
 * This is a fully controlled component: it owns NO chat state. Value and
 * handlers come from the parent (`Chat.tsx` via `useChatState`), preserving the
 * existing Vercel AI SDK `useChat` + OpenRouter streaming flow unchanged.
 *
 * Kept from PromptBox: auto-resizing textarea, styling, send button, tooltip.
 * The model selector lives in the bottom-left action row (left of Send).
 * Removed for now (image upload, image preview dialog, microphone, tool
 * picker) — the layout is structured with marked slots so they can be added
 * back later without a rewrite.
 */
export default function ChatInput({
  value,
  onChange,
  onSubmit,
  sendDisabled,
  model,
  onModelChange,
  enabledTools,
  onEnabledToolsChange,
}: ChatInputProps) {
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  // Auto-resize the textarea to fit its content (capped at 200px).
  React.useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    const newHeight = Math.min(textarea.scrollHeight, 200);
    textarea.style.height = `${newHeight}px`;
  }, [value]);

  const hasValue = value.trim().length > 0;

  function handleSubmit() {
    if (sendDisabled || !hasValue) return;
    onSubmit();
    // Allow React to apply the submit state update before restoring focus.
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function toggleTool(tool: ToolId) {
    onEnabledToolsChange(
      enabledTools.includes(tool)
        ? enabledTools.filter((id) => id !== tool)
        : [...enabledTools, tool],
    );
  }

  // Enter submits; Shift+Enter inserts a newline.
  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  return (
    <div className="sticky bottom-0 z-10 w-full bg-gradient-to-t from-background via-background to-transparent pb-4 pt-2">
      <div className="w-full max-w-3xl mx-auto px-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
        className={cn(
          "flex flex-col rounded-[28px] p-2 shadow-sm transition-colors bg-white border dark:bg-[#303030] dark:border-transparent cursor-text",
        )}
      >
        {/*
          Placeholder slot: image preview goes here when image upload is
          re-added (Dialog + preview thumbnail).
        */}

        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={INPUT_PLACEHOLDER}
          className="custom-scrollbar w-full resize-none border-0 bg-transparent p-3 text-foreground dark:text-white placeholder:text-muted-foreground dark:placeholder:text-gray-300 focus:ring-0 focus-visible:outline-none min-h-12"
        />

        <div className="mt-0.5 p-1 pt-0">
          <TooltipProvider delayDuration={100}>
            <div className="flex items-center gap-2">
              {/* Bottom-left action row: model selector (left of Send). */}
              <ModelSelector
                value={model}
                onChange={onModelChange}
              />

              <div className="flex flex-wrap items-center gap-1" aria-label="Tools">
                {TOOL_DEFINITIONS.map((tool) => {
                  const enabled = enabledTools.includes(tool.id);
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => toggleTool(tool.id)}
                      disabled={tool.availability !== "available"}
                      aria-pressed={enabled}
                      title={tool.description}
                      className={cn(
                        "rounded-md border px-2 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
                        enabled
                          ? "border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-500"
                          : "border-black/10 bg-white text-foreground hover:bg-accent dark:border-white/10 dark:bg-[#303030] dark:text-white dark:hover:bg-[#3a3a3a]",
                      )}
                    >
                      {tool.label}
                    </button>
                  );
                })}
              </div>

              {/* Right-aligned actions */}
              <div className="ml-auto flex items-center gap-2">
                {/*
                  Placeholder slot: microphone / voice button goes here when
                  re-added.
                */}

                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="submit"
                      disabled={sendDisabled || !hasValue}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none bg-black text-white hover:bg-black/80 dark:bg-white dark:text-black dark:hover:bg-white/80 disabled:bg-black/40 dark:disabled:bg-[#515151]"
                    >
                      <SendIcon className="h-6 w-6 text-bold" />
                      <span className="sr-only">Send message</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" showArrow={true}>
                    <p>Send</p>
                  </TooltipContent>
                </Tooltip>
              </div>
            </div>
          </TooltipProvider>
        </div>
      </form>
      </div>
    </div>
  );
}
