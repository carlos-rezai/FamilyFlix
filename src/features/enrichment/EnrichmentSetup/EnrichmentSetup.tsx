import {
  ENRICH_FIELD_LABELS,
  ENRICH_FIELDS,
  type BusyPhase,
  type EnrichField,
  type EnrichmentSummary,
  type EnrichScope,
  type TitlePick,
  type TitleReference,
} from '@/types';
import { LibraryTree } from '@/features/library-tree/LibraryTree/LibraryTree';
import { Button, Chip, DatabaseIcon, FolderIcon, StarIcon } from '@/primitives';
import { pickSize } from '@/utils';
import {
  enrichmentEstimate,
  layoutLine,
  pickScopeLine,
  pickStartLabel,
  singleScopeLabel,
} from '../enrichmentView/enrichmentView';
import { SavedRow } from '../SavedRow/SavedRow';
import { ScopeCard } from '../ScopeCard/ScopeCard';
import { SetupBanner } from '../SetupBanner/SetupBanner';
import {
  Chips,
  Estimate,
  GroupLabel,
  LetGoNote,
  RatingNote,
  SeriesNote,
  SourceNote,
  SourceNoteMono,
  Scopes,
  Stack,
  Star,
  StartRow,
  TargetDivider,
  Targets,
} from './EnrichmentSetup.styles';

export interface EnrichmentSetupProps {
  /** `single` draws _Just this movie_, `picked` _Pick titles_: one card. */
  scope: EnrichScope;
  /** What the library and the connection are, as the server read them. */
  summary: EnrichmentSummary;
  /** The title's name, once read — the _Just this …_ card's line. */
  title: string | null;
  /**
   * What the one title of a `single` run is — _Just this movie_ or _Just
   * this series_. A film by default.
   */
  titleKind?: TitleReference['kind'];
  /** The chips that are on. */
  fields: readonly EnrichField[];
  onToggleField: (field: EnrichField) => void;
  onStart: () => void;
  /**
   * Start's phase on the **Loader timing** while a start is sent: locked from
   * `waiting`, reading _Starting…_ or _Fetching…_ once `shown`.
   */
  starting: BusyPhase;
  /**
   * The **let-go line** under Start while a **Waiting run** has Decisions —
   * `null` draws none.
   */
  letGo: string | null;
  /** The **Pick** the host holds: the _Pick titles_ card's tree's ticks. */
  pick: TitlePick;
  /** A tick in the _Pick titles_ tree: the Pick it would make. */
  onPick: (pick: TitlePick) => void;
  /** The offline banner's _Retry_. */
  onRetry: () => void;
  /** The key banner's _Open Network settings_. */
  onOpenKeySettings: () => void;
}

/**
 * The **Setup step**, from `feat.EnrichmentFlow.dc.html`: the offline banner
 * and the key banner when either applies; the one scope card (_Just this
 * movie_ or _Just this series_ for one title, else _Pick titles_, which draws
 * the **Library tree** in `pick` mode under it, scrolling within 440px over the
 * host's **Pick**); the field chips with the rating
 * note; _Where it is saved_ with _Your library_ as Required and _Your library
 * folders_ as Always, the note under them; and Start: _Fetch
 * details_ for one title, or _Fetch details for N titles_ over a Pick (disabled
 * with none picked), with its estimate.
 */
export function EnrichmentSetup({
  scope,
  summary,
  title,
  titleKind = 'movie',
  fields,
  onToggleField,
  onStart,
  starting,
  letGo,
  pick,
  onPick,
  onRetry,
  onOpenKeySettings,
}: EnrichmentSetupProps) {
  const single = scope === 'single';
  const picked = pickSize(pick);
  const ready = summary.keySet && summary.online;
  return (
    <Stack>
      {summary.online ? null : (
        <SetupBanner
          tone="danger"
          title="No internet connection"
          line="FamilyFlix works fine offline. This is the one feature that needs the network. Everything already in your library stays available."
          actionLabel="Retry"
          onAction={onRetry}
        />
      )}
      {summary.keySet ? null : (
        <SetupBanner
          tone="accent"
          title="A TMDB API key is needed first"
          line="It’s free and takes a minute. Paste it under Settings → Network, and it stays on this machine."
          actionLabel="Open Network settings"
          onAction={onOpenKeySettings}
        />
      )}

      <div>
        <GroupLabel>What to fetch</GroupLabel>
        <Scopes role="radiogroup" aria-label="What to fetch">
          {single ? (
            <ScopeCard
              label={singleScopeLabel(titleKind)}
              description={title ?? ''}
              selected
            />
          ) : (
            <ScopeCard
              label="Pick titles"
              description={pickScopeLine(picked)}
              selected
            />
          )}
        </Scopes>
      </div>

      {single ? null : (
        <div>
          <LibraryTree mode="pick" height={440} pick={pick} onPick={onPick} />
        </div>
      )}

      <div>
        <GroupLabel>Fields to fill</GroupLabel>
        <Chips>
          {ENRICH_FIELDS.map((field) => (
            <Chip
              key={field}
              label={ENRICH_FIELD_LABELS[field]}
              selected={fields.includes(field)}
              onClick={() => onToggleField(field)}
            />
          ))}
        </Chips>
        <RatingNote>
          <Star>
            <StarIcon size={13} />
          </Star>
          Your household rating is yours. TMDB’s score is stored beside it,
          never over it.
        </RatingNote>
        <SeriesNote>
          Series get the same fields at show level, plus episode titles, air
          dates, and stills for every season found on disk.
        </SeriesNote>
      </div>

      <div>
        <GroupLabel>Where it is saved</GroupLabel>
        <Targets>
          <SavedRow
            glyph={<DatabaseIcon size={19} />}
            title="Your library"
            line="Always. This is what the app reads from."
            badge="Required"
          />
          <TargetDivider />
          <SavedRow
            glyph={<FolderIcon size={19} />}
            title="Your library folders"
            line={layoutLine(summary.libraryFolders)}
            path
            badge="Always"
          />
        </Targets>
        <SourceNote>
          Art goes into each title folder's{' '}
          <SourceNoteMono>Images</SourceNoteMono> folder, only where there isn’t
          one already: nothing of yours is ever replaced. The sheet in{' '}
          <SourceNoteMono>_meta</SourceNoteMono> is FamilyFlix’s own and is kept
          up to date.
        </SourceNote>
      </div>

      <StartRow>
        <Button
          label={single ? 'Fetch details' : pickStartLabel(picked)}
          variant={ready ? 'primary' : 'secondary'}
          size="md"
          onClick={onStart}
          disabled={!single && picked === 0}
          busy={starting}
          busyLabel={single ? 'Fetching…' : 'Starting…'}
        />
        <Estimate>{enrichmentEstimate(summary, scope, picked)}</Estimate>
      </StartRow>
      {letGo === null ? null : <LetGoNote>{letGo}</LetGoNote>}
    </Stack>
  );
}
