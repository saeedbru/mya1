import React from 'react';
import { Typography } from '@mui/material';

export interface EntityLink {
  name: string;
  type: 'project' | 'activity' | 'resource';
  id: string;
}

export interface UserLink {
  name: string;
  id: string;
}

interface ContentLinkOptions {
  text: string;
  entities?: EntityLink[];
  users?: UserLink[];
  onEntityClick?: (entity: EntityLink) => void;
  onUserClick?: (user: UserLink) => void;
}

export function renderContentWithMentions({
  text,
  entities = [],
  users = [],
  onEntityClick,
  onUserClick,
}: ContentLinkOptions): React.ReactNode[] {
  if (!text) return [text];

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;

  interface Match {
    start: number;
    end: number;
    type: 'entity' | 'user';
    value: string;
    displayValue: string;
    entity?: EntityLink;
    user?: UserLink;
  }

  const matches: Match[] = [];

  for (const entity of entities) {
    if (!entity.name) continue;
    const name = entity.name;
    const lowerName = name.toLowerCase();
    const lowerText = text.toLowerCase();
    let searchStart = 0;
    let index = lowerText.indexOf(lowerName, searchStart);
    while (index !== -1) {
      const overlaps = matches.some((m) => index >= m.start && index < m.end);
      if (!overlaps) {
        matches.push({
          start: index,
          end: index + lowerName.length,
          type: 'entity',
          value: name,
          displayValue: text.substring(index, index + lowerName.length),
          entity,
        });
      }
      searchStart = index + 1;
      index = lowerText.indexOf(lowerName, searchStart);
    }
  }

  for (const user of users) {
    if (!user.name) continue;
    const name = user.name;
    const lowerName = name.toLowerCase();
    const lowerText = text.toLowerCase();
    let searchStart = 0;
    let index = lowerText.indexOf(lowerName, searchStart);
    while (index !== -1) {
      const overlaps = matches.some((m) => index >= m.start && index < m.end);
      if (!overlaps) {
        matches.push({
          start: index,
          end: index + lowerName.length,
          type: 'user',
          value: name,
          displayValue: text.substring(index, index + lowerName.length),
          user,
        });
      }
      searchStart = index + 1;
      index = lowerText.indexOf(lowerName, searchStart);
    }
  }

  matches.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    return b.end - a.end;
  });

  const filteredMatches: Match[] = [];
  for (const m of matches) {
    const overlaps = filteredMatches.some(
      (fm) => (m.start >= fm.start && m.start < fm.end) || (fm.start >= m.start && fm.start < m.end)
    );
    if (!overlaps) {
      filteredMatches.push(m);
    }
  }
  filteredMatches.sort((a, b) => a.start - b.start);

  for (const m of filteredMatches) {
    if (m.start > lastIndex) {
      parts.push(text.slice(lastIndex, m.start));
    }

    if (m.type === 'entity' && m.entity) {
      parts.push(
        <Typography
          key={`entity-${key++}`}
          component="span"
          sx={{
            textDecoration: 'underline',
            cursor: 'pointer',
            color: 'primary.main',
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (onEntityClick) onEntityClick(m.entity!);
          }}
        >
          {m.displayValue || m.value}
        </Typography>
      );
    } else if (m.type === 'user' && m.user) {
      parts.push(
        <Typography
          key={`user-${key++}`}
          component="span"
          sx={{
            textDecoration: 'underline',
            cursor: 'pointer',
            color: 'primary.main',
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (onUserClick) onUserClick(m.user!);
          }}
        >
          {m.displayValue || m.value}
        </Typography>
      );
    } else {
      parts.push(text.slice(m.start, m.end));
    }

    lastIndex = m.end;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : [text];
}

export default renderContentWithMentions;