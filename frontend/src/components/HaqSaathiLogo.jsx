import React from 'react';

/**
 * Crisp, static SVG brand emblem for Haq Saathi.
 * Combines a civic teal badge, warm saffron rising sun, open book/hands, and verification checkmark.
 */
export default function HaqSaathiLogo({ size = 44, className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#0B4F43" />
      <rect x="5" y="5" width="54" height="54" rx="13" fill="none" stroke="#F59E0B" strokeWidth="2.2" />

      {/* Rising Sun */}
      <path d="M20 27 A12 12 0 0 1 44 27 Z" fill="#F59E0B" />
      <line x1="32" y1="9" x2="32" y2="13" stroke="#FCD34D" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="20" y1="13" x2="22.5" y2="16.5" stroke="#FCD34D" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="44" y1="13" x2="41.5" y2="16.5" stroke="#FCD34D" strokeWidth="2.5" strokeLinecap="round" />

      {/* Open Book / Citizen Protection */}
      <path
        d="M13 31 C19 29, 27 30, 32 34 C37 30, 45 29, 51 31 L51 47 C45 45, 37 46, 32 50 C27 46, 19 45, 13 47 Z"
        fill="#FFFFFF"
      />
      <line x1="32" y1="34" x2="32" y2="50" stroke="#0B4F43" strokeWidth="2" strokeLinecap="round" />

      {/* Verification Checkmark + Accent Dot */}
      <path
        d="M22 39 L29 45 L43 32"
        fill="none"
        stroke="#0B4F43"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="43" cy="32" r="3" fill="#D97706" />
    </svg>
  );
}
