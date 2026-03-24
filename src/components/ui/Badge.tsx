import { cn } from '@/lib/utils';

interface BadgeProps { children: React.ReactNode; variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'primary'; className?: string; dot?: boolean; }

const variants = {
  default: 'bg-[var(--card-hover)] text-[var(--text-muted)] ring-[var(--border)]',
  success: 'bg-[var(--success-bg)] text-[var(--success)] ring-[var(--success)]/20',
  warning: 'bg-[var(--warning-bg)] text-[var(--warning)] ring-[var(--warning)]/20',
  danger: 'bg-[var(--danger-bg)] text-[var(--danger)] ring-[var(--danger)]/20',
  info: 'bg-[var(--info-bg)] text-[var(--info)] ring-[var(--info)]/20',
  primary: 'bg-[var(--primary-bg)] text-[var(--primary)] ring-[var(--primary-border)]',
};

const dotColors = {
  default: 'bg-[var(--text-faint)]',
  success: 'bg-[var(--success)]',
  warning: 'bg-[var(--warning)]',
  danger: 'bg-[var(--danger)]',
  info: 'bg-[var(--info)]',
  primary: 'bg-[var(--primary)]',
};

export function Badge({ children, variant = 'default', className, dot }: BadgeProps) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ring-1 ring-inset', variants[variant], className)}>
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', dotColors[variant])} />}
      {children}
    </span>
  );
}
