import { useStillDrawn } from '@/hooks/useStillDrawn/useStillDrawn';
import {
  ChevronLeftIcon,
  FullscreenIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PlaylistIcon,
  PreviousIcon,
  SkipBackIcon,
  SkipForwardIcon,
  SubtitlesIcon,
} from '@/primitives';
import type { AudioTrack, Subtitle } from '@/types';

import { AudioMenu } from '../AudioMenu/AudioMenu';
import type { PlayerListSection } from '../playerList/playerList';
import { PlayerListMenu } from '../PlayerListMenu/PlayerListMenu';
import { PlayerScrubber } from '../PlayerScrubber/PlayerScrubber';
import { SubtitleMenu } from '../SubtitleMenu/SubtitleMenu';
import { VolumeSlider } from '../VolumeSlider/VolumeSlider';
import {
  BackPill,
  BottomBar,
  PlaylistChip,
  RowSpacer,
  SubtitleButton,
  Title,
  TopBar,
  ChromeIconButton,
  TransportRow,
} from './PlayerControls.styles';

export interface PlayerControlsProps {
  /** The film's name, for the serif line beside the Back pill. */
  title: string;
  /** Whether the **Chrome** is on screen, or has faded into **Idle**. */
  visible: boolean;
  /** Whether the film is running, which is the transport button's face. */
  playing: boolean;
  /** The **Absolute position** the film is at, in seconds. */
  position: number;
  /** How long the film runs, from the **Playback read** by way of the screen above. */
  duration: number;
  /** How loud the film is, 0–1. */
  volume: number;
  /** Whether the film is silenced. */
  muted: boolean;
  /**
   * Whether the film has any **Subtitles** beside it. A film with none gets no
   * CC pill at all rather than a disabled one — a dead control on this screen is
   * a question a parent has to ask someone.
   */
  hasSubtitles: boolean;
  /**
   * Whether the film offers two **Audio tracks** or more. The **Audio picker**
   * is drawn only then, and absent rather than disabled otherwise — CC's rule
   * from the other side: a menu of one choice is a question with one answer.
   */
  hasAudioTracks: boolean;
  /** Whether the **Subtitle overlay** is showing, which is the pill's face. */
  subtitlesOn: boolean;
  /** Leave the player, back to the screen it was opened from. */
  onBack: () => void;
  /** Stop a running film, or start a stopped one. */
  onTogglePlay: () => void;
  /** Take the film to a second — the **Scrubber**, on release. */
  onSeek: (seconds: number) => void;
  /**
   * Move the film by a signed number of seconds. One handler with a delta
   * rather than two, because the keyboard map arrives next and has to move the
   * film the same way these buttons do rather than by a second code path.
   */
  onSkip: (deltaSeconds: number) => void;
  /** Set how loud the film is. */
  onVolumeChange: (value: number) => void;
  /** Silence the film, or give back the level it was at. */
  onToggleMute: () => void;
  /**
   * Turn subtitles on, or take them away again. One handler rather than an on
   * and an off: the state is the screen's, and this component is handed it
   * rather than remembering it.
   */
  onToggleSubtitles: () => void;
  /**
   * Fill the screen with the player's surface, or come back out of it. One
   * handler rather than two, and no `pressed` face: the prototype draws one
   * glyph in one state, and the document is where the answer to "are we
   * fullscreen" actually lives.
   */
  onToggleFullscreen: () => void;
  /** The offered **Audio tracks**, the picker's menu. */
  audioTracks: AudioTrack[];
  /** The track playing, marked in the picker's menu. */
  audioTrack: AudioTrack | null;
  /** A track chosen in the picker's menu. */
  onChooseAudio: (track: AudioTrack) => void;
  /** Told when the picker's menu opens or shuts, so the screen can hold the chrome up. */
  onAudioMenuChange: (open: boolean) => void;
  /**
   * Whether the film has two **Subtitles** or more. The **Subtitle picker** is
   * drawn in the CC pill's place only then; with one the pill is the toggle.
   */
  hasSubtitlePicker: boolean;
  /** The film's **Subtitles** in track order, the picker's rows. */
  subtitles: Subtitle[];
  /** The **Subtitle track**, marked in the picker's menu while subtitles show. */
  subtitleTrack: Subtitle | null;
  /** A row chosen in the picker's menu: the Subtitle, or `null` for _Off_. */
  onChooseSubtitle: (subtitle: Subtitle | null) => void;
  /** Told when the picker's menu opens or shuts, so the screen can hold the chrome up. */
  onSubtitleMenuChange: (open: boolean) => void;
  /**
   * Whether **Episode skip**'s pair is drawn: for an episode, and for any title
   * played in a playlist, but not for a movie by itself. Known from the first
   * frame, before any read.
   */
  hasEpisodeSkip: boolean;
  /**
   * Whether the title is played in a playlist: the pair and the **Player list**
   * are then named for its **Playlist queue**.
   */
  inPlaylist: boolean;
  /**
   * The playlist and the place in it, _Friday family night · 3 of 9_, on a chip
   * before the title; `null` draws none.
   */
  playlistLabel: string | null;
  /**
   * Play the title before this one, or `null` where there is none to go to: the
   * button is then disabled rather than absent, so nothing moves under the
   * pointer from one press to the next.
   */
  onPreviousEpisode: (() => void) | null;
  /** Play the title after this one, or `null`, as above. */
  onNextEpisode: (() => void) | null;
  /**
   * The **Player list**, drawn when the skip pair is; empty until it lands, and
   * the button is then disabled.
   */
  playerList: PlayerListSection[];
  /** Told when the list opens or shuts, so the screen can hold the chrome up. */
  onPlayerListChange: (open: boolean) => void;
  /**
   * Whether any of the three menus is open. The bottom bar then stands above
   * the **Up next card** and the subtitle line: a menu opened by hand is drawn
   * over what appears by itself. It stays there until the panel has gone.
   */
  menuOpen: boolean;
}

