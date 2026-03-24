import { cn } from '@/lib/utils';

interface CardProps { children: React.ReactNode; className?: string; hover?: boolean; glass?: boolean; }
interface CardSectionProps { children: React.ReactNode; className?: string; }

export function Card({ children, className, hover, glass }: CardProps) {
  return (
    <div className={cn(
      'bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden',
      'shadow-sm transition-all duration-300',
      glass && 'glass-card',
      hover && 'card-hover hover:border-[var(--primary-border)] cursor-pointer',
      className
    )}>
      {children}
    </div>
  );
}
export function CardHeader({ children, className }: CardSectionProps) {
  return <div className={cn('px-6 py-4 border-b border-[var(--border)] bg-[var(--card)]', className)}>{children}</div>;
}
export function CardBody({ children, className }: CardSectionProps) {
  return <div className={cn('px-6 py-5', className)}>{children}</div>;
}
export function CardTitle({ children, className }: CardSectionProps) {
  return <h3 className={cn('text-base font-bold text-[var(--text)]', className)}>{children}</h3>;
}
