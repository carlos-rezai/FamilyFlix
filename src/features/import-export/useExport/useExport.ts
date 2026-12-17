import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type {
  BusyPhase,
  ExportField,
  ExportFormat,
  ExportResult,
  ExportSummary,
  TitlePick,
} from '@/types';
import { fetchExportSummary, startExport } from '../api/api';
import { folderBridge } from '@/api/folderBridge/folderBridge';
import { useDelayedBusy } from '@/hooks/useDelayedBusy/useDelayedBusy';

/** A `400`'s sentence and the field it is drawn under. */
export interface ExportFieldRefusal {
  field: ExportField;
  sentence: string;
}

export interface ExportState {
  /** The chosen **Export format** — `csv` on every open. */
  format: ExportFormat;
  /**
   * The **Export summary**: `null` until it lands, and `null` still if it
   * never does. It fills _Save to_, the **Folder name field** and its count,
   * and never blocks the export.
   */
  summary: ExportSummary | null;
  /** What _Save to_ holds — the summary's default until something is typed. */
  destination: string;
  /**
   * What the **Folder name field** holds — the summary's `defaultName` until
   * something is typed, and posted exactly as it stands.
   */
  name: string;
  /**
   * The export's **Busy phase**, on the **Loader timing**. Its outcome, a
   * `result` or a `refusal`, is drawn only once the loader's hold is out.
   */
  exporting: BusyPhase;
  /**
   * Whether images travel beside the sheet — the _Images_ toggle, on every
   * open.
   */
  images: boolean;
  /**
   * Whether subtitle files travel too — the _Subtitles_ toggle, off on every
   * open.
   */
  subtitles: boolean;
  /**
   * What the last press's `400` said and which field it is about; `null`
   * otherwise. Kept until the next press.
   */
  refusal: ExportFieldRefusal | null;
  /** What a `201` answered — **Export ready**; `null` until then. */
  result: ExportResult | null;
  /**
   * _What to export_: `false` for _The whole library_, on every open; `true`
   * for _Choose titles…_, which exports only the **Pick**.
   */
  choosing: boolean;
  /** The **Pick** _Choose titles…_' tree holds: nothing, on every open. */
  pick: TitlePick;
  /** Choose _Choose titles…_ (`true`) or _The whole library_ (`false`). */
  setChoosing: (choosing: boolean) => void;
  /** A tick in the tree: the Pick it makes. */
  setPick: (pick: TitlePick) => void;
  chooseFormat: (format: ExportFormat) => void;
  /** Take what was typed into _Save to_; the default never writes over it. */
  setDestination: (destination: string) => void;
  /** Take what was typed into the name; the default never writes over it. */
  setName: (name: string) => void;
  /**
   * _Browse…_: the native one-folder dialog, writing the folder picked into
   * _Save to_ and leaving it as it was on a cancel. `null` in a browser,
   * where there is no folder bridge — and no button.
   */
  browse: (() => Promise<void>) | null;
  /** Turn the _Images_ toggle on or off. */
  setImages: (images: boolean) => void;
  /** Turn the _Subtitles_ toggle on or off. */
  setSubtitles: (subtitles: boolean) => void;
  /**
   * Ask the server to write the export into _Save to_, naming the **Pick**
   * only while _Choose titles…_ is chosen. A `201` sets `result`,
   * a `400` sets `refusal` and keeps the idle face, and any other failure
   * leaves the dialog as it was — so this resolves rather than rejects.
   */
  exportLibrary: () => Promise<void>;
}

/** The **Pick** before a tick: no titles. */
const NO_PICK: TitlePick = { movieIds: [], seriesIds: [] };

/**
 * What the **Export dialog** holds, from the moment it opens: the format, the
 * summary, the destination, the name, and whether a request is in flight, was
 * refused or has written the **Export folder**.
 *
 * `open` is the reset: each opening puts the hook back to `csv`, images on,
 * subtitles off, the whole library and nothing picked, idle, nothing typed, refused or written, and fetches a fresh
 * summary. The summary's `defaultDestination` fills _Save to_ and its
 * `defaultName` the **Folder name field** once it lands, each never over what
 * was typed into it first — `useTmdbKey`'s rule. A summary or an export that
 * lands after the dialog has closed — or after it has been opened again —
 * redraws nothing. The export itself still happens: a close drops the
 * **Export ready** face, not the folder.
 */
export function useExport(open: boolean): ExportState {
  const [format, setFormat] = useState<ExportFormat>('csv');
  const [summary, setSummary] = useState<ExportSummary | null>(null);
  const [destination, setDestinationField] = useState('');
  const [name, setNameField] = useState('');
  const [images, setImages] = useState(true);
  const [subtitles, setSubtitles] = useState(false);
  const { phase: exporting, run } = useDelayedBusy();
  const [refusal, setRefusal] = useState<ExportFieldRefusal | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [pick, setPick] = useState<TitlePick>(NO_PICK);

  // Which opening is current. Bumped as each opening ends — on close, and on
  // unmount — so an answer that arrives for an earlier opening can tell it is
  // no longer wanted.
  const opening = useRef(0);
  // Whether _Save to_, and the name, have been edited in this opening.
  const destinationEdited = useRef(false);
  const nameEdited = useRef(false);
  // The folder bridge, read once per mount: `null` in a browser.
  const [bridge] = useState(folderBridge);

  useEffect(() => {
    if (!open) {
      return;
    }
    const current = opening.current;

    destinationEdited.current = false;
    nameEdited.current = false;
    setFormat('csv');
    setSummary(null);
    setDestinationField('');
    setNameField('');
    setImages(true);
    setSubtitles(false);
    setRefusal(null);
    setResult(null);
    setChoosing(false);
    setPick(NO_PICK);

    fetchExportSummary().then(
      (landed) => {
        if (opening.current !== current) {
          return;
        }
        setSummary(landed);
        if (!destinationEdited.current) {
          setDestinationField(landed.defaultDestination);
        }
        if (!nameEdited.current) {
          setNameField(landed.defaultName);
        }
      },
      () => undefined
    );

    return () => {
      opening.current += 1;
    };
  }, [open]);

  const chooseFormat = useCallback((next: ExportFormat) => {
    setFormat(next);
  }, []);

  const setDestination = useCallback((next: string) => {
    destinationEdited.current = true;
    setDestinationField(next);
  }, []);

  const setName = useCallback((next: string) => {
    nameEdited.current = true;
    setNameField(next);
  }, []);

  const browse = useMemo(
    () =>
      bridge === null
        ? null
        : async () => {
            const picked = await bridge.pickOne();
            if (picked !== null) {
              setDestination(picked);
            }
          },
    [bridge, setDestination]
  );

  const exportLibrary = useCallback(async () => {
    const current = opening.current;
    try {
      const outcome = await run(() =>
        startExport({
          format,
          destination,
          images,
          subtitles,
          name,
          ...(choosing ? { pick } : {}),
        })
      );
      if (opening.current !== current) {
        return;
      }
      if (outcome.kind === 'written') {
        setRefusal(null);
        setResult(outcome.result);
      } else {
        setRefusal({ field: outcome.field, sentence: outcome.sentence });
      }
    } catch {
      // Any other failure leaves the dialog as it was: the button comes back.
    }
  }, [run, format, destination, images, subtitles, name, choosing, pick]);

  return {
    format,
    summary,
    destination,
    name,
    images,
    subtitles,
    exporting,
    refusal,
    result,
    choosing,
    pick,
    setChoosing,
    setPick,
    chooseFormat,
    setDestination,
    setName,
    browse,
    setImages,
    setSubtitles,
    exportLibrary,
  };
}
