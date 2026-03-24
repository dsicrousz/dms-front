'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { api, getErrorMessage } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PageSpinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/contexts/AuthContext';
import { PERMISSION_CATALOG } from '@/lib/permissions';
import { ROLES } from '@/lib/utils';
import { cn } from '@/lib/utils';
import {
  ArrowLeft, ShieldCheck, ShieldAlert, RotateCcw, Save,
  CheckCircle2, XCircle, Minus, Users, Info,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface UserMeta {
  id: number; nom: string; prenom: string; email: string; role: string | null;
}

interface PermissionsMeta {
  role: string | null;
  defaults: Record<string, boolean>;
  explicit: Record<string, boolean>;
  effective: Record<string, boolean>;
}

// ─── Badge d'état d'une permission ───────────────────────────────────────────

function PermBadge({ state }: { state: 'granted' | 'denied' | 'default-on' | 'default-off' }) {
  if (state === 'granted')     return <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 px-1.5 py-0.5 rounded-md">Accordé</span>;
  if (state === 'denied')      return <span className="text-[10px] font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 px-1.5 py-0.5 rounded-md">Refusé</span>;
  if (state === 'default-on')  return <span className="text-[10px] font-semibold text-[var(--text-faint)] bg-[var(--card-hover)] border border-[var(--border)] px-1.5 py-0.5 rounded-md">Défaut ✓</span>;
  return                              <span className="text-[10px] font-semibold text-[var(--text-faint)] bg-[var(--card-hover)] border border-[var(--border)] px-1.5 py-0.5 rounded-md">Défaut ✗</span>;
}

// ─── Toggle tri-état ─────────────────────────────────────────────────────────
// null = utiliser le défaut du rôle | true = forcer accordé | false = forcer refusé

function TriToggle({
  value, defaultVal, onChange,
}: {
  value: boolean | null;
  defaultVal: boolean;
  onChange: (v: boolean | null) => void;
}) {
  const effective = value !== null ? value : defaultVal;
  return (
    <div className="flex items-center gap-1">
      {/* Forcer refusé */}
      <button
        onClick={() => onChange(value === false ? null : false)}
        title="Refuser explicitement"
        className={cn(
          'w-7 h-7 rounded-lg flex items-center justify-center border transition-all',
          value === false
            ? 'bg-red-500 border-red-500 text-white'
            : 'border-[var(--border)] text-[var(--text-faint)] hover:border-red-400 hover:text-red-500',
        )}
      >
        <XCircle size={13} />
      </button>

      {/* Défaut du rôle */}
      <button
        onClick={() => onChange(null)}
        title="Utiliser le défaut du rôle"
        className={cn(
          'w-7 h-7 rounded-lg flex items-center justify-center border transition-all',
          value === null
            ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
            : 'border-[var(--border)] text-[var(--text-faint)] hover:border-[var(--primary)] hover:text-[var(--primary)]',
        )}
      >
        <Minus size={13} />
      </button>

      {/* Forcer accordé */}
      <button
        onClick={() => onChange(value === true ? null : true)}
        title="Accorder explicitement"
        className={cn(
          'w-7 h-7 rounded-lg flex items-center justify-center border transition-all',
          value === true
            ? 'bg-emerald-500 border-emerald-500 text-white'
            : 'border-[var(--border)] text-[var(--text-faint)] hover:border-emerald-400 hover:text-emerald-500',
        )}
      >
        <CheckCircle2 size={13} />
      </button>

      {/* Indicateur d'effet réel */}
      <span className={cn(
        'ml-1 w-2 h-2 rounded-full',
        effective ? 'bg-emerald-400' : 'bg-red-400',
      )} title={effective ? 'Permission active' : 'Permission inactive'} />
    </div>
  );
}

// ─── Page principale ──────────────────────────────────────────────────────────

export default function PermissionsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const { user: me } = useAuth();

  // Local state : surcharges en cours d'édition (null = défaut, true/false = explicite)
  const [overrides, setOverrides] = useState<Record<string, boolean | null>>({});
  const [dirty, setDirty] = useState(false);

  // ─── Données ──────────────────────────────────────────────────────────────

  const { data: userMeta, isLoading: userLoading } = useQuery<UserMeta>({
    queryKey: ['utilisateur', id],
    queryFn: async () => {
      const res = await api.get(`/utilisateurs/${id}`);
      return res.data?.data ?? res.data;
    },
  });

  const { data: permsMeta, isLoading: permsLoading } = useQuery<PermissionsMeta>({
    queryKey: ['utilisateur-permissions', id],
    queryFn: async () => {
      const res = await api.get(`/permissions/${id}`);
      return res.data?.data ?? res.data;
    },
  });

  // Initialiser les overrides depuis les données chargées
  useEffect(() => {
    if (!permsMeta) return;
    const init: Record<string, boolean | null> = {};
    for (const key of Object.keys(permsMeta.defaults)) {
      init[key] = permsMeta.explicit[key] !== undefined ? permsMeta.explicit[key] : null;
    }
    setOverrides(init);
    setDirty(false);
  }, [permsMeta]);

  // ─── Mutations ────────────────────────────────────────────────────────────

  const saveMutation = useMutation({
    mutationFn: async () => {
      // 1. Reset toutes les surcharges existantes
      await api.delete(`/permissions/${id}/reset`);
      // 2. Ré-appliquer uniquement les surcharges explicites (non-null)
      const toSave: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(overrides)) {
        if (v !== null) toSave[k] = v;
      }
      if (Object.keys(toSave).length > 0) {
        await api.put(`/permissions/${id}`, toSave);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['utilisateur-permissions', id] });
      toast.success('Permissions sauvegardées', 'Les accès ont été mis à jour.');
      setDirty(false);
    },
    onError: (err) => toast.error('Erreur', getErrorMessage(err)),
  });

  const resetMutation = useMutation({
    mutationFn: () => api.delete(`/permissions/${id}/reset`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['utilisateur-permissions', id] });
      toast.success('Réinitialisé', 'Les permissions ont été remises aux défauts du rôle.');
      setDirty(false);
    },
    onError: (err) => toast.error('Erreur', getErrorMessage(err)),
  });

  // ─── Handlers ─────────────────────────────────────────────────────────────

  function handleChange(key: string, value: boolean | null) {
    setOverrides((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  }

  function handleGroupToggle(groupKeys: string[], grant: boolean | null) {
    setOverrides((prev) => {
      const next = { ...prev };
      groupKeys.forEach((k) => { next[k] = grant; });
      return next;
    });
    setDirty(true);
  }

  // ─── Guards ───────────────────────────────────────────────────────────────

  if (me?.role !== 'SUPER_ADMIN') return (
    <>
      <Header title="Permissions" />
      <div className="flex-1 flex flex-col items-center justify-center gap-3">
        <ShieldAlert size={40} className="text-[var(--text-faint)]" />
        <p className="text-[var(--text-muted)] text-sm">Accès réservé au Super Admin.</p>
      </div>
    </>
  );

  if (userLoading || permsLoading) return (<><Header title="Permissions" /><PageSpinner /></>);
  if (!userMeta || !permsMeta) return null;

  const hasExplicit = Object.values(overrides).some((v) => v !== null);
  const explicitCount = Object.values(overrides).filter((v) => v !== null).length;

  return (
    <>
      <Header
        title={`Accès — ${userMeta.prenom} ${userMeta.nom}`}
        subtitle="Gestion granulaire des permissions"
        breadcrumbs={[
          { label: 'Admin' },
          { label: 'Utilisateurs', href: '/admin/utilisateurs' },
          { label: `${userMeta.prenom} ${userMeta.nom}`, href: `/admin/utilisateurs/${id}` },
          { label: 'Permissions' },
        ]}
      />

      <div className="flex-1 p-6 lg:p-8 overflow-y-auto space-y-5">

        {/* ── Entête utilisateur ─────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
          <Card>
            <CardBody className="p-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white font-black text-sm shadow-md">
                    {userMeta.prenom[0]}{userMeta.nom[0]}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[var(--text)]">{userMeta.prenom} {userMeta.nom}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-[var(--text-muted)]">{userMeta.email}</span>
                      {userMeta.role && (
                        <Badge variant="primary">{ROLES[userMeta.role] ?? userMeta.role}</Badge>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {hasExplicit && (
                    <span className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 px-2.5 py-1 rounded-full font-semibold">
                      {explicitCount} surcharge{explicitCount > 1 ? 's' : ''} active{explicitCount > 1 ? 's' : ''}
                    </span>
                  )}
                  <Button variant="secondary" size="sm" onClick={() => router.push(`/admin/utilisateurs/${id}`)}>
                    <ArrowLeft size={14} /> Retour
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => resetMutation.mutate()} loading={resetMutation.isPending} disabled={!hasExplicit}>
                    <RotateCcw size={14} /> Réinitialiser
                  </Button>
                  <Button size="sm" onClick={() => saveMutation.mutate()} loading={saveMutation.isPending} disabled={!dirty}>
                    <Save size={14} /> Enregistrer
                  </Button>
                </div>
              </div>
            </CardBody>
          </Card>
        </motion.div>

        {/* ── Légende ────────────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.05 }}>
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[var(--primary-bg)] border border-[var(--primary-border)] text-xs text-[var(--text-muted)]">
            <Info size={14} className="text-[var(--primary)] mt-0.5 shrink-0" />
            <div className="space-y-1">
              <p><span className="inline-flex items-center gap-1 font-semibold text-[var(--text)]"><XCircle size={11} className="text-red-500" /> Rouge</span> — Refus explicite (bloque même si le rôle l'autorise)</p>
              <p><span className="inline-flex items-center gap-1 font-semibold text-[var(--text)]"><Minus size={11} className="text-[var(--primary)]" /> Bleu</span> — Défaut du rôle (aucune surcharge)</p>
              <p><span className="inline-flex items-center gap-1 font-semibold text-[var(--text)]"><CheckCircle2 size={11} className="text-emerald-500" /> Vert</span> — Accordé explicitement (même si le rôle l'interdit)</p>
              <p className="pt-0.5">Le <span className="font-semibold text-[var(--text)]">point coloré</span> à droite indique l'état réel final (vert = actif, rouge = inactif).</p>
            </div>
          </div>
        </motion.div>

        {/* ── Groupes de permissions ─────────────────────────────────────── */}
        {Object.entries(PERMISSION_CATALOG).map(([groupKey, group], gi) => {
          const groupKeys = Object.keys(group.permissions);
          const activeInGroup = groupKeys.filter((k) => {
            const ov = overrides[k];
            return ov !== null ? ov : (permsMeta.defaults[k] ?? false);
          }).length;

          return (
            <motion.div
              key={groupKey}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: 0.05 + gi * 0.04 }}
            >
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white shadow-sm shrink-0">
                        <ShieldCheck size={14} />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-[var(--text)]">{group.label}</h3>
                        <p className="text-xs text-[var(--text-muted)]">{group.description}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[var(--text-faint)]">
                        {activeInGroup}/{groupKeys.length} actives
                      </span>
                      {/* Raccourcis groupe */}
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleGroupToggle(groupKeys, false)}
                          className="text-[10px] font-semibold px-2 py-1 rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:border-red-400 hover:text-red-500 transition-all"
                          title="Refuser tout le module"
                        >
                          Refuser tout
                        </button>
                        <button
                          onClick={() => handleGroupToggle(groupKeys, null)}
                          className="text-[10px] font-semibold px-2 py-1 rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-all"
                          title="Défauts du rôle"
                        >
                          Défauts
                        </button>
                        <button
                          onClick={() => handleGroupToggle(groupKeys, true)}
                          className="text-[10px] font-semibold px-2 py-1 rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:border-emerald-400 hover:text-emerald-500 transition-all"
                          title="Accorder tout le module"
                        >
                          Tout accorder
                        </button>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardBody className="p-0">
                  <div className="divide-y divide-[var(--border)]">
                    {Object.entries(group.permissions).map(([permKey, permLabel]) => {
                      const override = overrides[permKey] ?? null;
                      const defaultVal = permsMeta.defaults[permKey] ?? false;
                      const effective = override !== null ? override : defaultVal;

                      let badgeState: 'granted' | 'denied' | 'default-on' | 'default-off';
                      if (override === true) badgeState = 'granted';
                      else if (override === false) badgeState = 'denied';
                      else badgeState = defaultVal ? 'default-on' : 'default-off';

                      return (
                        <div
                          key={permKey}
                          className={cn(
                            'flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-[var(--card-hover)] transition-colors',
                            !effective && 'opacity-60',
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm font-medium text-[var(--text)]">{permLabel}</p>
                              <PermBadge state={badgeState} />
                            </div>
                            <p className="text-[10px] font-mono text-[var(--text-faint)] mt-0.5">{permKey}</p>
                          </div>
                          <TriToggle
                            value={override}
                            defaultVal={defaultVal}
                            onChange={(v) => handleChange(permKey, v)}
                          />
                        </div>
                      );
                    })}
                  </div>
                </CardBody>
              </Card>
            </motion.div>
          );
        })}

        {/* ── Bouton save final ──────────────────────────────────────────── */}
        {dirty && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="sticky bottom-6 flex justify-end"
          >
            <div className="flex items-center gap-3 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-2xl px-4 py-3">
              <span className="text-sm text-[var(--text-muted)]">Modifications non sauvegardées</span>
              <Button variant="secondary" size="sm" onClick={() => {
                // Annuler les changements
                if (!permsMeta) return;
                const init: Record<string, boolean | null> = {};
                for (const key of Object.keys(permsMeta.defaults)) {
                  init[key] = permsMeta.explicit[key] !== undefined ? permsMeta.explicit[key] : null;
                }
                setOverrides(init);
                setDirty(false);
              }}>
                Annuler
              </Button>
              <Button size="sm" onClick={() => saveMutation.mutate()} loading={saveMutation.isPending}>
                <Save size={14} /> Enregistrer les modifications
              </Button>
            </div>
          </motion.div>
        )}

      </div>
    </>
  );
}
