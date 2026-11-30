import * as WebBrowser from 'expo-web-browser';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect, useMemo, useState } from 'react';
import { GestureResponderEvent, Pressable, Share, View } from 'react-native';

import { useAccountGate } from '../components/AccountGate';
import { Icon, IconName } from '../components/Icon';
import { Screen } from '../components/Screen';
import { EmptyState, Skeleton } from '../components/states';
import { SermonTile } from '../components/tiles';
import { Display, Overline, Txt } from '../components/Txt';
import { Card, DecorCircle, notify, RoundIconButton, SectionHeader } from '../components/ui';
import { toSermon } from '../data/models';
import { api, errorText } from '../lib/api';
import { downloadResource, findDownload, removeDownload } from '../lib/downloads';
import { clock, shortDate } from '../lib/format';
import { usePlayer } from '../lib/player';
import type { Category, Page, Resource, ResourceDetail } from '../lib/types';
import { useApi } from '../lib/useApi';
import { ScreenProps } from '../navigation/types';
import { brand } from '../theme/palette';
import { useTheme } from '../theme/ThemeContext';

const SPEEDS = [1, 1.25, 1.5, 2];

function VideoPane({ uri, resumeAt, resourceId }: { uri: string; resumeAt: number; resourceId: string }) {
  const player = useVideoPlayer({ uri }, (pl) => {
    if (resumeAt > 5) pl.currentTime = resumeAt;
    pl.play();
  });
  useEffect(
    () => () => {
      try {
        const d = player.duration;
        const at = player.currentTime;
        if (d) {
          const percent = Math.round((at / d) * 100);
          api(`/resources/${resourceId}/progress`, { method: 'PUT', body: { percent, position_seconds: Math.floor(at), completed: percent >= 98 } }).catch(() => undefined);
        }
      } catch {
        // Player already released.
      }
    },
    [player, resourceId],
  );
  return <VideoView player={player} style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 22, backgroundColor: '#000' }} nativeControls contentFit="contain" />;
}

