import {
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';

import { useExit } from '@/hooks/useExit/useExit';
import {
  Scrim,
  Card,
  Header,
  HeaderRow,
  IconTile,
  Heading,
  Title,
  Subtitle,
  CloseButton,
  Body,
  Face,
  type ModalSize,
} from './Modal.styles';
import { DialogLoader } from '../DialogLoader/DialogLoader';

export interface ModalProps {
  /**
   * Whether the dialog is open. Closed, it is drawn for its **Exit** as it last
   * was, whatever its other props say by then, and after that not at all.
   */
  open: boolean;
  /** The heading, and the dialog's accessible name. */
  title: string;
  /** The faint line under the heading. */
  subtitle?: string;
  /**
   * The glyph in the 44px tile beside the heading. Decorative — kept out of
   * the accessible name — and when there is none, the tile is not drawn either.
   */
  icon?: ReactNode;
  /** What the ✕, Escape and a press on the scrim all ask for. */
  onClose: () => void;
  /**
   * The card is the children: no header, no ✕, no body padding, and `title`
   * becomes the card's `aria-label` rather than a heading on screen. For a
   * face the prototype draws with no header at all — the **Export dialog**'s
   * **Export ready** — swapped inside the same card so the pop-in runs once.
   * Escape and the scrim still ask `onClose`, and focus still moves in and
   * back out.
   */
  bare?: boolean;
  /**
   * The **Locked** modal: while a destructive action runs, Escape and the
   * scrim ask nothing and the ✕ is not drawn. The caller unlocks it when the
   * action settles, and every way out is back.
   */
  locked?: boolean;
  /**
   * The **Dialog loader**'s label. Given, the card is `aria-busy`, its idle
   * face (header and ✕ included) stays laid out but hidden, out of the
   * accessible tree and off the Tab ring, the loader is drawn over it, and
   * the card takes focus. The card itself is never remounted across the
   * change, so it keeps its own size and pops in once.
   */
  loader?: string;
  /**
   * The card's width: `narrow` 440px, `default` 520px, `wide` the 600px one
   * that scrolls within the viewport (the **Export dialog**), or `picker`, 680
   * by 620px.
   */
  size?: ModalSize;
  /** `alertdialog` for a card that asks before something is lost. */
  role?: 'dialog' | 'alertdialog';
  /**
   * What takes focus as the card opens, in place of the card itself: a dialog
   * that is one field to fill in. Named only where a reflexive Enter is safe.
   */
  initialFocus?: RefObject<HTMLElement | null>;
  /** The card's body, below the header — or, `bare`, the whole card. */
  children: ReactNode;
}

/**
 * What a Tab can land on inside the card, in reading order. `tabindex="-1"` is
 * excluded on purpose: the card itself carries it, and it is where focus
 * starts, not a stop on the ring.
 */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The ring's stops, less any inside a hidden face: a plain focusable query
 * still matches the buttons a loader has hidden.
 */
const focusablesIn = (card: HTMLElement) =>
  Array.from(card.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) => element.closest('[aria-hidden="true"]') === null
  );

/**
 * The scrimmed, centred card every dialog in the app is drawn on — the Delete
 * dialog first, the Export dialog after it.
 *
 * Rendered through a portal to the document body rather than in place: a scrim
 * inside the detail page's scroll container would scroll with it, and the
 * fixed corner controls it must cover sit at their own z-index. Mounting only
 * when open, rather than hiding when closed, is what lets a caller keep one
 * `<Modal>` in its tree without paying for it.
 *
 * Closed, it is held for its **Exit** (`useExit`) with all it drew: words, size
 * and face. By then it is only a picture: inert from the scrim down, so a press
 * lands on the page under it, its keys and its focus already given back. Opened
 * again meanwhile, the picture goes and the content starts afresh.
 *
 * The whole of the dismissal contract lives here, on the argument `Menu` made:
 * it is the half that is easy to half-implement. Three ways out — the ✕,
 * Escape, a press on the scrim — and each one asks the caller to close through
 * `onClose`; a press inside the card is not a way out. On open, focus moves to
 * the card itself and to no button, so a reflexive Enter does nothing, unless
 * the caller names an `initialFocus`. Tab is held inside: off the last
 * focusable it wraps to the first, and Shift+Tab off the first wraps to the
 * last, so focus never reaches the scrimmed page. On close, focus goes back to
 * whatever had it before the card opened. Bespoke rather than a native
 * `<dialog>` — jsdom cannot drive `showModal()` — and no scroll-locking behind
 * the scrim, because the prototype does not.
 */
