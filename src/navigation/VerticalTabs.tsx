'use client';
// Blueprint ch. 42 — Shell family: VerticalTabs (SoT §47.4). Ported from the v1 source
//   P/src/packages/foundation/ui/src/navigation/VerticalTabs.tsx unchanged in behaviour — a
//   vertical tablist with manual activation and the same keyboard contract as the horizontal
//   Tabs (SoT §14.15).
import { useCallback, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface VerticalTab {
  id: string;
  label: ReactNode;
  disabled?: boolean;
}

export interface VerticalTabsProps {
  items: readonly VerticalTab[];
  value: string;
  onValueChange: (id: string) => void;
  label: string;
  children?: ReactNode;
  className?: string;
}

/** A vertical tablist with manual activation. */
export function VerticalTabs({
  items,
  value,
  onValueChange,
  label,
  children,
  className,
}: VerticalTabsProps): React.ReactElement {
  const id = useId();
  const listRef = useRef<HTMLDivElement | null>(null);

  const onKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
    const tabs = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]:not([aria-disabled="true"])') ?? [],
    );
    if (tabs.length === 0) return;
    const index = tabs.indexOf(document.activeElement as HTMLElement);
    let next: number | null = null;
    if (event.key === 'ArrowDown') next = (index + 1) % tabs.length;
    else if (event.key === 'ArrowUp') next = index <= 0 ? tabs.length - 1 : index - 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    if (next === null) return;
    event.preventDefault();
    tabs[next]?.focus();
  }, []);

  return (
    <div className={['shell-vertical-tabs', className ?? ''].filter(Boolean).join(' ')}>
      <div
        ref={listRef}
        className="shell-vertical-tabs__list"
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
      >
        {items.map((item) => {
          const selected = item.id === value;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`${id}-tab-${item.id}`}
              className="shell-vertical-tabs__tab"
              aria-selected={selected}
              aria-controls={`${id}-panel-${item.id}`}
              aria-disabled={item.disabled || undefined}
              tabIndex={selected ? 0 : -1}
              onClick={() => !item.disabled && onValueChange(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {children ? (
        <div
          className="shell-vertical-tabs__panel"
          role="tabpanel"
          id={`${id}-panel-${value}`}
          aria-labelledby={`${id}-tab-${value}`}
          tabIndex={0}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
