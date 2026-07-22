import type { UIMessage } from "ai";

export type ChatMessage = UIMessage;
export type MessageRole = ChatMessage["role"];

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: number;
}
