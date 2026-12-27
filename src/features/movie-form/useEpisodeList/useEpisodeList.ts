import { useCallback, useMemo, useState } from 'react';

import type {
  EpisodeFormRow,
  MovieFormSubtitle,
  MovieFormVideo,
} from '@/types';
import { formatEpisodeTag } from '@/utils';
import {
  foundFile,
  pickedFile,
  pickedSubtitle,
  typedNumber,
} from '../formValues/formValues';
import { nextRowKey } from '../nextRowKey/nextRowKey';
import { readEpisodeTag } from '../readEpisodeTag/readEpisodeTag';

/**
 * Why the **Save gate** refuses one row: which number field is at fault, and
 * the sentence the row draws under its controls.
 */
export interface EpisodeRefusal {
  season: boolean;
  number: boolean;
  message: string;
}

/** A blank season or number. */
const BLANK = 'Give this episode a season and an episode number.';

/** A pair two rows share, spelled as the tag. */
const shared = (tag: string) => `Another file is also ${tag}.`;

/** A pair the joined series holds already. */
const held = (tag: string) => `The series already has ${tag}.`;

export interface EpisodeList {
  /** The rows, in the order they landed — never re-sorted on an edit. */
  episodes: EpisodeFormRow[];
  /**
   * Append a pick, by its files' paths: its tagged files in tag order, prefilled from the tag, then
   * its untagged ones, each the next free number in season 1.
   */
  addEpisodeFiles: (paths: readonly string[]) => void;
  /**
   * Put a held series' rows in place of the list — the **Series edit job**'s
   * opening, each row under its episode's id with **Stored file** slots — or
   * the **Series Resolve**'s found rows, with the `season x number` pairs a
   * joined series holds already, which the gate then refuses. Rows the **Form
   * memory** kept come back the same way.
   */
  holdEpisodes: (
    rows: readonly EpisodeFormRow[],
    taken?: readonly string[]
  ) => void;
  setSeason: (key: string, season: string) => void;
  setNumber: (key: string, number: string) => void;
  setEpisodeTitle: (key: string, title: string) => void;
  removeEpisode: (key: string) => void;
  /** Put a picked **Still** into the row holding `key`. */
  pickEpisodeStill: (key: string, file: File) => void;
  /** Empty the row's still slot; a held still goes on save. */
  removeEpisodeStill: (key: string) => void;
  /** Append a picked track to the row holding `rowKey`, in English. */
  addEpisodeSubtitle: (rowKey: string, file: File) => void;
  changeEpisodeSubtitleLanguage: (
    rowKey: string,
    subtitleKey: string,
    language: string
  ) => void;
  removeEpisodeSubtitle: (rowKey: string, subtitleKey: string) => void;
  /**
   * Each row the gate refuses, by its key, with why; a row it takes is absent.
   */
  refusals: Readonly<Record<string, EpisodeRefusal>>;
  /**
   * The series half of the **Save gate**: at least one row, and none refused —
   * every season and number filled in (0 counts), no (season, number) pair
   * twice, and none a joined series holds.
   */
  episodesComplete: boolean;
}

/** The smallest number at least 1 that season 1 does not hold yet. */
function nextFreeInSeasonOne(taken: Set<number>): number {
  let number = 1;
  while (taken.has(number)) {
    number += 1;
  }
  return number;
}

