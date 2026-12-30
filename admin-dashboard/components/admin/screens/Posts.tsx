"use client";

import { useEffect, useState } from "react";
import { api, matches, useAdmin, useChapters, useDirectory, useLiveList } from "../data";
import { useConfirm, useToast } from "../dialogs";
import { Icon } from "../icons";
import type { ApiComment, ApiDepartment, ApiPost, PostScope } from "../mappers";
import {
  Avatar,
  Card,
  CardHeader,
  EmptyRow,
  LoadingRows,
  MiniStat,
  PageHeader,
  Pagination,
  PrimaryButton,
  RowMenu,
  SearchField,
  SelectField,
  Table,
  Tabs,
  Td,
  Th,
  ViewAll,
  cx,
  formatDate,
  timeAgo,
  usePaged,
} from "../ui";

type PostRow = {
  id: string;
  body: string;
  authorId: string;
  authorName: string | null;
  comments: number;
  createdAt: string;
  edited: boolean;
};

const mapPost = (p: ApiPost): PostRow => ({
  id: p.id,
  body: p.body,
  authorId: p.author_id,
  authorName: p.author_name ?? null,
  comments: p.comment_count,
  createdAt: p.created_at,
  edited: p.edited_at !== null,
});

const errorText = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

const MAX_POST = 5000;
const MAX_COMMENT = 2000;

const WHERE_TABS: { key: PostScope; label: string }[] = [
  { key: "platform", label: "Platform-wide" },
  { key: "chapter", label: "Chapters" },
  { key: "department", label: "Departments" },
];

/**
 * Posts live in three places:
 * - Platform-wide: every member sees them on Home. Only platform admins post.
 * - Chapters: the chapter's members see them. Admins and coordinators post.
 * - Departments: the department's members see them. Only platform admins post.
 *
 * Admins comment anywhere, and remove posts and comments. Removing someone
 * else's content is logged and the author is told.
 */
