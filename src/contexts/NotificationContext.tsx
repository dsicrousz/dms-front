'use client';

import {
  createContext, useContext, useState, useEffect, useCallback, useRef,
  ReactNode,
} from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

// ─── Types ────────────────────────────────────────────────────────────────────

export type NotifType = 'INFO' | 'SUCCES' | 'ALERTE' | 'URGENCE';

export interface AppNotification {
  id: number;
  type: NotifType;
  titre: string;
  message: string;
  lienUrl?: string | null;
  lu: boolean;
  createdAt: string;
}

interface ToastNotification extends AppNotification {
  toastId: string;
}

interface NotificationContextValue {
  notifications: AppNotification[];
  toasts: ToastNotification[];
  unreadCount: number;
  loading: boolean;
  markRead: (id: number) => void;
  markAllRead: () => void;
  deleteNotif: (id: number) => void;
  dismissToast: (toastId: string) => void;
}

// ─── Sound Engine ─────────────────────────────────────────────────────────────

export function playNotifSound(type: NotifType) {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    type BeepNote = { freq: number; dur: number; delay: number; wave?: OscillatorType };

    const patterns: Record<NotifType, BeepNote[]> = {
      INFO: [
        { freq: 523, dur: 0.18, delay: 0, wave: 'sine' },
      ],
      SUCCES: [
        { freq: 523, dur: 0.12, delay: 0,    wave: 'sine' },
        { freq: 659, dur: 0.22, delay: 0.14, wave: 'sine' },
        { freq: 784, dur: 0.28, delay: 0.32, wave: 'sine' },
      ],
      ALERTE: [
        { freq: 880, dur: 0.13, delay: 0,    wave: 'triangle' },
        { freq: 660, dur: 0.13, delay: 0.18, wave: 'triangle' },
        { freq: 880, dur: 0.13, delay: 0.36, wave: 'triangle' },
      ],
      URGENCE: [
        { freq: 1047, dur: 0.08, delay: 0,    wave: 'square' },
        { freq: 1047, dur: 0.08, delay: 0.12, wave: 'square' },
        { freq: 1319, dur: 0.08, delay: 0.24, wave: 'square' },
        { freq: 1047, dur: 0.08, delay: 0.36, wave: 'square' },
        { freq: 1319, dur: 0.14, delay: 0.48, wave: 'square' },
      ],
    };

    for (const { freq, dur, delay, wave } of patterns[type]) {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.type = wave ?? 'sine';
      osc.frequency.value = freq;

      const t0 = ctx.currentTime + delay;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(type === 'URGENCE' ? 0.4 : 0.25, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    }
  } catch {
    // AudioContext blocked in some contexts — ignore silently
  }
}

// ─── Context ──────────────────────────────────────────────────────────────────

const NotificationContext = createContext<NotificationContextValue>({
  notifications: [],
  toasts: [],
  unreadCount: 0,
  loading: false,
  markRead: () => {},
  markAllRead: () => {},
  deleteNotif: () => {},
  dismissToast: () => {},
});

export function useNotifications() {
  return useContext(NotificationContext);
}

// ─── Provider ─────────────────────────────────────────────────────────────────

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const seenIds = useRef<Set<number>>(new Set());
  const initialized = useRef(false);

  // ── Fetch notifications (poll every 20s) ────────────────────────────────────
  const { data: notifications = [], isLoading: loading } = useQuery<AppNotification[]>({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await api.get('/notifications');
      return (res.data?.data ?? res.data) as AppNotification[];
    },
    enabled: !!user,
    refetchInterval: 20_000,
    staleTime: 15_000,
  });

  // ── Detect new notifications & show toasts ──────────────────────────────────
  useEffect(() => {
    if (!notifications.length) return;

    if (!initialized.current) {
      // First load — just mark all as seen, no toasts
      notifications.forEach((n) => seenIds.current.add(n.id));
      initialized.current = true;
      return;
    }

    const newOnes = notifications.filter((n) => !seenIds.current.has(n.id));
    for (const n of newOnes) {
      seenIds.current.add(n.id);
      const toastId = `toast-${n.id}-${Date.now()}`;
      setToasts((prev) => [...prev, { ...n, toastId }]);
      playNotifSound(n.type);
    }
  }, [notifications]);

  const unreadCount = notifications.filter((n) => !n.lu).length;

  // ── Mutations ───────────────────────────────────────────────────────────────
  const markReadMutation = useMutation({
    mutationFn: (id: number) => api.patch(`/notifications/${id}/lu`),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ['notifications'] });
      qc.setQueryData<AppNotification[]>(['notifications'], (old) =>
        old?.map((n) => n.id === id ? { ...n, lu: true } : n) ?? [],
      );
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => api.patch('/notifications/all/lu'),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ['notifications'] });
      qc.setQueryData<AppNotification[]>(['notifications'], (old) =>
        old?.map((n) => ({ ...n, lu: true })) ?? [],
      );
    },
  });

  const deleteNotifMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/notifications/${id}`),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ['notifications'] });
      qc.setQueryData<AppNotification[]>(['notifications'], (old) =>
        old?.filter((n) => n.id !== id) ?? [],
      );
    },
  });

  const dismissToast = useCallback((toastId: string) => {
    setToasts((prev) => prev.filter((t) => t.toastId !== toastId));
  }, []);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        toasts,
        unreadCount,
        loading,
        markRead: (id) => markReadMutation.mutate(id),
        markAllRead: () => markAllReadMutation.mutate(),
        deleteNotif: (id) => deleteNotifMutation.mutate(id),
        dismissToast,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}
