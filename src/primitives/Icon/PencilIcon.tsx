import { IconBase, type IconProps } from './IconBase';

/** A pencil: the **Row edit button**'s glyph, from `prim.Icon.dc.html`. */
export const PencilIcon = (props: IconProps) => (
  <IconBase {...props}>
    <path
      d="M4 20h4L19 9a2.1 2.1 0 00-3-3L5 17v3z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M14.5 7.5l3 3"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </IconBase>
);