export default function Posts() {
  const { globalSearch, navigate, scope } = useAdmin();
  const { chapters, name: chapterName } = useChapters();
  const [where, setWhere] = useState<PostScope>(scope ? "chapter" : "platform");
  const [chapterId, setChapterId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [search, setSearch] = useState("");
  const [previewId, setPreviewId] = useState<string | null>(null);
  const { ask, dialog } = useConfirm();
  const toast = useToast();

  const activeChapters = chapters.filter((c) => c.active);
  // Start on the largest chapter; the picker is alphabetical.
  const largest = [...activeChapters].sort((a, b) => b.members - a.members)[0];
  const selectedChapter = scope?.id || chapterId || largest?.id || "";

  const departments = useLiveList<ApiDepartment, ApiDepartment>(
    !scope && where === "department" ? "departments" : null,
    (d) => d,
    [],
  );
  const selectedDepartment = departmentId || departments.items[0]?.id || "";
  const departmentName = departments.items.find((d) => d.id === selectedDepartment)?.name ?? "Department";

  const feedPath =
    where === "platform"
      ? "platform/posts"
      : where === "department"
        ? selectedDepartment
          ? `departments/${selectedDepartment}/posts`
          : null
        : selectedChapter
          ? `chapters/${selectedChapter}/posts`
          : null;

  const data = useLiveList<ApiPost, PostRow>(feedPath ? `${feedPath}?limit=50` : null, mapPost, []);
  const dir = useDirectory(data.mode === "live");
  const author = (id: string, known?: string | null) =>
    known ?? dir.get(id)?.name ?? `User #${id.replace(/-/g, "").slice(-4).toUpperCase()}`;

  const items = data.items;
  const filtered = items.filter((p) => matches(search || globalSearch, p.body, author(p.authorId, p.authorName)));
  const paged = usePaged(filtered, 10);
  const preview = items.find((p) => p.id === previewId) ?? items[0] ?? null;

  const placeName =
    where === "platform" ? "everyone on CYC" : where === "department" ? departmentName : chapterName(selectedChapter);

  const switchWhere = (next: PostScope) => {
    setWhere(next);
    setPreviewId(null);
    setSearch("");
    paged.setPage(1);
  };

  const removePost = (p: PostRow) =>
    ask({
      title: "Remove post",
      message: "The post, its comments and reactions are deleted. If someone else wrote it, they are told and it goes in the audit log.",
      confirmLabel: "Remove",
      danger: true,
      onConfirm: async () => {
        try {
          await api(`posts/${p.id}`, { method: "DELETE" });
          data.setItems((rows) => rows.filter((r) => r.id !== p.id));
          toast.success("Post removed.");
        } catch (err) {
          toast.error(errorText(err, "Could not remove the post."));
        }
      },
    });

  const publish = async (body: string) => {
    if (!feedPath) return false;
    try {
      const created = await api<ApiPost>(feedPath, { method: "POST", body: JSON.stringify({ body }) });
      data.setItems((rows) => [mapPost(created), ...rows]);
      setPreviewId(created.id);
      paged.setPage(1);
      toast.success(where === "platform" ? "Posted to everyone." : `Posted to ${placeName}.`);
      return true;
    } catch (err) {
      toast.error(errorText(err, "Could not publish the post."));
      return false;
    }
  };

  const totalComments = items.reduce((sum, p) => sum + p.comments, 0);
  const noTarget =
    (where === "chapter" && !selectedChapter) || (where === "department" && !selectedDepartment);

  return (
    <>
      <PageHeader
        title="Posts and comments"
        subtitle={
          scope
            ? `Post to ${scope.name}, and read and moderate what members post there.`
            : "Post to the whole platform, a chapter or a department, and moderate what members post."
        }
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-5">
          {scope ? null : (
            <Card className="px-4 pt-3 sm:px-5">
              <Tabs tabs={WHERE_TABS} value={where} onChange={switchWhere} />
            </Card>
          )}

          <Composer
            key={feedPath ?? "none"}
            disabled={noTarget}
            placeName={placeName}
            where={where}
            onPublish={publish}
          />

          <Card className="p-4 sm:p-5">
            <div className="grid grid-cols-2 gap-2.5 md:flex md:flex-wrap">
              {where === "chapter" && !scope ? (
                <SelectField
                  label="Chapter"
                  value={selectedChapter}
                  onChange={(value) => {
                    setChapterId(value);
                    setPreviewId(null);
                    paged.setPage(1);
                  }}
                  className="col-span-2 md:w-[220px]"
                  options={
                    activeChapters.length
                      ? activeChapters.map((c) => ({ value: c.id, label: c.name }))
                      : [{ value: "", label: "No chapters yet" }]
                  }
                />
              ) : null}
              {where === "department" ? (
                <SelectField
                  label="Department"
                  value={selectedDepartment}
                  onChange={(value) => {
                    setDepartmentId(value);
                    setPreviewId(null);
                    paged.setPage(1);
                  }}
                  className="col-span-2 md:w-[220px]"
                  options={
                    departments.items.length
                      ? departments.items.map((d) => ({ value: d.id, label: `${d.name} (${d.member_count})` }))
                      : [{ value: "", label: departments.mode === "loading" ? "Loading…" : "No departments yet" }]
                  }
                />
              ) : null}
              <SearchField
                className="col-span-2 md:min-w-[150px] md:flex-1"
                value={search}
                onChange={setSearch}
                placeholder="Search posts or authors..."
              />
            </div>

            {feedPath && data.mode === "empty" && data.error && data.error !== "The API returned no records yet." ? (
              <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{data.error}</p>
            ) : null}

            <div className="mt-4">
              <Table minWidth={720}>
                <thead>
                  <tr>
                    <Th>Post</Th>
                    <Th>Author</Th>
                    <Th>Comments</Th>
                    <Th>Posted</Th>
                    <Th className="text-center">Actions</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.mode === "loading" && feedPath ? <LoadingRows cols={5} /> : null}
                  {paged.slice.map((p) => (
                    <tr
                      key={p.id}
                      className={cx("cursor-pointer hover:bg-canvas/40", preview?.id === p.id ? "bg-brand-soft/25" : "")}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest("button")) return;
                        setPreviewId(p.id);
                      }}
                    >
                      <Td>
                        <p className="line-clamp-2 max-w-[340px] text-ink">{p.body}</p>
                        {p.edited ? <p className="text-[11px] text-muted">Edited</p> : null}
                      </Td>
                      <Td>
                        <div className="flex items-center gap-2">
                          <Avatar name={author(p.authorId, p.authorName)} size={30} />
                          <span className="whitespace-nowrap">{author(p.authorId, p.authorName)}</span>
                        </div>
                      </Td>
                      <Td>{p.comments}</Td>
                      <Td className="whitespace-nowrap">{timeAgo(p.createdAt)}</Td>
                      <Td className="text-center">
                        <RowMenu
                          actions={[
                            { label: "View and reply", icon: "message", onSelect: () => setPreviewId(p.id) },
                            { label: "Remove post", icon: "trash", danger: true, onSelect: () => removePost(p) },
                          ]}
                        />
                      </Td>
                    </tr>
                  ))}
                  {(data.mode !== "loading" || !feedPath) && filtered.length === 0 ? (
                    <EmptyRow
                      cols={5}
                      title={
                        where === "platform"
                          ? "No platform-wide posts yet"
                          : noTarget
                            ? where === "chapter"
                              ? "No chapters yet"
                              : "No departments yet"
                            : where === "chapter"
                              ? "No posts in this chapter yet"
                              : "No posts in this department yet"
                      }
                      hint={noTarget ? (where === "chapter" ? "Create a chapter first." : "Create a department first.") : "Write the first one above."}
                    />
                  ) : null}
                </tbody>
              </Table>
            </div>
            <Pagination page={paged.page} pages={paged.pages} onPage={paged.setPage} summary={`Showing ${paged.from}–${paged.to} of ${filtered.length} posts`} />
            {data.nextCursor ? (
              <div className="mt-3 text-center">
                <button type="button" disabled={data.loadingMore} onClick={() => void data.loadMore()} className="text-sm font-semibold text-brand hover:text-brand-dark disabled:opacity-50">
                  {data.loadingMore ? "Loading…" : "Load older posts"}
                </button>
              </div>
            ) : null}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <CardHeader
              title={where === "platform" ? "Platform-wide" : where === "department" ? departmentName : chapterName(selectedChapter) || "Content overview"}
              action={<ViewAll label="Reports" onClick={() => navigate("reports")} />}
            />
            <div className="mt-4 grid grid-cols-2 gap-3">
              <MiniStat icon="file" value={String(items.length)} label="Posts loaded" />
              <MiniStat icon="message" value={String(totalComments)} label="Comments" />
            </div>
          </Card>

          {preview ? (
            <PostPreview
              key={preview.id}
              post={preview}
              author={author}
              onRemove={() => removePost(preview)}
              onCommentsChanged={(delta) =>
                data.setItems((rows) => rows.map((r) => (r.id === preview.id ? { ...r, comments: Math.max(0, r.comments + delta) } : r)))
              }
              onToast={toast}
            />
          ) : null}
        </div>
      </div>
      {dialog}
      {toast.element}
    </>
  );
}

