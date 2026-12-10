'use client';

import React, { useEffect, useState } from 'react';

/**
 * Floating "Built with VEXEL" badge rendered on published sites on free plans.
 */
export function VexelBadge() {
  const [host, setHost] = useState<string>('');

  useEffect(() => {
    setHost(window.location.host);
  }, []);

  const href = host ? `https://vexel.build/?utm_source=${encodeURIComponent(host)}` : 'https://vexel.build/';

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Built with VEXEL"
      style={{
        position: 'fixed',
        bottom: '20px',
        right: '20px',
        zIndex: 999999,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '6px 10px',
        backgroundColor: '#09090b',
        color: '#fafafa',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        borderRadius: '8px',
        fontSize: '12px',
        fontWeight: 500,
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        textDecoration: 'none',
        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.28)',
      }}
    >
      <svg
        width="14" height="14"
        viewBox="0 0 24 24" fill="none"
        aria-hidden="true"
      >
        <path d="M3.5 4.5L12 20L20.5 4.5H16.6L12 13L7.4 4.5H3.5Z" fill="currentColor" />
        <path d="M9.8 4.5L12 8.6L14.2 4.5H9.8Z" fill="#38BDF8" />
      </svg>
      <span>Built with VEXEL</span>
    </a>
  );
}

export default VexelBadge;
