import Navigation from '@/components/Navigation';
import { Component as EtheralShadow } from '@/components/ui/etheral-shadow';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh] relative overflow-hidden bg-[#0B0F1A]">
      {/* Dynamic Background Animation */}
      <EtheralShadow
        color="rgba(108, 99, 255, 0.08)"
        animation={{ scale: 50, speed: 10 }}
        noise={{ opacity: 0.03, scale: 1.0 }}
        sizing="fill"
        showTitle={false}
        className="absolute inset-0 z-0 pointer-events-none"
      />

      <div className="relative z-10 min-h-[100dvh]">
        <Navigation />
        {/* Main content area */}
        <main className="lg:ml-64 pb-24 lg:pb-8">
          <div className="max-w-4xl mx-auto px-4 py-6 lg:py-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
