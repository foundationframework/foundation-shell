'use client';
// Blueprint ch. 42 — Shell family: NavigationGroup (SoT §47.4). Ported from the v1 source
//   P/src/packages/foundation/ui/src/navigation/NavigationGroup.tsx unchanged in behaviour; the
//   v1 `ott-navigation-group` BEM classes are kept under the `shell-` prefix for this package.
import type { HTMLAttributes, ReactNode } from 'react';

export interface NavigationGroupProps extends HTMLAttributes<HTMLDivElement> {
  title: string;
  children: ReactNode;
  /** Optional count badge. */
  badge?: ReactNode;
}

/** A labelled section of navigation links, used inside a sidebar to group related routes. */
export function NavigationGroup({
  title,
  children,
  badge,
  className,
  ...rest
}: NavigationGroupProps): React.ReactElement {
  return (
    <div
      className={['shell-navigation-group', className ?? ''].filter(Boolean).join(' ')}
      role="group"
      aria-label={title}
      {...rest}
    >
      <div className="shell-navigation-group__title">
        {title}
        {badge ? <span aria-hidden="true"> {badge}</span> : null}
      </div>
      {children}
    </div>
  );
}
