import { IconBase, type IconProps } from './IconBase';

/** Three lines and a small play triangle, from `prim.Icon.dc.html`. */
export const PlaylistIcon = (props: IconProps) => (
  <IconBase {...props}>
    <path
      d="M4 6.5h11M4 11.5h11M4 16.5h6"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M16 14l5 3.5-5 3.5z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </IconBase>
);
