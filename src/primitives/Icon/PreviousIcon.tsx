import { IconBase, type IconProps } from './IconBase';

/** Solid triangle pointing back against a bar: go to the one before. */
export const PreviousIcon = (props: IconProps) => (
  <IconBase fill="currentColor" {...props}>
    <path d="M18 5L8 12l10 7zM5 5h2v14H5z" />
  </IconBase>
);
