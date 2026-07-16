import ChatLayout from "@/components/chat/ChatLayout";
import { ConversationsProvider } from "@/components/chat/ConversationsProvider";

/**
 * Home page — composition only, no business logic.
 * Wraps the layout in the shared conversations provider so the sidebar and
 * chat share the same local conversation state.
 */
export default function Home() {
  return (
    <ConversationsProvider>
      <ChatLayout />
    </ConversationsProvider>
  );
}
