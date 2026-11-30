// What the screens show, built from the API's data.
// The components were designed around these shapes; the adapters below fill
// them from the backend.

import type { ToneKey } from '../theme/palette';
import type { IconName } from '../components/Icon';
import { brand } from '../theme/palette';
import { dayShort, duration as formatDuration, monthLong, monthShort, shortDate, time } from '../lib/format';
import type { Course as ApiCourse, EventItem, Resource } from '../lib/types';

export type MediaType = 'audio' | 'video';

export type Sermon = {
  id: string;
  title: string;
  speaker: string;
  date: string;
  duration: string;
  series: string;
  type: MediaType;
  bookmarked: boolean;
  resource: Resource;
};

export type Course = {
  id: string;
  title: string;
  lessons: number;
  completed: number;
  tone: ToneKey;
  tag: string;
  icon: IconName;
  cover: string;
  accent: string;
  teacher: string;
  level: string;
  done: boolean;
  enrolled: boolean;
  api: ApiCourse;
};

export type EventStatus = 'going' | 'register' | 'waitlisted' | 'full' | 'cancelled';

export type CycEvent = {
  id: string;
  month: string;
  day: string;
  title: string;
  weekdayTime: string;
  place: string;
  online: boolean;
  status: EventStatus;
  tone: ToneKey;
  category: string;
  longDate: string;
  timeRange: string;
  address: string;
  goingCount: number;
  about: string;
  item: EventItem;
};

export const initial = (name: string) => (name.trim().charAt(0) || '?').toUpperCase();

const TONES: ToneKey[] = ['red', 'amber', 'green'];
export const toneAt = (i: number): ToneKey => TONES[((i % 3) + 3) % 3];

/** Same tone for the same id, so a card keeps its colour between screens. */
export function toneFor(id: string): ToneKey {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return toneAt(Math.abs(h));
}

// Sermons and resources

export function toSermon(r: Resource, categoryName?: string | null): Sermon {
  return {
    id: r.id,
    title: r.title,
    speaker: r.author_name ?? 'CYC',
    date: shortDate(r.published_at ?? r.created_at),
    duration: r.duration_seconds ? formatDuration(r.duration_seconds) : r.kind === 'document' ? 'PDF' : '—',
    series: (categoryName ?? r.scripture_reference ?? 'Sermon').toUpperCase(),
    type: r.kind === 'video' ? 'video' : 'audio',
    bookmarked: r.bookmarked,
    resource: r,
  };
}

// Courses

const COVERS: { cover: string; accent: string; icon: IconName }[] = [
  { cover: brand.red, accent: brand.gold, icon: 'book' },
  { cover: '#1D4E89', accent: '#7FB2F0', icon: 'rocket' },
  { cover: '#2E6A34', accent: '#BFEDB4', icon: 'library' },
  { cover: '#6B4E00', accent: '#FFD27A', icon: 'school' },
];

const LEVELS: Record<string, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };

export function toCourse(c: ApiCourse): Course {
  let h = 0;
  for (let i = 0; i < c.id.length; i++) h = (h * 31 + c.id.charCodeAt(i)) | 0;
  const look = COVERS[Math.abs(h) % COVERS.length];
  return {
    id: c.id,
    title: c.title,
    lessons: c.lesson_count,
    completed: c.lessons_completed ?? 0,
    tone: toneFor(c.id),
    tag: c.category || 'Course',
    icon: look.icon,
    cover: look.cover,
    accent: look.accent,
    teacher: c.instructor_name || 'CYC',
    level: LEVELS[c.level] ?? c.level,
    done: Boolean(c.completed_at),
    enrolled: c.enrolled,
    api: c,
  };
}

// Events

export function toEvent(e: EventItem, i = 0, chapterName?: string | null): CycEvent {
  const start = new Date(e.starts_at);
  const end = new Date(e.ends_at);
  const online = Boolean(e.online_url) && !e.location;
  let status: EventStatus = 'register';
  if (e.status === 'cancelled') status = 'cancelled';
  else if (e.my_registration === 'registered') status = 'going';
  else if (e.my_registration === 'waitlisted') status = 'waitlisted';
  else if (e.spots_left === 0) status = 'full';
  return {
    id: e.id,
    month: monthShort(start).toUpperCase(),
    day: String(start.getDate()),
    title: e.title,
    weekdayTime: `${dayShort(start)} · ${time(start)}`,
    place: e.location || (e.online_url ? 'Online' : 'To be announced'),
    online,
    status,
    tone: toneAt(i),
    category: (chapterName ? `EVENT · ${chapterName}` : 'CYC EVENT').toUpperCase(),
    longDate: `${start.toLocaleDateString('en-GB', { weekday: 'long' })}, ${start.getDate()} ${monthLong(start)}`,
    timeRange: `${time(start)} – ${time(end)}`,
    address: e.location || (e.online_url ? 'Link shared with people who register' : 'To be announced'),
    goingCount: e.registered_count,
    about: e.description || '',
    item: e,
  };
}
