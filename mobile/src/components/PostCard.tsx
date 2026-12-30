import React from 'react';
import { View, type ViewStyle } from 'react-native';

import { timeAgo } from '../lib/format';
import { authorName } from '../lib/posts';
import type { Post } from '../lib/types';
import { useTheme } from '../theme/ThemeContext';
import { Icon } from './Icon';
import { PersonAvatar } from './PersonAvatar';
import { Txt } from './Txt';
import { Card } from './ui';

/** One post in a feed. Tapping it opens the post with its comments. */
export function PostCard({
  post,
  onPress,
  fallbackAuthor,
  lines,
  style,
}: {
  post: Post;
  onPress?: () => void;
  fallbackAuthor?: string;
  /** Cut long posts to this many lines (the full text is on the post page). */
  lines?: number;
  style?: ViewStyle;
}) {
  const { p } = useTheme();
  const name = authorName(post, fallbackAuthor);
  return (
    <Card onPress={onPress} style={{ marginBottom: 10, ...style }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
        <PersonAvatar name={name} uri={post.author_avatar_url} size={32} />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Txt size={13} weight="bold" numberOfLines={1}>
            {name}
          </Txt>
          <Txt size={11} color={p.muted}>
            {timeAgo(post.created_at)}
            {post.edited_at ? ' · Edited' : ''}
          </Txt>
        </View>
      </View>
      <Txt size={13.5} style={{ lineHeight: 20 }} numberOfLines={lines}>
        {post.body}
      </Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
        <Icon name="chatbubble-outline" size={15} color={p.muted} />
        <Txt size={12} color={p.muted} style={{ marginLeft: 6 }}>
          {post.comment_count === 0 ? 'Comment' : `${post.comment_count} ${post.comment_count === 1 ? 'comment' : 'comments'}`}
        </Txt>
      </View>
    </Card>
  );
}
