'use client';

import { useEffect, type RefObject } from 'react';

const MUTATING_ACTION = /\b(add|create|new|edit|update|save|delete|remove|approve|reject|submit|process|refund|record|transfer|adjust|activate|deactivate|reconcile|release|assign|revoke|suspend|restore|complete)\b/i;
const MUTATING_PATH = /\/(new|edit)(?:\/|$)/i;

function hideMutatingControls(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('button, a, [role="menuitem"]').forEach((element) => {
    const label = [element.textContent, element.getAttribute('aria-label'), element.getAttribute('title')]
      .filter(Boolean)
      .join(' ');
    const href = element instanceof HTMLAnchorElement ? element.getAttribute('href') ?? '' : '';
    if (MUTATING_ACTION.test(label) || MUTATING_PATH.test(href)) {
      element.hidden = true;
      element.setAttribute('data-read-only-hidden', 'true');
    }
  });
}

/** API permissions remain authoritative; this keeps the ERP UI read-only too. */
export function ReadOnlyAdminActionGuard({ rootRef, enabled }: {
  rootRef: RefObject<HTMLElement | null>;
  enabled: boolean;
}) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !enabled) return;
    hideMutatingControls(root);
    const observer = new MutationObserver(() => hideMutatingControls(root));
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [enabled, rootRef]);

  return null;
}
