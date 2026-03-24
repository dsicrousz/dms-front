'use client';
import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, className, id, ...props }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            'w-full px-4 py-2.5 text-sm rounded-xl',
            'bg-[var(--surface)] dark:bg-[var(--card)]',
            'border border-[var(--border)]',
            'text-[var(--text)] placeholder:text-[var(--text-faint)]',
            'transition-all duration-200',
            'focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/50',
            'hover:border-[var(--border-hover)]',
            error && 'border-[var(--danger)] focus:ring-[var(--danger)]/20 focus:border-[var(--danger)]',
            className
          )}
          {...props}
        />
        {error && <p className="text-xs text-[var(--danger)] flex items-center gap-1"><span>⚠</span>{error}</p>}
        {hint && !error && <p className="text-xs text-[var(--text-faint)]">{hint}</p>}
      </div>
    );
  }
);
Input.displayName = 'Input';
export { Input };
