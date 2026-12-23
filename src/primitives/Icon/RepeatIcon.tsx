import { IconBase, type IconProps } from './IconBase';

/** Two arrows in a loop, from `prim.Icon.dc.html`. */
export const RepeatIcon = (props: IconProps) => (
  <IconBase {...props}>
    <path
      d="M4 11V9a4 4 0 014-4h12M17 2l3 3-3 3M20 13v2a4 4 0 01-4 4H4M7 22l-3-3 3-3"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </IconBase>
);
