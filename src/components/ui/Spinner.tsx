import { cn } from '@/lib/utils';

export function Spinner({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <div className={cn('relative', className)} style={{ width: size, height: size }}>
      <div className="absolute inset-0 rounded-full border-2 border-[var(--border)]" />
      <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-[var(--primary)] animate-spin" />
    </div>
  );
}

export function PageSpinner() {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
      <div className="relative w-12 h-12">
        <div className="absolute inset-0 rounded-full border-2 border-[var(--border)]" />
        <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-[var(--primary)] border-r-[var(--primary-light)] animate-spin" />
        <div className="absolute inset-2 rounded-full gradient-primary opacity-15 animate-pulse" />
      </div>
      <p className="text-sm text-[var(--text-muted)] animate-pulse">Chargement…</p>
    </div>
  );
}