export function Modal(props: ModalProps) {
  const { open, onClose, locked = false, loader, initialFocus } = props;
  const { shown, leaving } = useExit(open ? props : null);
  // Which opening this is, the content's key: each one mounts it afresh.
  const [wasOpen, setWasOpen] = useState(open);
  const [opening, setOpening] = useState(0);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setOpening(opening + 1);
    }
  }
  const titleId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  /** A **Dialog loader** is asked for. */
  const busy = loader !== undefined;

  // Focus in on open, and back out on close, to the element that had it. Taken
  // as the card opens rather than as it shuts: the ✕ that was pressed is gone
  // with the card by the time the close runs, and the active element by then
  // is the body.
  useEffect(() => {
    if (!open) {
      return;
    }

    const previous = document.activeElement;
    const card = cardRef.current;
    (initialFocus?.current ?? card)?.focus();

    return () => {
      if (previous instanceof HTMLElement) {
        previous.focus();
      }
      // The element can be gone, and the leaving card is still drawn: focus
      // then falls to the page rather than staying in it.
      const active = document.activeElement;
      if (active instanceof HTMLElement && card?.contains(active)) {
        active.blur();
      }
    };
  }, [open, initialFocus]);

  // A loader hides the button that had focus; focus goes to the card, where
  // the ring finds nothing to move to.
  useEffect(() => {
    if (open && busy) {
      cardRef.current?.focus();
    }
  }, [open, busy]);

  // The keys, listened for only while open: Escape is the second way out, and
  // Tab at either end of the card's focusables wraps rather than leaving.
  useEffect(() => {
    if (!open) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!locked) {
          onClose();
        }
        return;
      }

      const card = cardRef.current;
      if (event.key !== 'Tab' || card === null) {
        return;
      }

      const focusables = focusablesIn(card);
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (first === undefined || last === undefined) {
        event.preventDefault();
        return;
      }

      const active = document.activeElement;
      if (event.shiftKey) {
        // From the first focusable, or from the card itself, backwards is off
        // the top of the card; the ring closes on its last focusable.
        if (active === first || active === card || !card.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !card.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, locked, onClose]);

  if (shown === null) {
    return null;
  }

  // What is drawn is what is shown, which a leaving card's own props no longer
  // are.
  const {
    title,
    subtitle,
    icon,
    bare = false,
    size = 'default',
    role = 'dialog',
    children,
  } = shown;
  const loading = shown.loader !== undefined;

  // The third way out: a press that lands on the scrim itself. A press inside
  // the card bubbles up to here too, and its target says where it started.
  const onScrimClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (open && !locked && event.target === event.currentTarget) {
      onClose();
    }
  };

  return createPortal(
    <Scrim
      key={opening}
      $size={size}
      $leaving={leaving}
      inert={leaving || undefined}
      aria-hidden={leaving ? 'true' : undefined}
      onClick={onScrimClick}
    >
      <Card
        ref={cardRef}
        role={role}
        aria-modal="true"
        aria-label={bare ? title : undefined}
        aria-labelledby={bare ? undefined : titleId}
        tabIndex={-1}
        $size={size}
        $leaving={leaving}
        aria-busy={loading ? 'true' : undefined}
      >
        <Face $hidden={loading} $size={size}>
          {bare ? (
            children
          ) : (
            <>
              <Header>
                <HeaderRow>
                  {icon === undefined ? null : (
                    <IconTile aria-hidden="true">{icon}</IconTile>
                  )}
                  <Heading>
                    <Title id={titleId}>{title}</Title>
                    {subtitle === undefined ? null : (
                      <Subtitle>{subtitle}</Subtitle>
                    )}
                  </Heading>
                  {shown.locked ? null : (
                    <CloseButton
                      type="button"
                      aria-label="Close"
                      onClick={shown.onClose}
                    >
                      ✕
                    </CloseButton>
                  )}
                </HeaderRow>
              </Header>
              <Body>{children}</Body>
            </>
          )}
        </Face>
        {shown.loader === undefined ? null : (
          <DialogLoader label={shown.loader} />
        )}
      </Card>
    </Scrim>,
    document.body
  );
}
