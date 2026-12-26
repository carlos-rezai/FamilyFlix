import { useState } from 'react';

import { Artwork, MoreIcon, PlayIcon, ProgressBar } from '@/primitives';
import type { EpisodeMenuItem, EpisodeRowEpisode } from '@/types';
import { useImageFallback } from '@/hooks/useImageFallback/useImageFallback';
import { useStillDrawn } from '@/hooks/useStillDrawn/useStillDrawn';
import { formatEpisodeTag, openOnKey, stopActivationKey } from '@/utils';
import {
  Root,
  Thumb,
  PlayHover,
  PlayDisc,
  ProgressWrap,
  Body,
  Heading,
  Code,
  Title,
  Line,
  ResumeLine,
  Controls,
  EpisodeMenu,
  MoreButton,
} from './EpisodeRow.styles';
import { MenuItem } from '../Menu/Menu';
import { WatchedButton } from '../WatchedButton/WatchedButton';

export interface EpisodeRowProps {
  episode: EpisodeRowEpisode;
  /** Open the episode. */
  onOpen: () => void;
  /** Flip the episode's watched mark. */
  onToggleWatched: () => void;
  /** What its **Episode menu** offers, in order: the feature's to decide. */
  menuItems: EpisodeMenuItem[];
}

/**
 * One episode on the season page: `mol.EpisodeRow` 1:1. The 16:9 thumbnail
 * (its **Still** when a Sync stored one, over the series' gradient) with a
 * hover play glyph and the resume bar, the `S02E04` code and title over the
 * air date and the **Resume label**, then the **Watched button** and the ⋯ of
 * its **Episode menu**. The row is a **Row card**
 * (`rowCard`, `cardFocus`) and one tab stop; the two buttons are tab stops of
 * their own that never open the episode. Until the menu's panel has gone the row
 * stands above its neighbours. Bar and ring both follow the
 * episode's `status`, never the percent.
 * Presentational — it knows no route and saves nothing.
 */
export function EpisodeRow({
  episode,
  onOpen,
  onToggleWatched,
  menuItems,
}: EpisodeRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  // Held through the menu's Exit: its panel still lies over the rows below.
  const raised = useStillDrawn(menuOpen);
  const code = formatEpisodeTag(episode);
  const title = episode.title || 'Untitled episode';
  const { url: stillUrl, onError } = useImageFallback(episode.stillUrl);

  return (
    <Root
      $raised={raised}
      role="button"
      tabIndex={0}
      aria-label={`${code} ${title}`}
      onClick={onOpen}
      onKeyDown={openOnKey(onOpen)}
    >
      <Thumb $g1={episode.g1} $g2={episode.g2}>
        {stillUrl ? (
          <Artwork
            url={stillUrl}
            image
            g1={episode.g1}
            g2={episode.g2}
            onError={onError}
          />
        ) : null}
        <PlayHover aria-hidden="true">
          <PlayDisc>
            <PlayIcon size={20} />
          </PlayDisc>
        </PlayHover>
        {episode.status === 'in-progress' ? (
          <ProgressWrap>
            <ProgressBar percent={episode.progress} height={4} track />
          </ProgressWrap>
        ) : null}
      </Thumb>
      <Body>
        <Heading>
          <Code>{code}</Code>
          <Title>{title}</Title>
        </Heading>
        {episode.airDate ? <Line>{episode.airDate}</Line> : null}
        {episode.resumeLabel ? (
          <ResumeLine>{episode.resumeLabel}</ResumeLine>
        ) : null}
      </Body>
      <Controls
        onClick={(event) => event.stopPropagation()}
        onKeyDown={stopActivationKey}
      >
        <WatchedButton
          status={episode.status}
          percent={episode.progress}
          rowLabel={code}
          onToggle={onToggleWatched}
        />
        <EpisodeMenu
          shieldsPage
          onOpenChange={setMenuOpen}
          trigger={(props) => (
            <MoreButton
              {...props}
              label={`More for ${code}`}
              title="More for this episode"
              size={36}
            >
              <MoreIcon size={20} />
            </MoreButton>
          )}
        >
          {menuItems.map((item) => (
            <MenuItem key={item.label} onSelect={item.onSelect}>
              {item.label}
            </MenuItem>
          ))}
        </EpisodeMenu>
      </Controls>
    </Root>
  );
}
