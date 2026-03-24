'use client';

import { useRef, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell, CheckCheck, Trash2, X, Info, CheckCircle2,
  AlertTriangle, AlertOctagon, Stethoscope,
} from 'lucide-react';
import { useNotifications, AppNotification, NotifType, playNotifSound } from '@/contexts/NotificationContext';
import { cn } from '@/lib/utils';

// ─── Config per type ──────────────────────────────────────────────────────────

const TYPE_CFG: Record<NotifType, {
  icon: React.ElementType;
  color: string;       // text color
  bg: string;          // icon bg
  border: string;      // left border
  badge: string;       // badge bg
  label: string;
}> = {
  INFO: {
    icon: Info,
    color: 'text-blue-500',
    bg: 'bg-blue-50 dark:bg-blue-950/30',
    border: 'border-l-blue-400',
    badge: 'bg-blue-500',
    label: 'Info',
  },
  SUCCES: {
    icon: CheckCircle2,
    color: 'text-emerald-500',
    bg: 'bg-emerald-50 dark:bg-emerald-950/30',
    border: 'border-l-emerald-400',
    badge: 'bg-emerald-500',
    label: 'Succès',
  },
  ALERTE: {
    icon: AlertTriangle,
    color: 'text-amber-500',
    bg: 'bg-amber-50 dark:bg-amber-950/30',
    border: 'border-l-amber-400',
    badge: 'bg-amber-500',
    label: 'Alerte',
  },
  URGENCE: {
    icon: AlertOctagon,
    color: 'text-red-500',
    bg: 'bg-red-50 dark:bg-red-950/30',
    border: 'border-l-red-400',
    badge: 'bg-red-500',
    label: 'Urgence',
  },
};

// ─── Relative time ────────────────────────────────────────────────────────────