/**
 * What the ±10s buttons move the film by, in seconds — and therefore what ←/→
 * move it by, because `usePlayerKeys` imports this one rather than declaring a
 * second. The chrome is where the number lives: it is written on the buttons'
 * own labels, and a keyboard that skipped by a different amount than the button
 * beside it would be the exact drift the keyboard hook exists to prevent.
 */
export const SKIP_SECONDS = 10;

/** How far each bar drifts as it fades — out the way it came in. */
const TOP_DRIFT = '-12px';
const BOTTOM_DRIFT = '12px';

/**
 * The **Chrome**: the player's two overlaid bars (Back pill, a playlist's chip
 * and serif title above, the transport row below), which fade in and out
 * together as one thing.
 *
 * It is presentational. It is handed what is true and what to call, and decides
 * nothing: whether the chrome may fade at all is `useControlsVisibility`'s
 * question, and whether the film is playing is `usePlayback`'s.
 *
 * **Faded is not merely invisible.** The bars stay mounted so they have
 * something to fade back from, but their controls are unmounted while they are
 * gone — an invisible Back pill a keyboard can still land on is a control
 * nobody can see, and `pointer-events: none` alone would leave it exactly that.
 *
 * What it draws is `feat.PlayerControls.dc.html`, every control of it. The
 * fullscreen button was the last one held back, on the rule that a control which
 * does nothing when a parent presses it is worse than one that is not there yet;
 * there is something behind it now. The CC pill obeys the same rule from the
 * other direction — it is drawn only for a film that has **Subtitles**, and
 * absent rather than disabled for one that does not, which is why fullscreen
 * sits after it and is drawn for every film.
 *
 * **Episode skip**'s pair is the exception: absent for a movie by itself, but
 * disabled at the first or last episode of the show, or title of the playlist.
 * CC is missing for a whole film, while this pair changes from one press to the
 * next, and a button that came and went would move the other under the pointer.
 * The **Player list**'s button, directly before fullscreen, keeps the same rule.
 */
