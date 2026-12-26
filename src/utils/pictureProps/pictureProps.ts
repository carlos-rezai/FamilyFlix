/** What makes an element only a picture of what it was. */
interface PictureProps {
  inert?: true;
  'aria-hidden'?: 'true';
}

/**
 * What an element on its **Exit** wears: inert, so a press lands on the page
 * under it, and hidden from assistive technology. Nothing until it is leaving.
 */
export function pictureProps(leaving: boolean): PictureProps {
  return leaving ? { inert: true, 'aria-hidden': 'true' } : {};
}