function relTime(d: string) {
  const diff = Date.now() - new Date(d).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return "à l'instant";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}j`;
}

// ─── Toast Component ──────────────────────────────────────────────────────────

function NotifToast({ notif, onDismiss }: { notif: AppNotification & { toastId: string }; onDismiss: () => void }) {
  const cfg = TYPE_CFG[notif.type];
  const Icon = cfg.icon;
  const dur = notif.type === 'URGENCE' ? 8000 : 5000;

  useEffect(() => {
    const t = setTimeout(onDismiss, dur);
    return () => clearTimeout(t);
  }, [dur, onDismiss]);

  return (
    <motion.div
      initial={{ opacity: 0, y: -24, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -16, scale: 0.92 }}
      transition={{ type: 'spring', damping: 22, stiffness: 320 }}
      className={cn(
        'relative w-[340px] max-w-[calc(100vw-32px)] rounded-2xl border border-[var(--border)] shadow-2xl overflow-hidden',
        'bg-white/95 dark:bg-[#0e1420]/95 backdrop-blur-xl',
        'border-l-4', cfg.border,
        notif.type === 'URGENCE' && 'ring-2 ring-red-400/30',
      )}
    >
      {/* Progress bar */}
      <motion.div
        initial={{ scaleX: 1 }}
        animate={{ scaleX: 0 }}
        transition={{ duration: dur / 1000, ease: 'linear' }}
        className={cn('absolute bottom-0 left-0 h-[2px] w-full origin-left', cfg.badge)}
        style={{ opacity: 0.6 }}
      />

      <div className="flex items-start gap-3 p-4 pr-10">
        <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', cfg.bg)}>
          <Icon size={16} className={cfg.color} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span className={cn('text-[10px] font-bold uppercase tracking-wider', cfg.color)}>{cfg.label}</span>
          </div>
          <p className="text-sm font-semibold text-[var(--text)] leading-snug">{notif.titre}</p>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed line-clamp-2">{notif.message}</p>
        </div>
      </div>

      <button
        onClick={onDismiss}
        className="absolute top-3 right-3 w-5 h-5 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)] transition-colors"
      >
        <X size={11} />
      </button>
    </motion.div>
  );
}

// ─── Toast Stack ──────────────────────────────────────────────────────────────

export function NotificationToastStack() {
  const { toasts, dismissToast } = useNotifications();

  return (
    <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 items-end pointer-events-none">
      <AnimatePresence mode="sync">
        {toasts.slice(-5).map((t) => (
          <div key={t.toastId} className="pointer-events-auto">
            <NotifToast
              notif={t}
              onDismiss={() => dismissToast(t.toastId)}
            />
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}

// ─── Notification Item ────────────────────────────────────────────────────────

function NotifItem({ n, onRead, onDelete }: {
  n: AppNotification;
  onRead: () => void;
  onDelete: () => void;
}) {
  const router = useRouter();
  const cfg = TYPE_CFG[n.type];
  const Icon = cfg.icon;

  const handleClick = () => {
    if (!n.lu) onRead();
    if (n.lienUrl) router.push(n.lienUrl);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      className={cn(
        'group relative flex gap-3 px-4 py-3.5 border-l-[3px] transition-colors cursor-pointer',
        cfg.border,
        !n.lu ? 'bg-[var(--primary)]/[0.04]' : 'bg-transparent',
        'hover:bg-[var(--card-hover)]',
      )}
      onClick={handleClick}
    >
      <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5', cfg.bg)}>
        <Icon size={14} className={cfg.color} />
      </div>
      <div className="flex-1 min-w-0 pr-6">
        <div className="flex items-start justify-between gap-2">
          <p className={cn('text-sm leading-snug', !n.lu ? 'font-semibold text-[var(--text)]' : 'font-medium text-[var(--text-muted)]')}>
            {n.titre}
          </p>
          <span className="text-[10px] text-[var(--text-faint)] shrink-0 mt-0.5">{relTime(n.createdAt)}</span>
        </div>
        <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed line-clamp-2">{n.message}</p>
        {!n.lu && (
          <div className="flex items-center gap-1 mt-1">
            <span className={cn('w-1.5 h-1.5 rounded-full', cfg.badge.replace('bg-', 'bg-'))} />
            <span className={cn('text-[10px] font-semibold', cfg.color)}>{cfg.label}</span>
          </div>
        )}
      </div>

      {/* Delete */}
      <button
        onClick={(e) => { e.stopPropagation(); onDelete(); }}
        className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 w-5 h-5 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all"
      >
        <Trash2 size={10} />
      </button>
    </motion.div>
  );
}

// ─── Notification Bell ────────────────────────────────────────────────────────

export function NotificationBell() {
  const { notifications, unreadCount, markRead, markAllRead, deleteNotif } = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const hasUrgence = notifications.some((n) => !n.lu && n.type === 'URGENCE');
  const hasAlerte  = notifications.some((n) => !n.lu && n.type === 'ALERTE');
  const badgeColor = hasUrgence ? 'bg-red-500' : hasAlerte ? 'bg-amber-500' : 'bg-[var(--danger)]';

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  // Sections
  const unread = notifications.filter((n) => !n.lu);
  const read   = notifications.filter((n) => n.lu);

  return (
    <div ref={ref} className="relative">
      {/* Bell button */}
      <motion.button
        whileTap={{ scale: 0.9 }}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'relative w-9 h-9 rounded-xl border flex items-center justify-center transition-all duration-200',
          open
            ? 'bg-[var(--primary)]/10 border-[var(--primary)]/40 text-[var(--primary)]'
            : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--primary)] hover:border-[var(--primary)]/40',
        )}
        aria-label="Notifications"
      >
        {/* Bell ring animation */}
        <motion.div
          animate={unreadCount > 0 ? { rotate: [0, -15, 15, -10, 10, -5, 5, 0] } : {}}
          transition={{ duration: 0.6, repeat: Infinity, repeatDelay: 4 }}
        >
          <Bell size={15} />
        </motion.div>

        {/* Badge */}
        <AnimatePresence>
          {unreadCount > 0 && (
            <motion.span
              key="badge"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className={cn(
                'absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-[var(--surface)]',
                badgeColor,
                hasUrgence && 'animate-pulse',
              )}
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      {/* Dropdown panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: 'spring', damping: 28, stiffness: 380 }}
            className={cn(
              'absolute right-0 top-12 z-50',
              'w-[380px] max-w-[calc(100vw-24px)]',
              'rounded-2xl border border-[var(--border)] shadow-2xl overflow-hidden',
              'bg-white/95 dark:bg-[#0e1420]/95 backdrop-blur-xl',
            )}
          >
            {/* Panel header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center">
                  <Stethoscope size={14} className="text-[var(--primary)]" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[var(--text)]">Notifications</p>
                  <p className="text-[10px] text-[var(--text-muted)]">
                    {unreadCount > 0 ? `${unreadCount} non lue${unreadCount > 1 ? 's' : ''}` : 'Tout est lu'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-[var(--primary)] hover:bg-[var(--primary)]/8 transition-colors"
                    title="Tout marquer comme lu"
                  >
                    <CheckCheck size={12} />
                    Tout lire
                  </button>
                )}
                <button
                  onClick={() => setOpen(false)}
                  className="w-7 h-7 flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--card-hover)] transition-colors"
                >
                  <X size={13} />
                </button>
              </div>
            </div>

            {/* Notification list */}
            <div className="max-h-[440px] overflow-y-auto overscroll-contain">
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-[var(--text-muted)]">
                  <div className="w-14 h-14 rounded-2xl bg-[var(--card-hover)] flex items-center justify-center mb-3">
                    <Bell size={22} className="opacity-30" />
                  </div>
                  <p className="text-sm font-medium">Aucune notification</p>
                  <p className="text-xs mt-1 opacity-60">Vous êtes à jour !</p>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {/* Unread */}
                  {unread.length > 0 && (
                    <>
                      <div className="px-4 py-2 sticky top-0 bg-white/80 dark:bg-[#0e1420]/80 backdrop-blur-sm z-10">
                        <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">
                          Non lues · {unread.length}
                        </p>
                      </div>
                      {unread.map((n) => (
                        <NotifItem
                          key={n.id}
                          n={n}
                          onRead={() => markRead(n.id)}
                          onDelete={() => deleteNotif(n.id)}
                        />
                      ))}
                    </>
                  )}
                  {/* Read */}
                  {read.length > 0 && (
                    <>
                      <div className={cn('px-4 py-2 sticky top-0 bg-white/80 dark:bg-[#0e1420]/80 backdrop-blur-sm z-10', unread.length > 0 && 'border-t border-[var(--border)]')}>
                        <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">
                          Lues · {read.length}
                        </p>
                      </div>
                      {read.slice(0, 15).map((n) => (
                        <NotifItem
                          key={n.id}
                          n={n}
                          onRead={() => markRead(n.id)}
                          onDelete={() => deleteNotif(n.id)}
                        />
                      ))}
                    </>
                  )}
                </AnimatePresence>
              )}
            </div>

            {/* Footer */}
            {notifications.length > 0 && (
              <div className="px-4 py-3 border-t border-[var(--border)] bg-[var(--card-hover)]/50">
                <p className="text-[10px] text-center text-[var(--text-faint)]">
                  {notifications.length} notification{notifications.length > 1 ? 's' : ''} au total · Mise à jour toutes les 20s
                </p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
