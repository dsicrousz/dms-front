'use client';

import { useState, useRef, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquarePlus, Bug, Lightbulb, Sparkles,
  HelpCircle, X, CheckCircle2, ChevronRight,
} from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

type FeedbackType = 'BUG' | 'AMELIORATION' | 'SUGGESTION' | 'AUTRE';

const TYPES: { value: FeedbackType; label: string; icon: React.ElementType; color: string; bg: string }[] = [
  { value: 'BUG',          label: 'Bug / Erreur',  icon: Bug,        color: 'text-red-500',    bg: 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900' },
  { value: 'AMELIORATION', label: 'Amélioration',  icon: Lightbulb,  color: 'text-amber-500',  bg: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900' },
  { value: 'SUGGESTION',   label: 'Suggestion',    icon: Sparkles,   color: 'text-violet-500', bg: 'bg-violet-50 dark:bg-violet-950/30 border-violet-200 dark:border-violet-900' },
  { value: 'AUTRE',        label: 'Autre',         icon: HelpCircle, color: 'text-slate-500',  bg: 'bg-slate-50 dark:bg-slate-900/30 border-slate-200 dark:border-slate-800' },
];

export function FeedbackButton() {
  const pathname = usePathname();
  const [open, setOpen]       = useState(false);
  const [hovered, setHovered] = useState(false);
  const [type, setType]       = useState<FeedbackType>('AMELIORATION');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError]     = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) setTimeout(() => textareaRef.current?.focus(), 300);
  }, [open]);

  // Hide on feedback page (after all hooks)
  if (pathname === '/feedback') return null;

  const reset = () => {
    setMessage(''); setType('AMELIORATION'); setError(''); setSuccess(false);
  };

  const handleClose = () => {
    setOpen(false);
    setTimeout(reset, 300);
  };

  const submit = async () => {
    if (!message.trim()) { setError('Veuillez écrire un message.'); return; }
    setLoading(true); setError('');
    try {
      await api.post('/feedback', { type, message: message.trim(), page: pathname });
      setSuccess(true);
      setTimeout(handleClose, 2000);
    } catch {
      setError('Une erreur est survenue. Réessayez.');
    } finally {
      setLoading(false);
    }
  };

  const selectedType = TYPES.find(t => t.value === type)!;
  const Icon = selectedType.icon;

  return (
    <>
      {/* ── Floating trigger ── */}
      <motion.button
        onClick={() => setOpen(true)}
        onHoverStart={() => setHovered(true)}
        onHoverEnd={() => setHovered(false)}
        whileTap={{ scale: 0.9 }}
        animate={{ opacity: hovered || open ? 1 : 0.45 }}
        transition={{ duration: 0.2 }}
        className={cn(
          'fixed z-40 flex items-center gap-0 overflow-hidden',
          // Position: right side, vertically centered (avoid top nav and bottom inputs)
          'right-3 top-1/2 -translate-y-1/2',
          'h-10 rounded-2xl',
          'border border-white/10 dark:border-white/5',
          'text-white text-xs font-semibold',
        )}
        style={{
          background: 'linear-gradient(135deg, rgba(79,70,229,0.75) 0%, rgba(99,102,241,0.65) 100%)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          boxShadow: '0 4px 24px rgba(79,70,229,0.25), inset 0 1px 0 rgba(255,255,255,0.15)',
        }}
      >
        {/* Icon always visible */}
        <span className="flex items-center justify-center w-10 h-10 shrink-0">
          <MessageSquarePlus size={16} />
        </span>

        {/* Label slides in on hover */}
        <AnimatePresence>
          {hovered && !open && (
            <motion.span
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 'auto', opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="pr-3 whitespace-nowrap overflow-hidden"
            >
              Feedback
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      {/* ── Backdrop ── */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px]"
          />
        )}
      </AnimatePresence>

      {/* ── Modal ── */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="modal"
            initial={{ opacity: 0, x: 24, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="fixed right-14 top-1/2 -translate-y-1/2 z-50 w-[340px] max-w-[calc(100vw-4rem)] rounded-3xl overflow-hidden"
            style={{
              background: 'var(--card)',
              border: '1px solid var(--border)',
              boxShadow: '0 20px 60px rgba(0,0,0,0.18), 0 4px 20px rgba(0,0,0,0.1)',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center">
                  <MessageSquarePlus size={15} className="text-[var(--primary)]" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[var(--text)]">Donner un avis</p>
                  <p className="text-xs text-[var(--text-muted)]">Bug, idée, suggestion…</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <a href="/feedback" className="flex items-center gap-1 text-[10px] text-[var(--primary)] hover:underline px-2 py-1 rounded-lg hover:bg-[var(--primary)]/5 transition-colors">
                  Voir tout <ChevronRight size={10} />
                </a>
                <button
                  onClick={handleClose}
                  className="w-7 h-7 flex items-center justify-center rounded-xl hover:bg-[var(--card-hover)] transition-colors text-[var(--text-muted)]"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {success ? (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col items-center gap-3 py-10 px-5"
                >
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/40 flex items-center justify-center">
                    <CheckCircle2 size={24} className="text-emerald-500" />
                  </div>
                  <p className="text-sm font-semibold text-[var(--text)]">Merci pour votre retour !</p>
                  <p className="text-xs text-[var(--text-muted)] text-center">Visible par tous dans la page Feedback.</p>
                </motion.div>
              ) : (
                <motion.div key="form" className="p-5 space-y-4">
                  {/* Type */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {TYPES.map(t => {
                      const TIcon = t.icon;
                      return (
                        <button
                          key={t.value}
                          onClick={() => setType(t.value)}
                          className={cn(
                            'flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-all',
                            type === t.value
                              ? `${t.bg} ${t.color}`
                              : 'border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--card-hover)]'
                          )}
                        >
                          <TIcon size={13} />
                          {t.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Message */}
                  <div>
                    <textarea
                      ref={textareaRef}
                      value={message}
                      onChange={e => { setMessage(e.target.value); setError(''); }}
                      onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(); }}
                      placeholder={
                        type === 'BUG'          ? 'Décrivez le problème…'
                        : type === 'AMELIORATION' ? 'Qu\'est-ce qui pourrait être mieux ?'
                        : type === 'SUGGESTION'   ? 'Quelle fonctionnalité souhaiteriez-vous ?'
                        : 'Votre message…'
                      }
                      rows={3}
                      className="w-full text-sm px-3.5 py-2.5 rounded-xl bg-[var(--card-hover)] border border-[var(--border)] text-[var(--text)] placeholder:text-[var(--text-muted)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] transition-colors"
                    />
                    {error && <p className="text-[11px] text-red-500 mt-1">{error}</p>}
                  </div>

                  {/* Submit */}
                  <button
                    onClick={submit}
                    disabled={loading || !message.trim()}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-white bg-[var(--primary)] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <><Icon size={14} /> Envoyer</>
                    )}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
