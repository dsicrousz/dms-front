'use client';
import { forwardRef } from 'react';
import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline' | 'glass' | 'success';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  loading?: boolean;
}

const variants = {
  primary: 'relative overflow-hidden bg-gradient-to-r from-blue-600 via-blue-500 to-blue-600 text-white shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 hover:brightness-110 dark:shadow-blue-900/40',
  secondary: 'bg-[var(--primary-bg)] text-[var(--primary)] border border-[var(--primary-border)] hover:bg-blue-100 dark:hover:bg-blue-900/30',
  ghost: 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)]',
  danger: 'bg-gradient-to-r from-red-500 to-rose-600 text-white shadow-lg shadow-rose-500/25 hover:shadow-rose-500/40 hover:brightness-110',
  success: 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 hover:brightness-110',
  outline: 'border border-[var(--border)] text-[var(--text)] hover:border-[var(--primary)]/50 hover:text-[var(--primary)] bg-transparent hover:bg-[var(--primary-bg)]',
  glass: 'bg-white/10 dark:bg-white/5 backdrop-blur-md border border-white/20 text-white hover:bg-white/20',
};
const sizes = {
  xs: 'px-2.5 py-1 text-xs rounded-lg gap-1',
  sm: 'px-3.5 py-1.5 text-sm rounded-xl gap-1.5',
  md: 'px-5 py-2.5 text-sm rounded-xl gap-2',
  lg: 'px-7 py-3 text-base rounded-2xl gap-2',
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading, disabled, children, className, ...props }, ref) => (
    <motion.button
      ref={ref}
      whileTap={{ scale: 0.97 }}
      whileHover={{ y: -1 }}
      transition={{ duration: 0.15 }}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/30 disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
        variants[variant], sizes[size], className
      )}
      {...props as React.ComponentPropsWithoutRef<typeof motion.button>}
    >
      {variant === 'primary' && !loading && (
        <span className="absolute inset-0 animate-shimmer opacity-0 hover:opacity-100 pointer-events-none" />
      )}
      {loading ? <Loader2 size={14} className="animate-spin shrink-0" /> : null}
      {children}
    </motion.button>
  )
);
Button.displayName = 'Button';
export { Button };