function Composer({
  where,
  placeName,
  disabled,
  onPublish,
}: {
  where: PostScope;
  placeName: string;
  disabled: boolean;
  onPublish: (body: string) => Promise<boolean>;
}) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const text = body.trim();
  const who =
    where === "platform"
      ? "Every member sees this on their Home screen."
      : where === "department"
        ? `Only members of ${placeName} see this.`
        : `Members of ${placeName} see this on the chapter page.`;

  const submit = async () => {
    if (!text || busy) return;
    setBusy(true);
    const ok = await onPublish(text);
    setBusy(false);
    if (ok) setBody("");
  };

  return (
    <Card className="p-4 sm:p-5">
      <CardHeader title={where === "platform" ? "Post to everyone" : `Post to ${placeName || "…"}`} />
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void submit();
        }}
        maxLength={MAX_POST}
        rows={3}
        disabled={disabled || busy}
        placeholder={disabled ? "Pick where to post first." : "Share an update, an encouragement or an announcement…"}
        className="mt-3 w-full resize-y rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm leading-6 text-ink outline-none transition placeholder:text-faint focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:bg-canvas"
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <p className="flex-1 text-xs text-muted">
          {who} <span className="text-faint">· {body.length}/{MAX_POST}</span>
        </p>
        <PrimaryButton icon="send" disabled={disabled || busy || !text} onClick={() => void submit()}>
          {busy ? "Posting…" : "Post"}
        </PrimaryButton>
      </div>
    </Card>
  );
}

