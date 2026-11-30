import { Platform } from "react-native";

import { api } from "./api";
import type { ChatMessage, ChatMessageKind, ChatPreview, ChatSummary } from "./types";

type Intent = { upload_url: string; method: "PUT" | "POST"; headers: Record<string, string>; object_key: string; max_size_bytes: number };

export const REACTIONS = ["👍", "❤️", "🙏", "🙌", "😂", "🔥"];

/** Upload a photo, video or voice note for a chat. Returns the storage key to send. */
export async function uploadAttachment(chatId: string, kind: Exclude<ChatMessageKind, "text">, uri: string, contentType: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  const intent = await api<Intent>(`/chats/${chatId}/attachments/upload-intent`, {
    method: "POST",
    body: { kind, content_type: contentType, size_bytes: blob.size || 1 },
  });
  const put = await fetch(intent.upload_url, { method: intent.method, headers: { "Content-Type": contentType, ...intent.headers }, body: blob });
  if (!put.ok) throw new Error("The file didn't upload. Try again.");
  return intent.object_key;
}

export function sendMessage(
  chatId: string,
  body: { kind?: ChatMessageKind; body?: string | null; attachment_key?: string; duration_seconds?: number; client_id?: string },
) {
  return api<ChatMessage>(`/chats/${chatId}/messages`, { method: "POST", body });
}

export const react = (messageId: string, emoji: string, on: boolean) =>
  api<ChatMessage>(`/chat-messages/${messageId}/reactions/${encodeURIComponent(emoji)}`, { method: on ? "PUT" : "DELETE" });

export const deleteMessage = (messageId: string) => api(`/chat-messages/${messageId}`, { method: "DELETE" });

export const markRead = (chatId: string) => api(`/chats/${chatId}/read`, { method: "POST" }).catch(() => undefined);

/** Voice notes recorded on this phone. */
export const recordingType = () => (Platform.OS === "web" ? "audio/webm" : "audio/mp4");

/** "Voice note (0:42)", "Photo", or the text. */
export function previewText(m: ChatPreview | null, direct = false) {
  if (!m) return "No messages yet";
  const first = (m.sender_name ?? "").split(" ").find((w) => !/^(pastor|bro\.?|sis\.?|dr\.?|rev\.?|mr\.?|mrs\.?|ms\.?)$/i.test(w)) ?? "";
  const who = m.mine ? "You: " : direct || !first ? "" : `${first}: `;
  const what = m.kind === "audio" ? "🎤 Voice note" : m.kind === "image" ? "📷 Photo" : m.kind === "video" ? "🎬 Video" : m.text;
  return `${who}${what}`;
}

/** "9:41 am", "Yesterday", "Mon" or "12 Nov". */
export function chatTime(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const t = d.getTime();
  if (t >= start) return d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();
  if (t >= start - 86400000) return "Yesterday";
  if (t >= start - 6 * 86400000) return d.toLocaleDateString("en-GB", { weekday: "short" });
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** "Today", "Yesterday" or "Monday 12 November" for the day dividers. */
export function dayLabel(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (d.getTime() >= start) return "Today";
  if (d.getTime() >= start - 86400000) return "Yesterday";
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
}

export const chatIcon = (c: Pick<ChatSummary, "kind">) => (c.kind === "international" ? "globe-outline" : c.kind === "country" ? "people" : "person");
export const chatColor = (c: Pick<ChatSummary, "kind">) => (c.kind === "international" ? "#1D4E89" : "#2E6A34");
