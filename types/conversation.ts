import type { Message } from "./message";
import type { ToolSettings } from "@/lib/tools";

export interface Conversation {
  id: string;
  title: string;
  model: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
  /** Omitted settings inherit the user's global defaults. */
  toolSettings?: ToolSettings;
  userId?: string;
}
