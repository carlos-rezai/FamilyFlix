import { IconBase, type IconProps } from './IconBase';

/** Solid triangle pointing on against a bar: go to the one after. */
export const NextIcon = (props: IconProps) => (
  <IconBase fill="currentColor" {...props}>
    <path d="M6 5l10 7-10 7zM17 5h2v14h-2z" />
  </IconBase>
);
