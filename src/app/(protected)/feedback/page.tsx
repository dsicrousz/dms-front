'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bug, Lightbulb, Sparkles, HelpCircle,
  MessageSquare, CheckCircle2, Clock, XCircle, Circle,
  Trash2, Send, ChevronDown, Filter,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { Header } from '@/components/layout/Header';


// ── Types ─────────────────────────────────────────────────────────────────────

type FeedbackType   = 'BUG' | 'AMELIORATION' | 'SUGGESTION' | 'AUTRE';
type FeedbackStatut = 'NOUVEAU' | 'EN_COURS' | 'RESOLU' | 'REJETE';

interface Author { id: number; nom: string; prenom: string; role: string | null }

interface Comment {
  id: number;
  contenu: string;
  auteur: Author;
  createdAt: string;
}

interface Feedback {
  id: number;
  type: FeedbackType;
  message: string;
  page: string | null;
  statut: FeedbackStatut;
  auteur: Author;
  commentaires?: Comment[];
  _count: { commentaires: number };
  createdAt: string;
}

// ── Config ────────────────────────────────────────────────────────────────────

const TYPE_CFG: Record<FeedbackType, { label: string; icon: React.ElementType; color: string; bg: string; dot: string }> = {
  BUG:         { label: 'Bug',          icon: Bug,        color: 'text-red-500',    bg: 'bg-red-50 dark:bg-red-950/20',     dot: 'bg-red-500' },
  AMELIORATION:{ label: 'Amélioration', icon: Lightbulb,  color: 'text-amber-500',  bg: 'bg-amber-50 dark:bg-amber-950/20', dot: 'bg-amber-500' },
  SUGGESTION:  { label: 'Suggestion',   icon: Sparkles,   color: 'text-violet-500', bg: 'bg-violet-50 dark:bg-violet-950/20', dot: 'bg-violet-500' },
  AUTRE:       { label: 'Autre',        icon: HelpCircle, color: 'text-slate-500',  bg: 'bg-slate-50 dark:bg-slate-900/20', dot: 'bg-slate-400' },
};

const STATUT_CFG: Record<FeedbackStatut, { label: string; icon: React.ElementType; color: string; bg: string }> = {
  NOUVEAU:  { label: 'Nouveau',        icon: Circle,       color: 'text-blue-600',   bg: 'bg-blue-50 dark:bg-blue-950/30' },
  EN_COURS: { label: 'En cours',       icon: Clock,        color: 'text-amber-600',  bg: 'bg-amber-50 dark:bg-amber-950/30' },
  RESOLU:   { label: 'Résolu',         icon: CheckCircle2, color: 'text-emerald-600',bg: 'bg-emerald-50 dark:bg-emerald-950/30' },
  REJETE:   { label: 'Rejeté',         icon: XCircle,      color: 'text-red-600',    bg: 'bg-red-50 dark:bg-red-950/30' },
};

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Médecin Chef', ADMIN: 'Médecin',
  USER: 'Personnel médical', PHARMACIEN: 'Pharmacien',
  VENDEUR: 'Vendeur', CAISSIER: 'Caissier',
};

function initials(a: Author) {
  return `${a.prenom[0]}${a.nom[0]}`.toUpperCase();
}

