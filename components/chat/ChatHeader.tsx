import ModelSelector from "./ModelSelector";

/**
 * ChatHeader — the top bar of the app.
 *
 * Currently only renders the existing title. It reserves space for the model
 * selector and future header actions (new chat, settings, etc.) — those will
 * be rendered here without changing the layout.
 */
export default function ChatHeader() {
  return (
    <header className="w-full max-w-3xl px-4 py-4">
      <h1 className="text-lg font-semibold">OpenRouter Chat</h1>
      {/* Placeholder for future model selector / header actions */}
      <ModelSelector />
    </header>
  );
}
