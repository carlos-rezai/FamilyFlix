import { IconBase, type IconProps } from './IconBase';

/** A ✕: the Continue card's _Remove_, from `mol.ContinueCard.dc.html`. */
export const CloseIcon = (props: IconProps) => (
  <IconBase {...props}>
    <path
      d="M6 6l12 12M18 6L6 18"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  </IconBase>
);
