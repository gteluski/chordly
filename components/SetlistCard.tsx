'use client';

import Link from 'next/link';

interface SetlistCardProps {
  setlist: {
    id: string;
    name: string;
    date?: unknown; // Firestore Timestamp, string or Date
  };
  songCount: number;
}

export default function SetlistCard({ setlist, songCount }: SetlistCardProps) {
  const formatDate = (dateValue: unknown) => {
    if (!dateValue) return 'Data não definida';
    let d: Date;
    
    // Handle Firestore Timestamp
    if (typeof (dateValue as Record<string, unknown>).toDate === 'function') {
      d = (dateValue as { toDate: () => Date }).toDate();
    } else if (dateValue instanceof Date) {
      d = dateValue;
    } else if (dateValue && typeof dateValue === 'object' && 'seconds' in dateValue) {
      // Sometimes it's a plain object representation of Timestamp (e.g. from JSON serialization)
      d = new Date((dateValue as { seconds: number }).seconds * 1000);
    } else {
      d = new Date(String(dateValue));
    }

    if (isNaN(d.getTime())) return 'Data inválida';

    const formatted = d.toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    // Capitalize first letter (e.g. "domingo" -> "Domingo")
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  };

  return (
    <Link href={`/setlist/${setlist.id}`} className="block card p-5 hover:scale-[1.01] hover:border-[var(--accent)] active:scale-[0.99] transition-all">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4 min-w-0">
          {/* Folder representation */}
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, rgba(108, 99, 255, 0.15) 0%, rgba(139, 131, 255, 0.05) 100%)' }}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
            </svg>
          </div>
          <div className="min-w-0">
            <h3 className="font-display font-bold text-lg truncate" style={{ color: 'var(--foreground)' }}>
              {setlist.name}
            </h3>
            <p className="text-sm truncate mt-1" style={{ color: 'var(--muted)' }}>
              {formatDate(setlist.date)}
            </p>
          </div>
        </div>
        
        {/* Songs Count Badge */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs font-semibold px-3 py-1.5 rounded-full font-display" style={{ background: 'var(--input-bg)', color: 'var(--accent)' }}>
            {songCount} {songCount === 1 ? 'música' : 'músicas'}
          </span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </div>
      </div>
    </Link>
  );
}
