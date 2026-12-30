import type { Membership, Post, PostScope, User } from "./types";

/** Where a feed lives, and its API path. */
export type FeedTarget = { scope: PostScope; id?: string; title: string };

export function feedPath(target: FeedTarget): string {
  if (target.scope === "platform") return "/platform/posts";
  if (target.scope === "department") return `/departments/${target.id}/posts`;
  return `/chapters/${target.id}/posts`;
}

/**
 * Who can write a new post here. Admins post everywhere; a Chapter's own
 * Members (and app moderators) post in that Chapter.
 */
export function canPostIn(target: FeedTarget, user: User | null, membership: Membership | null): boolean {
  if (!user) return false;
  if (user.account_role === "admin") return true;
  if (target.scope !== "chapter") return false;
  return user.account_role === "moderator" || membership?.chapter_id === target.id;
}

/** Moderators and admins remove posts and comments outside a Chapter. */
export function isStaff(user: User | null): boolean {
  return user?.account_role === "admin" || user?.account_role === "moderator";
}

export const scopeLabel: Record<PostScope, string> = {
  platform: "CYC International",
  chapter: "Chapter",
  department: "Department",
};

export function authorName(post: Pick<Post, "author_name">, fallback = "CYC member"): string {
  return post.author_name || fallback;
}
