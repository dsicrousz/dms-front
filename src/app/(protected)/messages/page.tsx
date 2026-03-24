'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { api, getErrorMessage } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Header } from '@/components/layout/Header';
import { Button } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { Modal } from '@/components/ui/Modal';
import { formatDateTime } from '@/lib/utils';
import { cn } from '@/lib/utils';
import {
  MessageSquare, Send, Paperclip, Users, Plus, Search,
  X, Download, Smile, UserPlus, Settings, LogOut, Trash2, ArrowLeft,
  Pencil, Check,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface UserSummary { id: number; nom: string; prenom: string; email: string; role: string }

interface Message {
  id: number;
  conversationId: number;
  auteurId: number;
  auteur: UserSummary;
  contenu?: string | null;
  type: 'TEXTE' | 'FICHIER';
  fichierNom?: string | null;
  fichierMime?: string | null;
  fichierBase64?: string | null;
  createdAt: string;
}

interface Conversation {
  id: number;
  type: 'PERSONNEL' | 'GROUPE';
  nom?: string | null;
  createdById?: number | null;
  participants: Array<{ id: number; utilisateurId: number; utilisateur: UserSummary; luAt?: string | null }>;
  messages: Message[];
  luAt?: string | null;
  nonLus: number;
  updatedAt: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const EMOJIS = [
  '😊', '😂', '😍', '🥰', '😎',
  '😭', '😅', '🤔', '😢', '😡',
  '👍', '👎', '👋', '🙏', '👏',
  '❤️', '🔥', '✅', '⚠️', '🎉',
];

function convDisplayName(conv: Conversation, myId: number) {
  if (conv.type === 'GROUPE') return conv.nom ?? 'Groupe';
  const other = conv.participants.find((p) => p.utilisateurId !== myId);
  return other ? `${other.utilisateur.prenom} ${other.utilisateur.nom}` : 'Conversation';
}

function convInitials(conv: Conversation, myId: number) {
  const name = convDisplayName(conv, myId);
  const parts = name.split(' ');
  return parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : name.slice(0, 2).toUpperCase();
}

function avatarColor(name: string) {
  const colors = [
    'from-blue-500 to-indigo-600', 'from-emerald-500 to-teal-600',
    'from-violet-500 to-purple-600', 'from-rose-500 to-pink-600',
    'from-amber-500 to-orange-600', 'from-cyan-500 to-sky-600',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

function formatFileSize(base64: string) {
  const bytes = Math.round((base64.length * 3) / 4);
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MessagesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const myId = user?.id ?? 0;

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [msgInput, setMsgInput] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [showNewPersonal, setShowNewPersonal] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedUsers, setSelectedUsers] = useState<number[]>([]);
  const [actionError, setActionError] = useState('');
  const [editingMsgId, setEditingMsgId] = useState<number | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [deletingMsgId, setDeletingMsgId] = useState<number | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editInputRef = useRef<HTMLTextAreaElement>(null);

  // ── Queries ─────────────────────────────────────────────────────────────────

  const { data: conversations = [], isLoading: convLoading } = useQuery<Conversation[]>({
    queryKey: ['conversations'],
    queryFn: async () => {
      const res = await api.get('/messages/conversations');
      return res.data?.data ?? res.data ?? [];
    },
    refetchInterval: 4000,
  });

  const { data: users = [] } = useQuery<UserSummary[]>({
    queryKey: ['msg-users'],
    queryFn: async () => {
      const res = await api.get('/messages/users');
      return res.data?.data ?? res.data ?? [];
    },
  });

  const selectedConv = conversations.find((c) => c.id === selectedId) ?? null;

  const { data: messages = [], isLoading: msgLoading } = useQuery<Message[]>({
    queryKey: ['messages', selectedId],
    queryFn: async () => {
      const res = await api.get(`/messages/conversations/${selectedId}/messages`);
      return res.data?.data ?? res.data ?? [];
    },
    enabled: !!selectedId,
    refetchInterval: 3000,
  });

  // Auto-scroll to bottom when messages arrive
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Mark as read when conv selected
  useEffect(() => {
    if (!selectedId) return;
    api.patch(`/messages/conversations/${selectedId}/lu`).then(() => {
      qc.invalidateQueries({ queryKey: ['conversations'] });
    }).catch(() => {});
  }, [selectedId, qc]);

  // ── Mutations ───────────────────────────────────────────────────────────────

  const sendMsg = useMutation({
    mutationFn: (data: { contenu?: string; type?: string; fichierNom?: string; fichierMime?: string; fichierBase64?: string }) =>
      api.post(`/messages/conversations/${selectedId}/messages`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['messages', selectedId] });
      qc.invalidateQueries({ queryKey: ['conversations'] });
      setMsgInput('');
    },
    onError: (err) => setActionError(getErrorMessage(err)),
  });

  const deleteMsg = useMutation({
    mutationFn: (msgId: number) => api.delete(`/messages/conversations/${selectedId}/messages/${msgId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['messages', selectedId] });
      qc.invalidateQueries({ queryKey: ['conversations'] });
      setDeletingMsgId(null);
    },
    onError: (err) => setActionError(getErrorMessage(err)),
  });

  const updateMsg = useMutation({
    mutationFn: ({ msgId, contenu }: { msgId: number; contenu: string }) =>
      api.patch(`/messages/conversations/${selectedId}/messages/${msgId}`, { contenu }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['messages', selectedId] });
      setEditingMsgId(null);
      setEditingContent('');
    },
    onError: (err) => setActionError(getErrorMessage(err)),
  });

  const createPersonal = useMutation({
    mutationFn: (otherId: number) => api.post(`/messages/conversations/personal/${otherId}`, {}),
    onSuccess: (res) => {
      const conv = res.data?.data ?? res.data;
      qc.invalidateQueries({ queryKey: ['conversations'] });
      setSelectedId(conv.id);
      setShowNewPersonal(false);
    },
    onError: (err) => setActionError(getErrorMessage(err)),
  });

  const createGroup = useMutation({
    mutationFn: () => api.post('/messages/conversations/groupe', { type: 'GROUPE', nom: groupName, participantIds: selectedUsers }),
    onSuccess: (res) => {
      const conv = res.data?.data ?? res.data;
      qc.invalidateQueries({ queryKey: ['conversations'] });
      setSelectedId(conv.id);
      setShowNewGroup(false);
      setGroupName('');
      setSelectedUsers([]);
    },
    onError: (err) => setActionError(getErrorMessage(err)),
  });

  // ── Handlers ────────────────────────────────────────────────────────────────

  function handleSend() {
    if (!msgInput.trim() || !selectedId) return;
    sendMsg.mutate({ contenu: msgInput.trim(), type: 'TEXTE' });
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  }

  function handleEmojiClick(emoji: string) {
    setMsgInput((prev) => prev + emoji);
    setShowEmoji(false);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !selectedId) return;
    if (file.size > 5 * 1024 * 1024) { setActionError('Fichier trop volumineux (max 5 Mo)'); return; }
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve((reader.result as string).split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    sendMsg.mutate({ type: 'FICHIER', fichierNom: file.name, fichierMime: file.type, fichierBase64: base64 });
    e.target.value = '';
  }

  function downloadFile(msg: Message) {
    if (!msg.fichierBase64 || !msg.fichierNom) return;
    const bytes = Uint8Array.from(atob(msg.fichierBase64), (c) => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: msg.fichierMime ?? 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = msg.fichierNom; a.click();
    URL.revokeObjectURL(url);
  }

  // ── Filter conversations ─────────────────────────────────────────────────────
  const filteredConvs = conversations.filter((c) => {
    const name = convDisplayName(c, myId).toLowerCase();
    return name.includes(search.toLowerCase());
  });

  const totalNonLus = conversations.reduce((acc, c) => acc + (c.nonLus ?? 0), 0);

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <>
      <Header
        title="Messages"
        subtitle={totalNonLus > 0 ? `${totalNonLus} non lu${totalNonLus > 1 ? 's' : ''}` : 'Messagerie interne'}
        breadcrumbs={[{ label: 'Messages' }]}
      />

      {actionError && (
        <motion.div
          initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="mx-6 mt-4 flex gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]"
        >
          <span>⚠</span>{actionError}
          <button className="ml-auto" onClick={() => setActionError('')}><X size={14} /></button>
        </motion.div>
      )}

      <div className="flex-1 flex overflow-hidden">
        {/* ── Conversations list ──────────────────────────────────────────────── */}
        <div className={cn(
          'border-r border-[var(--border)] flex-col bg-[var(--card)]',
          'lg:w-80 lg:shrink-0 lg:flex',
          selectedId ? 'hidden lg:flex' : 'flex w-full',
        )}>
          {/* Search + New */}
          <div className="p-3 border-b border-[var(--border)] space-y-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher…"
                className="w-full pl-8 pr-3 py-2 text-sm bg-[var(--background)] border border-[var(--border)] rounded-lg text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
              />
            </div>
            <div className="flex gap-2">
              <Button size="xs" variant="outline" className="flex-1 gap-1" onClick={() => { setShowNewPersonal(true); setActionError(''); }}>
                <Plus size={12} /> Personnel
              </Button>
              <Button size="xs" variant="outline" className="flex-1 gap-1" onClick={() => { setShowNewGroup(true); setActionError(''); }}>
                <Users size={12} /> Groupe
              </Button>
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto">
            {convLoading ? (
              <div className="flex items-center justify-center py-12"><PageSpinner /></div>
            ) : filteredConvs.length === 0 ? (
              <div className="text-center py-16 text-[var(--text-muted)]">
                <MessageSquare size={32} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm">{search ? 'Aucun résultat' : 'Aucune conversation'}</p>
              </div>
            ) : (
              filteredConvs.map((conv) => {
                const name = convDisplayName(conv, myId);
                const initials = convInitials(conv, myId);
                const lastMsg = conv.messages?.[0];
                const isSelected = selectedId === conv.id;
                const hasUnread = (conv.nonLus ?? 0) > 0;

                return (
                  <button
                    key={conv.id}
                    onClick={() => setSelectedId(conv.id)}
                    className={cn(
                      'w-full flex items-center gap-3 p-3 text-left transition-colors hover:bg-[var(--card-hover)]',
                      isSelected && 'bg-[var(--primary-bg)] border-r-2 border-[var(--primary)]',
                    )}
                  >
                    <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center text-white text-sm font-bold shrink-0 bg-gradient-to-br shadow-sm', avatarColor(name))}>
                      {conv.type === 'GROUPE' ? <Users size={16} /> : initials}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className={cn('text-sm truncate', hasUnread ? 'font-bold text-[var(--text)]' : 'font-semibold text-[var(--text)]')}>{name}</span>
                        {lastMsg && <span className="text-[10px] text-[var(--text-muted)] shrink-0">{new Date(lastMsg.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>}
                      </div>
                      <div className="flex items-center gap-1 mt-0.5">
                        <p className={cn('text-xs truncate flex-1', hasUnread ? 'text-[var(--text)] font-medium' : 'text-[var(--text-muted)]')}>
                          {lastMsg ? (lastMsg.type === 'FICHIER' ? `📎 ${lastMsg.fichierNom}` : lastMsg.contenu ?? '') : 'Aucun message'}
                        </p>
                        {hasUnread && (
                          <span className="shrink-0 w-5 h-5 bg-[var(--primary)] text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                            {conv.nonLus > 9 ? '9+' : conv.nonLus}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* ── Chat panel ─────────────────────────────────────────────────────── */}
        <div className={cn(
          'flex-1 flex-col min-w-0',
          selectedId ? 'flex' : 'hidden lg:flex',
        )}>
          {!selectedConv ? (
            <div className="flex-1 flex items-center justify-center text-[var(--text-muted)] flex-col gap-3">
              <MessageSquare size={48} className="opacity-20" />
              <p className="text-sm">Sélectionnez une conversation</p>
              <p className="text-xs opacity-60">ou créez-en une nouvelle</p>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--card)] flex items-center gap-3 shrink-0">
                {/* Mobile back button */}
                <button
                  onClick={() => setSelectedId(null)}
                  className="lg:hidden shrink-0 w-8 h-8 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--card-hover)] transition-colors"
                >
                  <ArrowLeft size={18} />
                </button>
                {(() => {
                  const name = convDisplayName(selectedConv, myId);
                  const initials = convInitials(selectedConv, myId);
                  return (
                    <>
                      <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-bold shrink-0 bg-gradient-to-br shadow-sm', avatarColor(name))}>
                        {selectedConv.type === 'GROUPE' ? <Users size={15} /> : initials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm text-[var(--text)] truncate">{name}</p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {selectedConv.type === 'GROUPE'
                            ? `${selectedConv.participants.length} participants`
                            : selectedConv.participants.find((p) => p.utilisateurId !== myId)?.utilisateur.role ?? ''}
                        </p>
                      </div>
                      {selectedConv.type === 'GROUPE' && (
                        <GroupSettingsButton
                          conv={selectedConv}
                          myId={myId}
                          allUsers={users}
                          onRefresh={() => qc.invalidateQueries({ queryKey: ['conversations'] })}
                          onLeaveOrDelete={() => setSelectedId(null)}
                          onError={setActionError}
                        />
                      )}
                    </>
                  );
                })()}
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {msgLoading ? (
                  <div className="flex items-center justify-center py-8"><PageSpinner /></div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-12 text-[var(--text-muted)]">
                    <p className="text-sm">Aucun message encore.</p>
                    <p className="text-xs mt-1 opacity-60">Commencez la conversation !</p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMe = msg.auteurId === myId;
                    const isEditing = editingMsgId === msg.id;
                    const isDeleting = deletingMsgId === msg.id;
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={cn('flex gap-2 group', isMe ? 'flex-row-reverse' : 'flex-row')}
                      >
                        {!isMe && (
                          <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center text-white text-xs font-bold shrink-0 self-end bg-gradient-to-br', avatarColor(`${msg.auteur.prenom} ${msg.auteur.nom}`))}>
                            {msg.auteur.prenom[0]}{msg.auteur.nom[0]}
                          </div>
                        )}
                        <div className={cn('max-w-[70%] flex flex-col', isMe ? 'items-end' : 'items-start')}>
                          {!isMe && (
                            <span className="text-[11px] text-[var(--text-muted)] mb-1 px-1">{msg.auteur.prenom} {msg.auteur.nom}</span>
                          )}

                          {/* Delete confirmation */}
                          {isDeleting ? (
                            <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-[var(--danger-bg)] border border-[var(--danger)]/30 text-xs">
                              <span className="text-[var(--danger)] font-medium">Supprimer ce message ?</span>
                              <button
                                onClick={() => deleteMsg.mutate(msg.id)}
                                disabled={deleteMsg.isPending}
                                className="px-2 py-0.5 rounded-lg bg-[var(--danger)] text-white font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity"
                              >
                                Oui
                              </button>
                              <button
                                onClick={() => setDeletingMsgId(null)}
                                className="px-2 py-0.5 rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--card-hover)] transition-colors"
                              >
                                Non
                              </button>
                            </div>
                          ) : isEditing ? (
                            /* Inline edit */
                            <div className="w-64 sm:w-80">
                              <textarea
                                ref={editInputRef}
                                value={editingContent}
                                onChange={(e) => setEditingContent(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    if (editingContent.trim()) updateMsg.mutate({ msgId: msg.id, contenu: editingContent });
                                  }
                                  if (e.key === 'Escape') { setEditingMsgId(null); setEditingContent(''); }
                                }}
                                rows={2}
                                className="w-full px-3 py-2 text-sm rounded-xl bg-[var(--background)] border border-[var(--primary)]/50 text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 resize-none"
                                autoFocus
                              />
                              <div className="flex justify-end gap-1.5 mt-1">
                                <button
                                  onClick={() => { setEditingMsgId(null); setEditingContent(''); }}
                                  className="px-2 py-1 text-[10px] rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--card-hover)] transition-colors"
                                >
                                  Annuler
                                </button>
                                <button
                                  onClick={() => { if (editingContent.trim()) updateMsg.mutate({ msgId: msg.id, contenu: editingContent }); }}
                                  disabled={!editingContent.trim() || updateMsg.isPending}
                                  className="flex items-center gap-1 px-2 py-1 text-[10px] rounded-lg bg-[var(--primary)] text-white font-semibold hover:bg-[var(--primary-hover)] disabled:opacity-50 transition-colors"
                                >
                                  <Check size={10} /> Enregistrer
                                </button>
                              </div>
                            </div>
                          ) : (
                            /* Normal bubble */
                            <div className={cn('flex items-end gap-1.5', isMe ? 'flex-row-reverse' : 'flex-row')}>
                              <div className={cn(
                                'rounded-2xl px-3.5 py-2.5 text-sm shadow-sm',
                                isMe
                                  ? 'bg-[var(--primary)] text-white rounded-tr-sm'
                                  : 'bg-[var(--card-hover)] text-[var(--text)] rounded-tl-sm border border-[var(--border)]',
                              )}>
                                {msg.type === 'FICHIER' ? (
                                  <button
                                    onClick={() => downloadFile(msg)}
                                    className={cn('flex items-center gap-2 hover:opacity-80 transition-opacity', isMe ? 'text-white' : 'text-[var(--primary)]')}
                                  >
                                    <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0', isMe ? 'bg-white/20' : 'bg-[var(--primary-bg)]')}>
                                      <Download size={14} className={isMe ? 'text-white' : 'text-[var(--primary)]'} />
                                    </div>
                                    <div className="min-w-0 text-left">
                                      <p className="text-xs font-semibold truncate max-w-[180px]">{msg.fichierNom}</p>
                                      {msg.fichierBase64 && (
                                        <p className={cn('text-[10px]', isMe ? 'text-white/70' : 'text-[var(--text-muted)]')}>{formatFileSize(msg.fichierBase64)}</p>
                                      )}
                                    </div>
                                  </button>
                                ) : (
                                  <p className="whitespace-pre-wrap break-words">{msg.contenu}</p>
                                )}
                              </div>

                              {/* Action buttons — visible on hover, only for my text messages */}
                              {isMe && msg.type === 'TEXTE' && (
                                <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 mb-0.5">
                                  <button
                                    onClick={() => { setEditingMsgId(msg.id); setEditingContent(msg.contenu ?? ''); }}
                                    className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--primary)] hover:bg-[var(--primary-bg)] transition-colors"
                                    title="Modifier"
                                  >
                                    <Pencil size={12} />
                                  </button>
                                  <button
                                    onClick={() => setDeletingMsgId(msg.id)}
                                    className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] transition-colors"
                                    title="Supprimer"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              )}
                              {isMe && msg.type === 'FICHIER' && (
                                <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 mb-0.5">
                                  <button
                                    onClick={() => setDeletingMsgId(msg.id)}
                                    className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] transition-colors"
                                    title="Supprimer"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          <span className="text-[10px] text-[var(--text-muted)] mt-0.5 px-1">
                            {new Date(msg.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </motion.div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Input */}
              <div className="p-3 border-t border-[var(--border)] bg-[var(--card)] shrink-0">
                <div className="flex items-end gap-2 bg-[var(--background)] border border-[var(--border)] rounded-2xl px-3 py-2 focus-within:ring-2 focus-within:ring-[var(--primary)]/30 transition-shadow">
                  <textarea
                    value={msgInput}
                    onChange={(e) => setMsgInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Écrire un message… (Entrée pour envoyer)"
                    rows={1}
                    className="flex-1 resize-none bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none max-h-32 py-1"
                    style={{ minHeight: '28px' }}
                  />
                  <div className="flex items-center gap-1 shrink-0 pb-0.5">
                    {/* Emoji */}
                    <div className="relative">
                      <button
                        onClick={() => setShowEmoji((v) => !v)}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)] transition-colors"
                      >
                        <Smile size={18} />
                      </button>
                      <AnimatePresence>
                        {showEmoji && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: 8 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 8 }}
                            className="absolute bottom-full right-0 mb-2 bg-[var(--card)] border border-[var(--border)] rounded-2xl p-2 shadow-xl grid grid-cols-5 gap-0.5 z-20 w-[180px]"
                          >
                            {EMOJIS.map((emoji) => (
                              <button
                                key={emoji}
                                onClick={() => handleEmojiClick(emoji)}
                                className="w-8 h-8 overflow-hidden flex items-center justify-center rounded-lg hover:bg-[var(--card-hover)] transition-colors leading-none"
                                style={{ fontSize: '18px', lineHeight: 1 }}
                              >
                                {emoji}
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    {/* File */}
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)] transition-colors"
                    >
                      <Paperclip size={18} />
                    </button>
                    <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileChange} />
                    {/* Send */}
                    <button
                      onClick={handleSend}
                      disabled={!msgInput.trim() || sendMsg.isPending}
                      className="p-1.5 rounded-xl bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] disabled:opacity-40 transition-colors"
                    >
                      <Send size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── New Personal Conversation Modal ─────────────────────────────────── */}
      <Modal open={showNewPersonal} onClose={() => setShowNewPersonal(false)} title="Nouvelle conversation" size="sm">
        <div className="space-y-3">
          <p className="text-sm text-[var(--text-muted)]">Choisissez un utilisateur :</p>
          <div className="max-h-72 overflow-y-auto space-y-1 border border-[var(--border)] rounded-xl p-2">
            {users.length === 0 ? (
              <p className="text-sm text-center text-[var(--text-muted)] py-4">Aucun utilisateur disponible</p>
            ) : users.map((u) => (
              <button
                key={u.id}
                onClick={() => createPersonal.mutate(u.id)}
                disabled={createPersonal.isPending}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-[var(--card-hover)] transition-colors text-left"
              >
                <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center text-white text-xs font-bold bg-gradient-to-br', avatarColor(`${u.prenom} ${u.nom}`))}>
                  {u.prenom[0]}{u.nom[0]}
                </div>
                <div>
                  <p className="text-sm font-semibold text-[var(--text)]">{u.prenom} {u.nom}</p>
                  <p className="text-xs text-[var(--text-muted)]">{u.role} — {u.email}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </Modal>

      {/* ── New Group Modal ───────────────────────────────────────────────────── */}
      <Modal open={showNewGroup} onClose={() => { setShowNewGroup(false); setGroupName(''); setSelectedUsers([]); }} title="Nouveau groupe" size="sm">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">Nom du groupe</label>
            <input
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Ex : Équipe médicale"
              className="w-full px-3 py-2 text-sm bg-[var(--background)] border border-[var(--border)] rounded-xl text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">
              Participants ({selectedUsers.length} sélectionné{selectedUsers.length > 1 ? 's' : ''})
            </label>
            <div className="max-h-52 overflow-y-auto space-y-1 border border-[var(--border)] rounded-xl p-2">
              {users.map((u) => {
                const checked = selectedUsers.includes(u.id);
                return (
                  <button
                    key={u.id}
                    onClick={() => setSelectedUsers((prev) => checked ? prev.filter((id) => id !== u.id) : [...prev, u.id])}
                    className={cn('w-full flex items-center gap-3 p-2 rounded-xl transition-colors text-left', checked ? 'bg-[var(--primary-bg)]' : 'hover:bg-[var(--card-hover)]')}
                  >
                    <div className={cn(
                      'w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors',
                      checked ? 'bg-[var(--primary)] border-[var(--primary)]' : 'border-[var(--border)]',
                    )}>
                      {checked && <span className="text-white text-[10px] font-bold">✓</span>}
                    </div>
                    <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center text-white text-xs font-bold bg-gradient-to-br', avatarColor(`${u.prenom} ${u.nom}`))}>
                      {u.prenom[0]}{u.nom[0]}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[var(--text)]">{u.prenom} {u.nom}</p>
                      <p className="text-xs text-[var(--text-muted)]">{u.role}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" size="sm" onClick={() => setShowNewGroup(false)}>Annuler</Button>
            <Button
              size="sm"
              onClick={() => createGroup.mutate()}
              disabled={!groupName.trim() || selectedUsers.length === 0 || createGroup.isPending}
            >
              Créer le groupe
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

// ─── Group Settings Button ────────────────────────────────────────────────────

function GroupSettingsButton({
  conv,
  myId,
  allUsers,
  onRefresh,
  onLeaveOrDelete,
  onError,
}: {
  conv: Conversation;
  myId: number;
  allUsers: UserSummary[];
  onRefresh: () => void;
  onLeaveOrDelete: () => void;
  onError: (e: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const isAdmin = conv.createdById === myId;
  const nonParticipants = allUsers.filter((u) => !conv.participants.some((p) => p.utilisateurId === u.id));

  function handleOpen() {
    setEditName(conv.nom ?? '');
    setConfirmDelete(false);
    setAddMemberOpen(false);
    setOpen(true);
  }

  async function run(fn: () => Promise<void>) {
    setLoading(true);
    try { await fn(); } catch (err) { onError(getErrorMessage(err)); }
    finally { setLoading(false); }
  }

  async function handleRename() {
    if (!editName.trim() || editName.trim() === conv.nom) return;
    await run(async () => {
      await api.patch(`/messages/conversations/${conv.id}/nom`, { nom: editName.trim() });
      onRefresh();
    });
  }

  async function handleAddMember(userId: number) {
    await run(async () => {
      await api.post(`/messages/conversations/${conv.id}/participants`, { utilisateurId: userId });
      onRefresh();
      setAddMemberOpen(false);
    });
  }

  async function handleRemoveMember(userId: number) {
    await run(async () => {
      await api.delete(`/messages/conversations/${conv.id}/participants/${userId}`);
      onRefresh();
    });
  }

  async function handleLeave() {
    await run(async () => {
      await api.delete(`/messages/conversations/${conv.id}/leave`);
      onRefresh();
      onLeaveOrDelete();
      setOpen(false);
    });
  }

  async function handleDelete() {
    await run(async () => {
      await api.delete(`/messages/conversations/${conv.id}`);
      onRefresh();
      onLeaveOrDelete();
      setOpen(false);
    });
  }

  return (
    <>
      <button
        onClick={handleOpen}
        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--card-hover)] transition-colors"
        title="Paramètres du groupe"
      >
        <Settings size={16} />
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Paramètres du groupe" size="sm">
        <div className="space-y-5">

          {/* Members */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                Membres ({conv.participants.length})
              </p>
              {isAdmin && (
                <div className="relative">
                  <button
                    onClick={() => setAddMemberOpen((v) => !v)}
                    className="flex items-center gap-1 text-xs text-[var(--primary)] hover:underline"
                  >
                    <UserPlus size={12} /> Ajouter
                  </button>
                  <AnimatePresence>
                    {addMemberOpen && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: -4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: -4 }}
                        className="absolute right-0 top-full mt-1 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-xl z-30 w-52 max-h-52 overflow-y-auto p-1"
                      >
                        {nonParticipants.length === 0 ? (
                          <p className="text-xs text-[var(--text-muted)] text-center py-3">Tous les utilisateurs sont déjà membres</p>
                        ) : nonParticipants.map((u) => (
                          <button
                            key={u.id}
                            onClick={() => handleAddMember(u.id)}
                            disabled={loading}
                            className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-[var(--card-hover)] text-left transition-colors"
                          >
                            <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold bg-gradient-to-br shrink-0', avatarColor(`${u.prenom} ${u.nom}`))}>
                              {u.prenom[0]}{u.nom[0]}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[var(--text)] truncate">{u.prenom} {u.nom}</p>
                              <p className="text-[10px] text-[var(--text-muted)]">{u.role}</p>
                            </div>
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>
            <div className="space-y-0.5 max-h-52 overflow-y-auto border border-[var(--border)] rounded-xl p-1">
              {conv.participants.map((p) => {
                const isCreator = p.utilisateurId === conv.createdById;
                const isMe = p.utilisateurId === myId;
                return (
                  <div key={p.id} className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-[var(--card-hover)]">
                    <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center text-white text-xs font-bold shrink-0 bg-gradient-to-br', avatarColor(`${p.utilisateur.prenom} ${p.utilisateur.nom}`))}>
                      {p.utilisateur.prenom[0]}{p.utilisateur.nom[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[var(--text)] truncate">
                        {p.utilisateur.prenom} {p.utilisateur.nom}
                        {isMe && <span className="text-[var(--text-muted)] font-normal text-xs ml-1">(vous)</span>}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {p.utilisateur.role}{isCreator && ' · Admin'}
                      </p>
                    </div>
                    {isAdmin && !isMe && (
                      <button
                        onClick={() => handleRemoveMember(p.utilisateurId)}
                        disabled={loading}
                        className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] transition-colors shrink-0"
                        title="Retirer du groupe"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rename — admin only */}
          {isAdmin && (
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2">Nom du groupe</p>
              <div className="flex gap-2">
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleRename()}
                  className="flex-1 px-3 py-2 text-sm bg-[var(--background)] border border-[var(--border)] rounded-xl text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
                />
                <Button
                  size="sm"
                  onClick={handleRename}
                  disabled={!editName.trim() || editName.trim() === conv.nom || loading}
                >
                  Renommer
                </Button>
              </div>
            </div>
          )}

          {/* Danger zone */}
          <div className="border-t border-[var(--border)] pt-4 space-y-2">
            <button
              onClick={handleLeave}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm rounded-xl border border-[var(--danger)]/30 text-[var(--danger)] hover:bg-[var(--danger-bg)] transition-colors disabled:opacity-50"
            >
              <LogOut size={14} /> Quitter le groupe
            </button>
            {isAdmin && !confirmDelete && (
              <button
                onClick={() => setConfirmDelete(true)}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm rounded-xl border border-[var(--danger)]/30 text-[var(--danger)] hover:bg-[var(--danger-bg)] transition-colors"
              >
                <Trash2 size={14} /> Supprimer le groupe
              </button>
            )}
            {isAdmin && confirmDelete && (
              <div className="space-y-2">
                <p className="text-xs text-center text-[var(--danger)]">Cette action est irréversible. Confirmer ?</p>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" className="flex-1" onClick={() => setConfirmDelete(false)}>Annuler</Button>
                  <button
                    onClick={handleDelete}
                    disabled={loading}
                    className="flex-1 px-4 py-2 text-sm rounded-xl bg-[var(--danger)] text-white hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            )}
          </div>

        </div>
      </Modal>
    </>
  );
}