function PostPreview({
  post,
  author,
  onRemove,
  onCommentsChanged,
  onToast,
}: {
  post: PostRow;
  author: (id: string, known?: string | null) => string;
  onRemove: () => void;
  onCommentsChanged: (delta: number) => void;
  onToast: { success: (text: string) => void; error: (text: string) => void };
}) {
  const [comments, setComments] = useState<ApiComment[] | null>(null);
  const [error, setError] = useState("");
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const { ask, dialog } = useConfirm();

  useEffect(() => {
    let cancelled = false;
    api<{ items: ApiComment[] }>(`posts/${post.id}/comments?limit=50`)
      .then((page) => !cancelled && setComments(page.items ?? []))
      .catch((err) => !cancelled && setError(errorText(err, "Could not load comments.")));
    return () => {
      cancelled = true;
    };
  }, [post.id]);

  const removeComment = (c: ApiComment) =>
    ask({
      title: "Remove comment",
      message: "The comment and its reactions are deleted. If someone else wrote it, they are told and it goes in the audit log.",
      confirmLabel: "Remove",
      danger: true,
      onConfirm: async () => {
        try {
          await api(`comments/${c.id}`, { method: "DELETE" });
          setComments((rows) => (rows ?? []).filter((r) => r.id !== c.id));
          onCommentsChanged(-1);
          onToast.success("Comment removed.");
        } catch (err) {
          onToast.error(errorText(err, "Could not remove the comment."));
        }
      },
    });

  const sendReply = async () => {
    const body = reply.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const created = await api<ApiComment>(`posts/${post.id}/comments`, { method: "POST", body: JSON.stringify({ body }) });
      setComments((rows) => [...(rows ?? []), created]);
      setReply("");
      onCommentsChanged(1);
    } catch (err) {
      onToast.error(errorText(err, "Could not post the comment."));
    } finally {
      setSending(false);
    }
  };

  const list = comments ?? [];

  return (
    <Card className="p-5">
      <CardHeader title="Post" />
      <div className="mt-4 flex items-center gap-3">
        <Avatar name={author(post.authorId, post.authorName)} size={40} />
        <div>
          <p className="font-semibold text-ink">{author(post.authorId, post.authorName)}</p>
          <p className="text-xs text-muted">{formatDate(post.createdAt)}</p>
        </div>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-ink/85">{post.body}</p>
      <button
        type="button"
        onClick={onRemove}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-soft px-3 py-2.5 text-sm font-medium text-brand hover:bg-brand-tint"
      >
        <Icon name="trash" size={17} />
        Remove post
      </button>

      <h3 className="mb-2 mt-5 font-semibold text-ink">Comments</h3>
      {error ? <p className="text-sm text-brand">{error}</p> : null}
      {comments === null && !error ? <p className="text-sm text-muted">Loading…</p> : null}
      {comments !== null && list.length === 0 ? <p className="text-sm text-muted">No comments yet.</p> : null}
      <ul className="space-y-3">
        {list.map((c) => (
          <li key={c.id} className="flex gap-3">
            <Avatar name={author(c.author_id, c.author_name)} size={30} />
            <div className="min-w-0 flex-1 rounded-xl bg-canvas px-3 py-2">
              <p className="text-xs font-semibold text-ink">
                {author(c.author_id, c.author_name)} <span className="font-normal text-muted">· {timeAgo(c.created_at)}</span>
              </p>
              <p className="mt-0.5 whitespace-pre-wrap text-sm text-ink/85">{c.body}</p>
            </div>
            <RowMenu actions={[{ label: "Remove comment", icon: "trash", danger: true, onSelect: () => removeComment(c) }]} />
          </li>
        ))}
      </ul>

      <div className="mt-4 flex items-end gap-2">
        <textarea
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void sendReply();
            }
          }}
          maxLength={MAX_COMMENT}
          rows={1}
          placeholder="Write a comment…"
          className="min-h-[42px] flex-1 resize-y rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none placeholder:text-faint focus:border-brand focus:ring-2 focus:ring-brand/15"
        />
        <button
          type="button"
          onClick={() => void sendReply()}
          disabled={!reply.trim() || sending}
          aria-label="Send comment"
          className="flex h-[42px] w-[42px] items-center justify-center rounded-xl bg-brand text-white hover:bg-brand-dark disabled:opacity-50"
        >
          <Icon name="send" size={17} />
        </button>
      </div>
      {dialog}
    </Card>
  );
}
