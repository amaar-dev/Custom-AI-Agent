import Chat from "@/components/chat/Chat";
import ChatHeader from "@/components/chat/ChatHeader";
import Sidebar from "@/components/chat/Sidebar";

/**
 * Home page — composition only, no business logic.
 * Lays out the (placeholder) sidebar, the header, and the chat container.
 */
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center">
      <Sidebar />
      <ChatHeader />
      <Chat />
    </main>
  );
}