export function PlayerControls({
  title,
  visible,
  playing,
  position,
  duration,
  volume,
  muted,
  hasSubtitles,
  hasAudioTracks,
  subtitlesOn,
  onBack,
  onTogglePlay,
  onSeek,
  onSkip,
  onVolumeChange,
  onToggleMute,
  onToggleSubtitles,
  onToggleFullscreen,
  audioTracks,
  audioTrack,
  onChooseAudio,
  onAudioMenuChange,
  hasSubtitlePicker,
  subtitles,
  subtitleTrack,
  onChooseSubtitle,
  onSubtitleMenuChange,
  hasEpisodeSkip,
  inPlaylist,
  playlistLabel,
  onPreviousEpisode,
  onNextEpisode,
  playerList,
  onPlayerListChange,
  menuOpen,
}: PlayerControlsProps) {
  const raised = useStillDrawn(menuOpen);
  const previousLabel = inPlaylist
    ? 'Previous in playlist'
    : 'Previous episode';
  const nextLabel = inPlaylist ? 'Next in playlist' : 'Next episode';

  return (
    <>
      <TopBar $visible={visible} $drift={TOP_DRIFT} aria-hidden={!visible}>
        {visible ? (
          <BackPill type="button" onClick={onBack}>
            <ChevronLeftIcon />
            Back
          </BackPill>
        ) : null}
        {playlistLabel === null ? null : (
          <PlaylistChip>
            <PlaylistIcon size={14} />
            <span>{playlistLabel}</span>
          </PlaylistChip>
        )}
        <Title>{title}</Title>
      </TopBar>

      <BottomBar
        $visible={visible}
        $drift={BOTTOM_DRIFT}
        $raised={raised}
        aria-hidden={!visible}
      >
        {visible ? (
          <>
            <PlayerScrubber
              position={position}
              duration={duration}
              onSeek={onSeek}
            />
            <TransportRow>
              <ChromeIconButton
                label={playing ? 'Pause' : 'Play'}
                size={48}
                onClick={onTogglePlay}
              >
                {playing ? <PauseIcon size={24} /> : <PlayIcon size={24} />}
              </ChromeIconButton>
              <ChromeIconButton
                label="Back 10s"
                title="Back 10s"
                size={44}
                onClick={() => onSkip(-SKIP_SECONDS)}
              >
                <SkipBackIcon size={22} />
              </ChromeIconButton>
              <ChromeIconButton
                label="Forward 10s"
                title="Forward 10s"
                size={44}
                onClick={() => onSkip(SKIP_SECONDS)}
              >
                <SkipForwardIcon size={22} />
              </ChromeIconButton>
              {hasEpisodeSkip ? (
                <>
                  <ChromeIconButton
                    label={previousLabel}
                    title={previousLabel}
                    size={44}
                    disabled={onPreviousEpisode === null}
                    onClick={() => onPreviousEpisode?.()}
                  >
                    <PreviousIcon size={22} />
                  </ChromeIconButton>
                  <ChromeIconButton
                    label={nextLabel}
                    title={nextLabel}
                    size={44}
                    disabled={onNextEpisode === null}
                    onClick={() => onNextEpisode?.()}
                  >
                    <NextIcon size={22} />
                  </ChromeIconButton>
                </>
              ) : null}
              <VolumeSlider
                volume={volume}
                muted={muted}
                onVolumeChange={onVolumeChange}
                onToggleMute={onToggleMute}
              />
              <RowSpacer />
              {hasAudioTracks ? (
                <AudioMenu
                  tracks={audioTracks}
                  playing={audioTrack}
                  onChoose={onChooseAudio}
                  onOpenChange={onAudioMenuChange}
                />
              ) : null}
              {hasSubtitlePicker ? (
                <SubtitleMenu
                  subtitles={subtitles}
                  showing={subtitlesOn ? subtitleTrack : null}
                  onChoose={onChooseSubtitle}
                  onOpenChange={onSubtitleMenuChange}
                />
              ) : hasSubtitles ? (
                <SubtitleButton
                  type="button"
                  aria-label="Subtitles"
                  aria-pressed={subtitlesOn}
                  $on={subtitlesOn}
                  onClick={onToggleSubtitles}
                >
                  <SubtitlesIcon size={22} />
                  CC
                </SubtitleButton>
              ) : null}
              {hasEpisodeSkip ? (
                <PlayerListMenu
                  name={inPlaylist ? 'Playlist' : 'Episodes'}
                  sections={playerList}
                  onOpenChange={onPlayerListChange}
                />
              ) : null}
              <ChromeIconButton
                label="Fullscreen"
                title="Fullscreen"
                size={44}
                onClick={onToggleFullscreen}
              >
                <FullscreenIcon size={22} />
              </ChromeIconButton>
            </TransportRow>
          </>
        ) : null}
      </BottomBar>
    </>
  );
}
