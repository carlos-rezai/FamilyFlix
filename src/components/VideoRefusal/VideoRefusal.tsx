import { Notice, Reason, WayOut } from './VideoRefusal.styles';

/**
 * The **Video refusal**, from `mol.VideoRefusal.dc.html`: why a picked video
 * was not taken, then what a new one needs, an `alert` under its field.
 */
export function VideoRefusal() {
  return (
    <Notice role="alert">
      <Reason>That video isn’t in a linked folder.</Reason>
      <WayOut>
        FamilyFlix plays videos from where they are, so a new video has to be
        inside a folder you have linked.
      </WayOut>
    </Notice>
  );
}
