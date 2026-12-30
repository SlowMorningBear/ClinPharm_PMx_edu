import { useId, type KeyboardEvent } from 'react';

export function tabDestination(key: string, current: number, count: number) {
  switch (key) {
    case 'ArrowLeft': return (current + count - 1) % count;
    case 'ArrowRight': return (current + 1) % count;
    case 'Home': return 0;
    case 'End': return count - 1;
    default: return null;
  }
}

/** One horizontal tab stop per group. Keep panel shells mounted to preserve aria-controls. */
export function useModeTabs<T extends string>(modes: readonly T[], selected: T, select: (mode: T) => void) {
  const group = useId();
  const tabId = (mode: T) => `${group}-tab-${mode}`;
  const panelId = (mode: T) => `${group}-panel-${mode}`;

  const tabProps = (mode: T) => ({
    id: tabId(mode),
    role: 'tab',
    tabIndex: selected === mode ? 0 : -1,
    'aria-selected': selected === mode,
    'aria-controls': panelId(mode),
    onClick: () => select(mode),
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const index = tabDestination(event.key, modes.indexOf(mode), modes.length);
      if (index === null) return;
      event.preventDefault();
      const next = modes[index];
      event.currentTarget.ownerDocument.getElementById(tabId(next))?.focus();
      if (selected !== next) select(next);
    },
  });

  const panelProps = (mode: T) => ({
    id: panelId(mode),
    role: 'tabpanel',
    'aria-labelledby': tabId(mode),
    hidden: selected !== mode,
    tabIndex: selected === mode ? 0 : -1,
  });
  return { tabProps, panelProps };
}
