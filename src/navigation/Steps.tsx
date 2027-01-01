'use client';
// Blueprint ch. 42 — Shell family: Steps (SoT §47.4). Ported from the v1 source
//   P/src/packages/foundation/ui/src/navigation/Steps.tsx unchanged in behaviour. The wizard
//   `nav` landmark's label ("Steps") is routed through the canonical message catalogue (ch. 57)
//   instead of the v1 raw literal, so a German product announces "Schritte".
import type { HTMLAttributes, ReactNode } from 'react';

import { useUi } from '@ottili/foundation-ui';

export interface Step {
  id: string;
  label: string;
  description?: ReactNode;
}

export interface StepsProps extends HTMLAttributes<HTMLElement> {
  items: readonly Step[];
  /** 1-based current step. */
  current: number;
  className?: string;
}

/** Progress indicator through a wizard or multi-step form. */
export function Steps({ items, current, className, ...rest }: StepsProps): React.ReactElement {
  const { translate } = useUi();
  return (
    <nav
      className={['shell-steps', className ?? ''].filter(Boolean).join(' ')}
      aria-label={translate('foundation.navigation.steps')}
      {...rest}
    >
      <ol className="shell-steps__list" role="list">
        {items.map((step, index) => {
          const stepNumber = index + 1;
          const isCurrent = stepNumber === current;
          const isCompleted = stepNumber < current;
          return (
            <li
              key={step.id}
              className="shell-steps__item"
              data-current={isCurrent || undefined}
              data-completed={isCompleted || undefined}
              aria-current={isCurrent ? 'step' : undefined}
            >
              <span className="shell-steps__indicator" aria-hidden="true">
                {isCompleted ? '✓' : stepNumber}
              </span>
              <span className="shell-steps__label">{step.label}</span>
              {index < items.length - 1 ? (
                <span className="shell-steps__separator" aria-hidden="true" />
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
