import { Notice, Reason, SettingsLink, WayOut } from './VideoRefusal.styles';

export interface VideoRefusalProps {
  /** _Link a folder in Settings_ was pressed. */
  onOpenSettings: () => void;
}

/**
 * The **Video refusal**, from `mol.VideoRefusal.dc.html`: why a picked video
 * was not taken, then what a new one needs and the way to it, an
 * `alert` under its field.
 */
export function VideoRefusal({ onOpenSettings }: VideoRefusalProps) {
  return (
    <Notice role="alert">
      <Reason>That video isn’t in a linked folder.</Reason>
      <WayOut>
        FamilyFlix plays videos from where they are, so a new video has to be
        inside a folder you have linked.{' '}
        <SettingsLink type="button" onClick={onOpenSettings}>
          Link a folder in Settings
        </SettingsLink>
      </WayOut>
    </Notice>
  );
}
