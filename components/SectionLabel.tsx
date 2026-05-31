'use client';

import { getSectionColor } from '@/lib/parseTxt';

interface SectionLabelProps {
  label: string;
  size?: 'sm' | 'md' | 'lg';
}

export default function SectionLabel({ label, size = 'md' }: SectionLabelProps) {
  const color = getSectionColor(label);

  const sizeClasses = {
    sm: 'px-2 py-0.5 text-[10px]',
    md: 'px-3 py-1 text-sm',
    lg: 'px-4 py-1.5 text-base',
  };

  return (
    <span
      className={`font-bold text-white uppercase rounded inline-flex items-center justify-center ${sizeClasses[size]}`}
      style={{ backgroundColor: color }}
    >
      {label}
    </span>
  );
}
