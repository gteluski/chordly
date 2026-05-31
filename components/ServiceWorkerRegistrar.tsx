'use client';

import { useEffect } from 'react';

export default function ServiceWorkerRegistrar() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          console.log('Chordly SW registered:', reg.scope);
        })
        .catch((err) => {
          console.log('Chordly SW registration failed:', err);
        });
    }
  }, []);

  return null;
}