function relativeTime(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h}h`;
  const d = Math.floor(h / 24);
  return `il y a ${d}j`;
}

// ── Avatar ────────────────────────────────────────────────────────────────────

function Avatar({ author, size = 'sm' }: { author: Author; size?: 'sm' | 'md' }) {
  const colors = ['bg-violet-500', 'bg-blue-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-teal-500'];
  const color = colors[author.id % colors.length];
  return (
    <div className={cn('rounded-full flex items-center justify-center text-white font-semibold shrink-0', color,
      size === 'sm' ? 'w-7 h-7 text-[10px]' : 'w-9 h-9 text-xs'
    )}>
      {initials(author)}
    </div>
  );
}

// ── FeedbackCard ──────────────────────────────────────────────────────────────

function FeedbackCard({ fb, selected, onClick }: { fb: Feedback; selected: boolean; onClick: () => void }) {
  const tc = TYPE_CFG[fb.type];
  const sc = STATUT_CFG[fb.statut];
  const TIcon = tc.icon;
  const SIcon = sc.icon;

  return (
    <motion.button
      layout
      onClick={onClick}
      className={cn(
        'w-full text-left px-4 py-3.5 rounded-2xl border transition-all group',
        selected
          ? 'bg-[var(--primary)]/8 border-[var(--primary)]/30 shadow-sm'
          : 'bg-[var(--card)] border-[var(--border)] hover:border-[var(--primary)]/20 hover:bg-[var(--card-hover)]',
      )}
    >
      <div className="flex items-start gap-3">
        <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5', tc.bg)}>
          <TIcon size={14} className={tc.color} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className={cn('text-[10px] font-semibold px-2 py-0.5 rounded-full', tc.bg, tc.color)}>{tc.label}</span>
            <span className={cn('text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1', sc.bg, sc.color)}>
              <SIcon size={9} />{sc.label}
            </span>
          </div>
          <p className="text-sm text-[var(--text)] font-medium line-clamp-2 leading-snug">{fb.message}</p>
          <div className="flex items-center gap-2 mt-2 text-[11px] text-[var(--text-muted)]">
            <Avatar author={fb.auteur} size="sm" />
            <span>{fb.auteur.prenom} {fb.auteur.nom}</span>
            <span>·</span>
            <span>{relativeTime(fb.createdAt)}</span>
            {fb._count.commentaires > 0 && (
              <>
                <span>·</span>
                <span className="flex items-center gap-1"><MessageSquare size={10} />{fb._count.commentaires}</span>
              </>
            )}
          </div>
        </div>
      </div>
    </motion.button>
  );
}

// ── Discussion panel ──────────────────────────────────────────────────────────

function DiscussionPanel({ feedbackId, currentUserId, role, onDeleted }: {
  feedbackId: number;
  currentUserId: number;
  role: string;
  onDeleted: () => void;
}) {
  const qc = useQueryClient();
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data: fb } = useQuery<Feedback>({
    queryKey: ['feedback', feedbackId],
    queryFn: () => api.get(`/feedback/${feedbackId}`).then(r => r.data?.data ?? r.data),
  });

  const isAdmin      = role === 'SUPER_ADMIN' || role === 'ADMIN';
  const isSuperAdmin = role === 'SUPER_ADMIN';

  const deleteFeedback = useMutation({
    mutationFn: () => api.delete(`/feedback/${feedbackId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['feedbacks'] });
      onDeleted();
    },
  });

  const updateStatut = useMutation({
    mutationFn: (statut: FeedbackStatut) => api.patch(`/feedback/${feedbackId}/statut`, { statut }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['feedback', feedbackId] });
      qc.invalidateQueries({ queryKey: ['feedbacks'] });
    },
  });

  const deleteComment = useMutation({
    mutationFn: (id: number) => api.delete(`/feedback/commentaires/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['feedback', feedbackId] }),
  });

  const sendComment = async () => {
    if (!comment.trim()) return;
    setSubmitting(true);
    try {
      await api.post(`/feedback/${feedbackId}/commentaires`, { contenu: comment.trim() });
      setComment('');
      qc.invalidateQueries({ queryKey: ['feedback', feedbackId] });
      qc.invalidateQueries({ queryKey: ['feedbacks'] });
    } finally {
      setSubmitting(false);
    }
  };

  if (!fb) return (
    <div className="flex-1 flex items-center justify-center">
      <div className="w-6 h-6 border-2 border-[var(--primary)]/30 border-t-[var(--primary)] rounded-full animate-spin" />
    </div>
  );

  const tc = TYPE_CFG[fb.type];
  const sc = STATUT_CFG[fb.statut];
  const TIcon = tc.icon;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-5 border-b border-[var(--border)] shrink-0">
        <div className="flex items-start gap-3 mb-4">
          <div className={cn('w-10 h-10 rounded-2xl flex items-center justify-center shrink-0', tc.bg)}>
            <TIcon size={18} className={tc.color} />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide', tc.bg, tc.color)}>{tc.label}</span>
            </div>
            <p className="text-sm font-semibold text-[var(--text)] leading-snug">{fb.message}</p>
            {isSuperAdmin && (
              <button
                onClick={() => { if (confirm('Supprimer ce feedback ?')) deleteFeedback.mutate(); }}
                disabled={deleteFeedback.isPending}
                className="mt-2 flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 border border-red-200 dark:border-red-900/40 transition-colors disabled:opacity-50"
              >
                <Trash2 size={11} />
                {deleteFeedback.isPending ? 'Suppression…' : 'Supprimer'}
              </button>
            )}
            {fb.page && (
              <p className="text-[11px] text-[var(--text-muted)] mt-1 font-mono">{fb.page}</p>
            )}
            <div className="flex items-center gap-2 mt-2 text-[11px] text-[var(--text-muted)]">
              <Avatar author={fb.auteur} size="sm" />
              <span className="font-medium">{fb.auteur.prenom} {fb.auteur.nom}</span>
              <span>·</span>
              <span>{ROLE_LABELS[fb.auteur.role ?? ''] ?? fb.auteur.role}</span>
              <span>·</span>
              <span>{relativeTime(fb.createdAt)}</span>
            </div>
          </div>
        </div>

        {/* Statut selector */}
        <div className="flex items-center gap-2 flex-wrap">
          {(Object.keys(STATUT_CFG) as FeedbackStatut[]).map(s => {
            const cfg = STATUT_CFG[s];
            const SIcon = cfg.icon;
            return (
              <button
                key={s}
                onClick={() => isAdmin && updateStatut.mutate(s)}
                disabled={!isAdmin || updateStatut.isPending}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all',
                  fb.statut === s
                    ? `${cfg.bg} ${cfg.color} border-current/20`
                    : 'border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--card-hover)]',
                  !isAdmin && 'cursor-default',
                )}
              >
                <SIcon size={11} />
                {cfg.label}
              </button>
            );
          })}
          {!isAdmin && <span className="text-[10px] text-[var(--text-muted)]">Seuls les admins peuvent changer le statut</span>}
        </div>
      </div>

      {/* Comments list */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {(!fb.commentaires || fb.commentaires.length === 0) && (
          <div className="flex flex-col items-center justify-center py-8 text-[var(--text-muted)]">
            <MessageSquare size={28} className="mb-2 opacity-30" />
            <p className="text-xs">Pas encore de commentaire — soyez le premier !</p>
          </div>
        )}
        {fb.commentaires?.map(c => (
          <motion.div
            key={c.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex gap-3 group"
          >
            <Avatar author={c.auteur} size="sm" />
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-2 mb-1">
                <span className="text-xs font-semibold text-[var(--text)]">{c.auteur.prenom} {c.auteur.nom}</span>
                <span className="text-[10px] text-[var(--text-muted)]">{relativeTime(c.createdAt)}</span>
              </div>
              <div className="text-sm text-[var(--text)] bg-[var(--card-hover)] rounded-xl px-3 py-2 leading-relaxed relative">
                {c.contenu}
                {(c.auteur.id === currentUserId || isAdmin) && (
                  <button
                    onClick={() => deleteComment.mutate(c.id)}
                    className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 w-5 h-5 flex items-center justify-center rounded-lg hover:bg-red-100 dark:hover:bg-red-950/30 text-[var(--text-muted)] hover:text-red-500 transition-all"
                  >
                    <Trash2 size={10} />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Comment input */}
      <div className="px-6 py-4 border-t border-[var(--border)] shrink-0">
        <div className="flex gap-3 items-end">
          <textarea
            value={comment}
            onChange={e => setComment(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendComment(); } }}
            placeholder="Ajouter un commentaire… (Entrée pour envoyer)"
            rows={2}
            className="flex-1 text-sm px-3.5 py-2.5 rounded-xl bg-[var(--card-hover)] border border-[var(--border)] text-[var(--text)] placeholder:text-[var(--text-muted)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] transition-colors"
          />
          <button
            onClick={sendComment}
            disabled={submitting || !comment.trim()}
            className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--primary)] text-white disabled:opacity-40 hover:opacity-90 transition-opacity shrink-0"
          >
            {submitting
              ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              : <Send size={15} />
            }
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

const TYPE_FILTERS  = [{ v: '', l: 'Tous' }, { v: 'BUG', l: 'Bugs' }, { v: 'AMELIORATION', l: 'Améliorations' }, { v: 'SUGGESTION', l: 'Suggestions' }, { v: 'AUTRE', l: 'Autres' }];
const STATUT_FILTERS = [{ v: '', l: 'Tous' }, { v: 'NOUVEAU', l: 'Nouveau' }, { v: 'EN_COURS', l: 'En cours' }, { v: 'RESOLU', l: 'Résolu' }, { v: 'REJETE', l: 'Rejeté' }];

export default function FeedbackPage() {
  const { user } = useAuth();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [typeFilter, setTypeFilter]     = useState('');
  const [statutFilter, setStatutFilter] = useState('');

  const { data, isLoading } = useQuery<{ items: Feedback[]; total: number }>({
    queryKey: ['feedbacks', typeFilter, statutFilter],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '100' });
      if (typeFilter)   params.set('type', typeFilter);
      if (statutFilter) params.set('statut', statutFilter);
      return api.get(`/feedback?${params}`).then(r => r.data?.data ?? r.data);
    },
  });

  const feedbacks = data?.items ?? [];

  return (
    <div className="flex flex-col h-[100dvh]">
      <Header
        title="Feedback"
        subtitle={`${data?.total ?? 0} retour${(data?.total ?? 0) > 1 ? 's' : ''} de la communauté`}
        breadcrumbs={[{ label: 'Feedback' }]}
      />

      <div className="flex-1 flex overflow-hidden px-6 pb-6 gap-4 pt-4">
        {/* Left: list */}
        <div className="w-[380px] shrink-0 flex flex-col gap-3">
          {/* Filters */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <Filter size={12} className="text-[var(--text-muted)] shrink-0" />
              {TYPE_FILTERS.map(f => (
                <button
                  key={f.v}
                  onClick={() => setTypeFilter(f.v)}
                  className={cn(
                    'px-3 py-1 rounded-xl text-xs font-medium whitespace-nowrap transition-all border',
                    typeFilter === f.v
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : 'border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--card-hover)]'
                  )}
                >{f.l}</button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <ChevronDown size={12} className="text-[var(--text-muted)] shrink-0 -rotate-90" />
              {STATUT_FILTERS.map(f => (
                <button
                  key={f.v}
                  onClick={() => setStatutFilter(f.v)}
                  className={cn(
                    'px-3 py-1 rounded-xl text-xs font-medium whitespace-nowrap transition-all border',
                    statutFilter === f.v
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : 'border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--card-hover)]'
                  )}
                >{f.l}</button>
              ))}
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {isLoading && (
              <div className="flex justify-center py-8">
                <div className="w-5 h-5 border-2 border-[var(--primary)]/30 border-t-[var(--primary)] rounded-full animate-spin" />
              </div>
            )}
            {!isLoading && feedbacks.length === 0 && (
              <div className="flex flex-col items-center justify-center py-12 text-[var(--text-muted)]">
                <MessageSquare size={32} className="mb-3 opacity-20" />
                <p className="text-sm font-medium">Aucun feedback</p>
                <p className="text-xs mt-1">Utilisez le bouton flottant pour en soumettre un</p>
              </div>
            )}
            <AnimatePresence initial={false}>
              {feedbacks.map(fb => (
                <motion.div
                  key={fb.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <FeedbackCard
                    fb={fb}
                    selected={selectedId === fb.id}
                    onClick={() => setSelectedId(fb.id === selectedId ? null : fb.id)}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        {/* Right: discussion */}
        <div className="flex-1 rounded-3xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
          <AnimatePresence mode="wait">
            {selectedId ? (
              <motion.div
                key={selectedId}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.18 }}
                className="h-full"
              >
                <DiscussionPanel
                  feedbackId={selectedId}
                  currentUserId={user?.id ?? 0}
                  role={user?.role ?? ''}
                  onDeleted={() => setSelectedId(null)}
                />
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="h-full flex flex-col items-center justify-center gap-3 text-[var(--text-muted)]"
              >
                <div className="w-16 h-16 rounded-3xl bg-[var(--card-hover)] flex items-center justify-center">
                  <MessageSquare size={28} className="opacity-40" />
                </div>
                <p className="text-sm font-medium">Sélectionnez un feedback</p>
                <p className="text-xs text-center max-w-xs">Cliquez sur un retour dans la liste pour voir la discussion et y participer</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
