/**
 * Layout tokens: the measures a page or a dialog is drawn to, as opposed to the
 * `breakpoints` it responds at. Spelled once, so a wrong value is one edit.
 */
export const layout = {
  /**
   * The **Content measure**: the cap the **Content frame** holds every screen
   * but the player to while **Ultrawide margins** is on.
   */
  contentMeasure: '1920px',
  /** The **Page measure**: the width of the one **Page column**. */
  pageMeasure: '960px',
  /** The width of a dialog that holds a list or a form. */
  modalMeasure: '640px',
  /** The **Back button**'s square, which a screen under it leaves room for. */
  backSize: '44px',
  /** How far down a column under a **Detail backdrop** opens, below Back. */
  heroTop: '130px',
  /** Under the one-line intro below a page's title. */
  ledeGap: '28px',
  /** Between two sections of a page. */
  sectionGap: '32px',
  /** Inside a standard card. */
  cardPad: '20px',
  /** Inside a progress or summary panel. */
  cardPadLarge: '26px',
  /** Inside a result card. */
  cardPadResult: '30px 28px',
} as const;
