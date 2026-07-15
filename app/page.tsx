import Chat from "./chat";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center">
      <header className="w-full max-w-3xl px-4 py-4">
        <h1 className="text-lg font-semibold">OpenRouter Chat</h1>
      </header>
      <Chat />
    </main>
  );
}