/** The **Movie form**'s episode list: keyed rows, read off a pick's tags. */
export function useEpisodeList(): EpisodeList {
  const [episodes, setEpisodes] = useState<EpisodeFormRow[]>([]);
  const [taken, setTaken] = useState<ReadonlySet<string>>(() => new Set());

  const addEpisodeFiles = useCallback((paths: readonly string[]) => {
    const keyed = paths.map((path) => ({
      key: nextRowKey('episode'),
      file: foundFile(path),
    }));

    setEpisodes((current) => {
      const tagged: { row: EpisodeFormRow; season: number; number: number }[] =
        [];
      const untagged: { key: string; file: MovieFormVideo }[] = [];
      for (const { key, file } of keyed) {
        // A pick is a Show folder's root, so the Episode word reads as season 1.
        const tag = readEpisodeTag(file.filename, 1);
        if (tag === null) {
          untagged.push({ key, file });
          continue;
        }
        tagged.push({
          season: tag.season,
          number: tag.number,
          row: {
            key,
            file,
            season: String(tag.season),
            number: String(tag.number),
            title: tag.title ?? '',
            subtitles: [],
            still: null,
          },
        });
      }
      tagged.sort((a, b) => a.season - b.season || a.number - b.number);

      const added = tagged.map(({ row }) => row);
      const seasonOne = new Set<number>();
      for (const row of [...current, ...added]) {
        const number = typedNumber(row.number);
        if (typedNumber(row.season) === 1 && number !== null) {
          seasonOne.add(number);
        }
      }
      for (const { key, file } of untagged) {
        const number = nextFreeInSeasonOne(seasonOne);
        seasonOne.add(number);
        added.push({
          key,
          file,
          season: '1',
          number: String(number),
          title: '',
          subtitles: [],
          still: null,
        });
      }
      return [...current, ...added];
    });
  }, []);

  const holdEpisodes = useCallback(
    (rows: readonly EpisodeFormRow[], held: readonly string[] = []) => {
      setEpisodes([...rows]);
      setTaken(new Set(held));
    },
    []
  );

  const edit = useCallback(
    (key: string, change: Partial<EpisodeFormRow>) =>
      setEpisodes((current) =>
        current.map((row) => (row.key === key ? { ...row, ...change } : row))
      ),
    []
  );

  const setSeason = useCallback(
    (key: string, season: string) => edit(key, { season }),
    [edit]
  );
  const setNumber = useCallback(
    (key: string, number: string) => edit(key, { number }),
    [edit]
  );
  const setEpisodeTitle = useCallback(
    (key: string, title: string) => edit(key, { title }),
    [edit]
  );
  const removeEpisode = useCallback(
    (key: string) =>
      setEpisodes((current) => current.filter((row) => row.key !== key)),
    []
  );
  const pickEpisodeStill = useCallback(
    (key: string, file: File) => edit(key, { still: pickedFile(file) }),
    [edit]
  );
  const removeEpisodeStill = useCallback(
    (key: string) => edit(key, { still: null }),
    [edit]
  );

  const editSubtitles = useCallback(
    (
      rowKey: string,
      change: (subtitles: MovieFormSubtitle[]) => MovieFormSubtitle[]
    ) =>
      setEpisodes((current) =>
        current.map((row) =>
          row.key === rowKey
            ? { ...row, subtitles: change(row.subtitles) }
            : row
        )
      ),
    []
  );

  const addEpisodeSubtitle = useCallback(
    (rowKey: string, file: File) => {
      const key = nextRowKey('episode-subtitle');
      editSubtitles(rowKey, (subtitles) => [
        ...subtitles,
        pickedSubtitle(key, file),
      ]);
    },
    [editSubtitles]
  );
  const changeEpisodeSubtitleLanguage = useCallback(
    (rowKey: string, subtitleKey: string, language: string) =>
      editSubtitles(rowKey, (subtitles) =>
        subtitles.map((subtitle) =>
          subtitle.key === subtitleKey ? { ...subtitle, language } : subtitle
        )
      ),
    [editSubtitles]
  );
  const removeEpisodeSubtitle = useCallback(
    (rowKey: string, subtitleKey: string) =>
      editSubtitles(rowKey, (subtitles) =>
        subtitles.filter((subtitle) => subtitle.key !== subtitleKey)
      ),
    [editSubtitles]
  );

  const refusals = useMemo(() => {
    const refused: Record<string, EpisodeRefusal> = {};
    const byPair = new Map<string, string[]>();
    for (const row of episodes) {
      const season = typedNumber(row.season);
      const number = typedNumber(row.number);
      if (season === null || number === null) {
        refused[row.key] = {
          season: season === null,
          number: number === null,
          message: BLANK,
        };
        continue;
      }
      const pair = `${season}x${number}`;
      const tag = formatEpisodeTag({ season, number });
      if (taken.has(pair)) {
        refused[row.key] = { season: true, number: true, message: held(tag) };
      }
      byPair.set(pair, [...(byPair.get(pair) ?? []), row.key]);
    }
    for (const [pair, keys] of byPair) {
      if (keys.length < 2) {
        continue;
      }
      const [season, number] = pair.split('x').map(Number);
      const message = shared(formatEpisodeTag({ season, number }));
      for (const key of keys) {
        refused[key] = { season: true, number: true, message };
      }
    }
    return refused;
  }, [episodes, taken]);

  const episodesComplete =
    episodes.length > 0 && Object.keys(refusals).length === 0;

  return {
    episodes,
    addEpisodeFiles,
    holdEpisodes,
    setSeason,
    setNumber,
    setEpisodeTitle,
    removeEpisode,
    pickEpisodeStill,
    removeEpisodeStill,
    addEpisodeSubtitle,
    changeEpisodeSubtitleLanguage,
    removeEpisodeSubtitle,
    refusals,
    episodesComplete,
  };
}
