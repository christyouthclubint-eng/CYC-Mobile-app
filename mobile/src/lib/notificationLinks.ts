import type { IconName } from "../components/Icon";
import type { ToneKey } from "../theme/palette";
import { go } from "./nav";
import type { NotificationCategory } from "./types";

type Data = Record<string, unknown>;

/** Opens whatever a notification is about. Returns false when it isn't about anything in particular. */
export function openNotification(data: Data): boolean {
  const s = (k: string) => (typeof data[k] === "string" ? (data[k] as string) : null);
  const chat = s("chat_id");
  const event = s("event_id");
  const resource = s("resource_id");
  const chapter = s("chapter_id");
  // A removed post is gone, so only open posts that still exist.
  const post = s("kind") === "post" ? null : s("post_id");
  if (chat) go("ChapterChat", { chatId: chat });
  else if (s("payment_id")) go("Donate");
  else if (event) go("EventDetail", { eventId: event });
  else if (resource) go("SermonPlayer", { sermonId: resource });
  else if (post) go("Post", { postId: post });
  else if (chapter) go("Chapter", { chapterId: chapter });
  else return false;
  return true;
}

export const categoryLook: Record<NotificationCategory, { label: string; icon: IconName; tone: ToneKey }> = {
  meetings: { label: "LIVE", icon: "radio-outline", tone: "red" },
  events: { label: "EVENT", icon: "calendar-outline", tone: "amber" },
  chapter: { label: "CHAPTER", icon: "megaphone-outline", tone: "red" },
  resources: { label: "LEARN", icon: "book-outline", tone: "green" },
  social: { label: "COMMUNITY", icon: "chatbubbles-outline", tone: "amber" },
};
