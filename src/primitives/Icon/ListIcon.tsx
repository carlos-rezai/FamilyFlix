import { IconBase, type IconProps } from './IconBase';

/**
 * Three lines, each led by a dot: the **Player list** button's, from
 * `feat.PlayerControls.dc.html`.
 */
export const ListIcon = (props: IconProps) => (
  <IconBase {...props}>
    <path
      d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </IconBase>
);
