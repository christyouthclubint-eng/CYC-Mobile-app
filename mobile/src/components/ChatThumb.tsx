import React from 'react';
import { View } from 'react-native';

import { chatColor, chatIcon } from '../lib/chat';
import type { ChatSummary } from '../lib/types';
import { Icon, IconName } from './Icon';
import { PersonAvatar } from './PersonAvatar';

/** Picture for a chat: the person's photo for a one-to-one chat, an icon tile for a group. */
export function ChatThumb({ chat, size, rounded }: { chat: Pick<ChatSummary, 'kind' | 'title' | 'other'>; size: number; rounded?: number }) {
  if (chat.kind === 'direct') return <PersonAvatar name={chat.other?.display_name ?? chat.title} uri={chat.other?.avatar_url} size={size} />;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: rounded ?? size / 2,
        backgroundColor: chatColor(chat),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={chatIcon(chat) as IconName} size={size * 0.5} color="#FFFFFF" />
    </View>
  );
}
