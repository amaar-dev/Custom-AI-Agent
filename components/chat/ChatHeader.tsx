/**
 * ChatHeader — the top bar of the app.
 *
 * Currently only renders the existing title. It reserves space for future
 * header actions (new chat, settings, etc.). The model selector lives in
 * `Chat.tsx` (next to the chat state it controls).
 */
export default function ChatHeader() {
  return (
    <header className="w-full max-w-3xl mx-auto px-4 py-4 shrink-0">
      <h1 className="text-lg font-semibold">OpenRouter Chat</h1>
      {/* Placeholder for future header actions */}
    </header>
  );
}