/** Sermon player: audio (keeps playing while you browse) or video, transcript, save and download. */
export default function SermonPlayerScreen({ route, navigation }: ScreenProps<'SermonPlayer'>) {
  const { p, isDark } = useTheme();
  const player = usePlayer();
  const gate = useAccountGate();
  const { sermonId } = route.params;
  const q = useApi(
    async () => {
      const [r, categories] = await Promise.all([api<ResourceDetail>(`/resources/${sermonId}`), api<Category[]>('/resource-categories').catch(() => [] as Category[])]);
      const [more, saved] = await Promise.all([
        api<Page<Resource>>('/resources', { query: { limit: 8, ...(r.category_id ? { category_id: r.category_id } : {}) } }).catch(() => ({ items: [] as Resource[], next_cursor: null })),
        findDownload(r.id),
      ]);
      const category = categories.find((c) => c.id === r.category_id)?.name ?? null;
      return {
        r,
        category,
        categories,
        upNext: more.items.filter((x) => x.id !== r.id && (x.kind === 'audio' || x.kind === 'video')).slice(0, 4),
        saved: Boolean(saved),
      };
    },
    [sermonId],
    { refetchOnFocus: false },
  );
  const [chosenMode, setMode] = useState<'audio' | 'video' | null>(null);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [barWidth, setBarWidth] = useState(1);

  const r = q.data?.r;
  const mediaUri = r ? (r.file_url ?? r.external_url) : null;
  const isVideo = r?.kind === 'video';
  const isDoc = r?.kind === 'document' || r?.kind === 'link' || r?.kind === 'article';
  const isCurrent = Boolean(r) && player.track?.id === r?.id;
  const mode = chosenMode ?? (isVideo ? 'video' : 'audio');

  useEffect(() => {
    if (!r || isDoc) return;
    if (!isVideo && !isCurrent && mediaUri) player.play(r).catch((err) => notify("Can't play this sermon", errorText(err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r?.id]);

  const paragraphs = useMemo(
    () =>
      (r?.body ?? '')
        .split(/\n+/)
        .map((x) => x.trim())
        .filter(Boolean),
    [r?.body],
  );

  const close = () => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('SermonLibrary'));

  if (!r) {
    return (
      <Screen>
        <View style={{ flexDirection: 'row' }}>
          <RoundIconButton icon="chevron-down" onPress={close} />
        </View>
        {q.error ? (
          <EmptyState icon="headset-outline" tone="red" title="Couldn’t load this sermon" body={q.error} primary={{ label: 'Try again', icon: 'refresh', onPress: q.reload }} />
        ) : (
          <>
            <Skeleton style={{ aspectRatio: 1.1, borderRadius: 22, marginTop: 16 }} />
            <Skeleton style={{ height: 30, width: '75%', borderRadius: 8, marginTop: 16 }} />
          </>
        )}
      </Screen>
    );
  }

  const switchMode = (m: 'audio' | 'video') => {
    if (m === 'video' && !isVideo) return notify('Audio only', "This sermon doesn't have a video.");
    setMode(m);
    if (m === 'audio' && !isCurrent && mediaUri) player.play(r).catch((err) => notify("Can't play this sermon", errorText(err)));
    if (m === 'video' && isCurrent) player.stop();
  };

  const bookmark = async () => {
    if (!gate({ title: 'Save sermons', text: 'Create a free account to keep sermons and listen later.' })) return;
    const next = !r.bookmarked;
    q.setData((d) => ({ ...d!, r: { ...d!.r, bookmarked: next } }));
    try {
      await api(`/resources/${r.id}/bookmark`, { method: next ? 'PUT' : 'DELETE' });
    } catch (err) {
      q.setData((d) => ({ ...d!, r: { ...d!.r, bookmarked: !next } }));
      notify("Couldn't save", errorText(err));
    }
  };

  const download = async () => {
    setDownloading(true);
    try {
      if (q.data?.saved) {
        await removeDownload(r.id);
        q.setData((d) => ({ ...d!, saved: false }));
        notify('Removed from this phone');
      } else {
        await downloadResource(r);
        q.setData((d) => ({ ...d!, saved: true }));
        notify('Downloaded', 'This sermon now plays without internet. Find it in Profile → Downloads.');
      }
    } catch (err) {
      notify("Couldn't download", errorText(err));
    } finally {
      setDownloading(false);
    }
  };

  const share = () => Share.share({ message: `Listen to “${r.title}”${r.author_name ? ` by ${r.author_name}` : ''} on the CYC app.` });

  const markDone = () =>
    api(`/resources/${r.id}/progress`, { method: 'PUT', body: { percent: 100, position_seconds: Math.floor(r.duration_seconds ?? 0), completed: true } })
      .then(() => notify('Marked as finished'))
      .catch((err) => notify("Couldn't update", errorText(err)));

  const position = isCurrent ? player.position : (r.my_progress?.position_seconds ?? 0);
  const length = isCurrent && player.duration ? player.duration : (r.duration_seconds ?? 0);
  const frac = length ? Math.min(1, position / length) : 0;
  const seek = (e: GestureResponderEvent) => {
    if (!isCurrent || !length) return;
    player.seek(Math.max(0, Math.min(1, e.nativeEvent.locationX / barWidth)) * length);
  };
  const speedIndex = Math.max(0, SPEEDS.indexOf(player.rate));
  const meta = [r.author_name ?? 'CYC', shortDate(r.published_at ?? r.created_at), r.scripture_reference].filter(Boolean).join(' · ');

  return (
    <Screen>
      {/* top bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <RoundIconButton icon="chevron-down" onPress={close} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          {!isDoc ? (
            <View style={{ flexDirection: 'row', backgroundColor: p.surfaceAlt, borderRadius: 22, padding: 3 }}>
              <ModeButton label="Audio" icon="headset-outline" active={mode === 'audio'} onPress={() => switchMode('audio')} />
              <ModeButton label="Video" icon="videocam-outline" active={mode === 'video'} onPress={() => switchMode('video')} />
            </View>
          ) : null}
        </View>
        {!isDoc ? <RoundIconButton icon="checkmark-done-outline" onPress={markDone} /> : <View style={{ width: 40 }} />}
      </View>

      {/* artwork or video */}
      {mode === 'video' && isVideo && mediaUri ? (
        <View style={{ marginTop: 16 }}>
          <VideoPane uri={mediaUri} resumeAt={r.my_progress?.completed ? 0 : (r.my_progress?.position_seconds ?? 0)} resourceId={r.id} />
        </View>
      ) : (
        <View style={{ marginTop: 16, aspectRatio: isDoc ? 1.8 : 1.1, borderRadius: 22, backgroundColor: brand.red, padding: 18, overflow: 'hidden' }}>
          <DecorCircle size={200} color={brand.gold} right={-70} bottom={-80} />
          <DecorCircle size={26} color={brand.green} right={110} top={100} />
          <Icon name={isDoc ? 'document-text-outline' : 'headset-outline'} size={46} color="#FFFFFF" />
          <View style={{ flex: 1 }} />
          <Overline color="#FFFFFF">CYC {isDoc ? 'RESOURCES' : 'SERMONS'}</Overline>
        </View>
      )}

      <Overline color={p.link} style={{ marginTop: 16 }}>
        {isDoc ? 'RESOURCE' : 'SERMON'}
        {q.data?.category ? ` · ${q.data.category.toUpperCase()}` : ''}
      </Overline>
      <Display size={28} style={{ marginTop: 4 }}>
        {r.title}
      </Display>
      <Txt size={12} color={p.muted} style={{ marginTop: 4 }}>
        {meta}
      </Txt>
      {r.summary ? (
        <Txt size={13} color={p.muted} style={{ marginTop: 8, lineHeight: 19 }}>
          {r.summary}
        </Txt>
      ) : null}

      {!isDoc && mode === 'audio' ? (
        <>
          {/* progress (tap to seek) */}
          <Pressable onPress={seek} onLayout={(e) => setBarWidth(e.nativeEvent.layout.width || 1)} style={{ height: 24, justifyContent: 'center', marginTop: 10 }}>
            <View style={{ height: 3, borderRadius: 2, backgroundColor: p.border }}>
              <View style={{ width: `${frac * 100}%`, height: 3, borderRadius: 2, backgroundColor: p.primary }} />
            </View>
            <View style={{ position: 'absolute', left: frac * barWidth - 7, width: 14, height: 14, borderRadius: 7, backgroundColor: p.primary }} />
          </Pressable>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt size={11} color={p.muted}>
              {clock(position)}
            </Txt>
            <Txt size={11} color={p.muted}>
              {length ? clock(length) : '—'}
            </Txt>
          </View>

          {/* controls */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
            <Pressable
              onPress={() => player.setRate(SPEEDS[(speedIndex + 1) % SPEEDS.length])}
              accessibilityLabel="Playback speed"
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: p.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}
            >
              <Txt size={11.5} weight="bold">
                {SPEEDS[speedIndex]}x
              </Txt>
            </Pressable>
            <Pressable onPress={() => player.skip(-15)} hitSlop={10} accessibilityLabel="Back 15 seconds">
              <Icon name="play-back" size={28} color={p.text} />
            </Pressable>
            <Pressable
              onPress={() => (isCurrent ? player.toggle() : mediaUri ? player.play(r).catch((err) => notify("Can't play this sermon", errorText(err))) : notify('Nothing to play', 'This sermon has no recording yet.'))}
              accessibilityLabel={isCurrent && player.playing ? 'Pause' : 'Play'}
              style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: p.primary, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name={isCurrent && player.playing ? 'pause' : 'play'} size={32} color={p.onPrimary} />
            </Pressable>
            <Pressable onPress={() => player.skip(30)} hitSlop={10} accessibilityLabel="Forward 30 seconds">
              <Icon name="play-forward" size={28} color={p.text} />
            </Pressable>
            <RoundIconButton icon="reader-outline" size={44} onPress={() => setTranscriptOpen((o) => !o)} />
          </View>
          {isCurrent && player.buffering ? (
            <Txt size={11} color={p.muted} style={{ textAlign: 'center', marginTop: 6 }}>
              Loading…
            </Txt>
          ) : null}
        </>
      ) : null}

      {/* actions */}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
        <ActionBox icon={r.bookmarked ? 'bookmark' : 'bookmark-outline'} label={r.bookmarked ? 'Saved' : 'Save'} onPress={bookmark} />
        {isDoc ? (
          mediaUri ? <ActionBox icon="open-outline" label="Open" onPress={() => WebBrowser.openBrowserAsync(mediaUri)} /> : null
        ) : r.has_file ? (
          <ActionBox
            icon={q.data?.saved ? 'checkmark-circle-outline' : 'download-outline'}
            label={downloading ? 'Saving…' : q.data?.saved ? 'Downloaded' : 'Download'}
            onPress={downloading ? () => undefined : download}
          />
        ) : null}
        <ActionBox icon="share-social-outline" label="Share" onPress={share} />
      </View>

      {/* transcript / notes */}
      {paragraphs.length ? (
        <Card style={{ marginTop: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
            <Txt size={14} weight="bold" style={{ flex: 1 }}>
              {isDoc ? 'Notes' : 'Transcript'}
            </Txt>
            {paragraphs.length > 3 ? (
              <Pressable onPress={() => setTranscriptOpen((o) => !o)}>
                <Txt size={12.5} weight="bold" color={p.link} style={{ textDecorationLine: 'underline' }}>
                  {transcriptOpen ? 'Close' : 'Open'}
                </Txt>
              </Pressable>
            ) : null}
          </View>
          {(transcriptOpen || isDoc ? paragraphs : paragraphs.slice(0, 3)).map((line, i) =>
            !transcriptOpen && !isDoc && i === 1 ? (
              <View key={i} style={{ backgroundColor: p.red.soft, borderRadius: 10, padding: 10, marginVertical: 8 }}>
                <Txt size={12.5} weight="medium" color={isDark ? '#FFFFFF' : p.red.onSoft}>
                  {line}
                </Txt>
              </View>
            ) : (
              <Txt key={i} size={12.5} color={transcriptOpen || isDoc ? p.text : p.muted} style={{ marginBottom: 6, lineHeight: 19 }} selectable>
                {line}
              </Txt>
            ),
          )}
        </Card>
      ) : null}

      {q.data?.upNext.length ? (
        <>
          <SectionHeader title="Up next" />
          {q.data.upNext.map((x) => (
            <SermonTile key={x.id} sermon={toSermon(x, q.data?.categories.find((c) => c.id === x.category_id)?.name)} />
          ))}
        </>
      ) : null}
    </Screen>
  );
}

function ModeButton({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon: IconName;
  active: boolean;
  onPress: () => void;
}) {
  const { p, isDark } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 18,
        backgroundColor: active ? (isDark ? p.bg : '#FFFFFF') : 'transparent',
      }}
    >
      <Icon name={icon} size={15} color={active ? p.text : p.muted} />
      <Txt size={12.5} weight={active ? 'bold' : 'medium'} color={active ? p.text : p.muted} style={{ marginLeft: 5 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

function ActionBox({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <Card padding={12} style={{ flex: 1, alignItems: 'center' }} onPress={onPress}>
      <Icon name={icon} size={20} color={p.text} />
      <Txt size={12} weight="semibold" style={{ marginTop: 4 }}>
        {label}
      </Txt>
    </Card>
  );
}
