'use client';

import { useState } from 'react';
import { Share2 } from 'lucide-react';
import styles from './pro.module.css';

export function ShareGuardianInfoButton() {
  const [status, setStatus] = useState('');
  const [manualUrl, setManualUrl] = useState('');

  const handleShare = async () => {
    const url = new URL('/prywatnosc#wiek', window.location.origin).href;
    setStatus('');
    setManualUrl('');

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'JASNE E8 — zasady dla uczniów i opiekunów', url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setStatus('Link dla opiekuna został skopiowany.');
    } catch {
      setManualUrl(url);
      setStatus('Skopiuj link dla opiekuna z pola poniżej.');
    }
  };

  return (
    <div>
      <button type="button" className={styles.secondaryAction} onClick={handleShare}>
        <Share2 size={17} aria-hidden="true" />
        Udostępnij informacje opiekunowi
      </button>
      <p role="status" className={status ? 'mt-2 text-sm text-[var(--text-secondary)]' : 'sr-only'}>
        {status}
      </p>
      {manualUrl && (
        <input
          aria-label="Link dla opiekuna"
          className="mt-2 min-h-11 w-full rounded-lg border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-text)]"
          readOnly
          value={manualUrl}
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </div>
  );
}
