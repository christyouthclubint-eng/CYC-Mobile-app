import * as WebBrowser from "expo-web-browser";

import { api } from "./api";
import type { EventItem, JoinToken, Meeting } from "./types";

/** Register for an event, or cancel your place. */
export async function toggleRegistration(e: EventItem): Promise<EventItem> {
  if (e.my_registration) {
    await api(`/events/${e.id}/registrations/me`, { method: "DELETE" });
    return { ...e, my_registration: null, registered_count: Math.max(0, e.registered_count - (e.my_registration === "registered" ? 1 : 0)) };
  }
  const reg = await api<{ status: "registered" | "waitlisted" }>(`/events/${e.id}/registrations`, { method: "POST" });
  return { ...e, my_registration: reg.status, registered_count: e.registered_count + (reg.status === "registered" ? 1 : 0) };
}

/**
 * Join a live meeting: asks CYC for a join token, then opens the meeting
 * room in the browser. Throws with a readable message when it can't.
 */
export async function joinMeeting(m: Pick<Meeting, "id">): Promise<void> {
  const token = await api<JoinToken>(`/meetings/${m.id}/token`, { method: "POST" });
  if (token.provider !== "livekit" || !/^wss?:|^https?:/.test(token.server_url)) {
    throw new Error("Video meetings aren't set up on this server yet.");
  }
  const url = `https://meet.livekit.io/custom?liveKitUrl=${encodeURIComponent(token.server_url)}&token=${encodeURIComponent(token.token)}`;
  await WebBrowser.openBrowserAsync(url);
}

export function minutesSince(iso: string | null) {
  if (!iso) return null;
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 1 ? "Just started" : m < 60 ? `Started ${m} min ago` : `Started ${Math.floor(m / 60)} h ago`;
}
