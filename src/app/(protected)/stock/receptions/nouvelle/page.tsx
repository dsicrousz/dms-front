'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { cn } from '@/lib/utils';
import {
  Plus, Trash2, Save, Truck, Gift, AlertCircle, Package,
  ChevronDown, Search, Info, CheckCircle2, AlertTriangle,
  Calendar, Hash, DollarSign, FlaskConical, Lightbulb,
} from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────────────────────

interface Medicament { id: number; dci: string; nomCommercial?: string; forme: string }
interface Fournisseur { id: number; nom: string }

interface LigneForme {
  _key: string;
  medicamentId: number | null;
  medicamentLabel: string;
  numeroLot: string;
  quantiteInitiale: string;
  prixAchatUnitaire: string;
  dateFabrication: string;
  datePeremption: string;
  notes: string;
}

const newLigne = (): LigneForme => ({
  _key: Math.random().toString(36).slice(2),
  medicamentId: null,
  medicamentLabel: '',
  quantiteInitiale: '',
  prixAchatUnitaire: '',
  numeroLot: '',
  dateFabrication: '',
  datePeremption: '',
  notes: '',
});

const labelCls = 'block text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1.5';
const inputCls = 'w-full px-3 py-2 text-sm bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)] rounded-xl text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/40 transition-all';
const selectCls = inputCls + ' appearance-none cursor-pointer';

// ── Step indicator ─────────────────────────────────────────────────────────────

function StepBadge({ n, label, active }: { n: number; label: string; active: boolean }) {
  return (
    <div className={cn('flex items-center gap-2', active ? 'opacity-100' : 'opacity-40')}>
      <div className={cn(
        'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0',
        active ? 'bg-[var(--primary)] text-white' : 'bg-[var(--card-hover)] text-[var(--text-muted)]'
      )}>
        {n}
      </div>
      <span className={cn('text-xs font-semibold', active ? 'text-[var(--text)]' : 'text-[var(--text-muted)]')}>{label}</span>
    </div>
  );
}

// ── MedicamentSearch ───────────────────────────────────────────────────────────

function MedicamentSearch({
  value, onChange, medicaments,
}: {
  value: { id: number | null; label: string };
  onChange: (id: number | null, label: string) => void;
  medicaments: Medicament[];
}) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);

  const filtered = q.length >= 2
    ? medicaments.filter(m =>
        m.dci.toLowerCase().includes(q.toLowerCase()) ||
        (m.nomCommercial?.toLowerCase().includes(q.toLowerCase()) ?? false)
      ).slice(0, 10)
    : [];

  return (
    <div className="relative">
      <div className="relative">
        <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-faint)] pointer-events-none" />
        <input
          type="text"
          placeholder="Tapez le nom du médicament (DCI ou commercial)…"
          value={value.id ? value.label : q}
          onChange={e => {
            if (value.id) onChange(null, '');
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          className={cn(inputCls, 'pl-8', value.id && 'border-emerald-400/60 bg-emerald-50/30 dark:bg-emerald-950/10')}
        />
        {value.id && (
          <CheckCircle2 size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-500" />
        )}
      </div>
      <AnimatePresence>
        {open && filtered.length > 0 && (
          <motion.ul
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="absolute z-50 w-full mt-1 bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-xl overflow-hidden max-h-52 overflow-y-auto"
          >
            {filtered.map(m => (
              <li key={m.id}>
                <button
                  type="button"
                  onMouseDown={() => {
                    onChange(m.id, m.dci + (m.nomCommercial ? ` (${m.nomCommercial})` : ''));
                    setQ('');
                    setOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 text-sm hover:bg-[var(--card-hover)] transition-colors flex items-center gap-2"
                >
                  <FlaskConical size={12} className="text-[var(--text-faint)] shrink-0" />
                  <div>
                    <span className="font-medium text-[var(--text)]">{m.dci}</span>
                    {m.nomCommercial && <span className="text-[var(--text-faint)] text-xs ml-1.5">· {m.nomCommercial}</span>}
                    <span className="text-[var(--text-faint)] text-xs ml-1.5">· {m.forme}</span>
                  </div>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
        {open && q.length >= 2 && filtered.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute z-50 w-full mt-1 bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-xl p-3 text-xs text-[var(--text-muted)] text-center"
          >
            Aucun médicament trouvé pour « {q} »
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function NouvelleReceptionPage() {
  const router = useRouter();

  const [type, setType] = useState<'ACHAT' | 'DON_RECU'>('ACHAT');
  const [fournisseurId, setFournisseurId] = useState<string>('');
  const [donateur, setDonateur] = useState('');
  const [reference, setReference] = useState('');
  const [dateReception, setDateReception] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [lignes, setLignes] = useState<LigneForme[]>([newLigne()]);
  const [error, setError] = useState<string | null>(null);

  const { data: medicaments = [] } = useQuery<Medicament[]>({
    queryKey: ['medicaments-reception'],
    queryFn: async () => {
      const res = await api.get('/medicaments?limit=500&actif=true');
      const d = res.data?.data ?? res.data;
      return Array.isArray(d) ? d : d.data ?? [];
    },
  });

  const { data: fournisseurs = [] } = useQuery<Fournisseur[]>({
    queryKey: ['fournisseurs-reception'],
    queryFn: async () => {
      const res = await api.get('/fournisseurs?limit=200&actif=true');
      const d = res.data?.data ?? res.data;
      return Array.isArray(d) ? d : d.data ?? [];
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: object) => api.post('/receptions', payload),
    onSuccess: () => router.push('/stock/receptions'),
    onError: (err: any) => setError(err?.response?.data?.message ?? 'Erreur lors de la création'),
  });

  const updateLigne = useCallback((key: string, field: keyof LigneForme, val: string) => {
    setLignes(prev => prev.map(l => l._key === key ? { ...l, [field]: val } : l));
  }, []);

  const updateLigneMed = useCallback((key: string, id: number | null, label: string) => {
    setLignes(prev => prev.map(l => l._key === key ? { ...l, medicamentId: id, medicamentLabel: label } : l));
  }, []);

  const addLigne = () => setLignes(prev => [...prev, newLigne()]);
  const removeLigne = (key: string) => setLignes(prev => prev.filter(l => l._key !== key));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const incomplete = lignes.filter(l => !l.medicamentId || !l.quantiteInitiale || Number(l.quantiteInitiale) <= 0);
    if (incomplete.length > 0) {
      setError(`${incomplete.length} ligne(s) incomplète(s) : médicament et quantité sont obligatoires.`);
      return;
    }
    createMutation.mutate({
      type,
      fournisseurId: type === 'ACHAT' && fournisseurId ? Number(fournisseurId) : undefined,
      donateur: type === 'DON_RECU' ? donateur || undefined : undefined,
      reference: reference || undefined,
      dateReception,
      notes: notes || undefined,
      lignes: lignes.map(l => ({
        medicamentId: l.medicamentId,
        numeroLot: l.numeroLot || undefined,
        quantiteInitiale: Number(l.quantiteInitiale),
        prixAchatUnitaire: l.prixAchatUnitaire ? Number(l.prixAchatUnitaire) : undefined,
        dateFabrication: l.dateFabrication || undefined,
        datePeremption: l.datePeremption || undefined,
        notes: l.notes || undefined,
      })),
    });
  };

  const montantTotal = lignes.reduce((sum, l) => sum + (Number(l.quantiteInitiale) || 0) * (Number(l.prixAchatUnitaire) || 0), 0);
  const lignesValides = lignes.filter(l => l.medicamentId && l.quantiteInitiale && Number(l.quantiteInitiale) > 0).length;

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Nouvelle réception"
        subtitle="Enregistrez une livraison fournisseur ou un don de médicaments"
        breadcrumbs={[
          { label: 'Pharmacie' },
          { label: 'Réceptions', href: '/stock/receptions' },
          { label: 'Nouvelle réception' },
        ]}
      />

      <div className="flex-1 overflow-auto p-6 lg:p-8">
        <form onSubmit={handleSubmit} className="max-w-5xl mx-auto space-y-6">

          {/* ── Guide étapes ──────────────────────────────────────────── */}
          <div className="flex items-center gap-6 p-4 bg-[var(--card)] rounded-2xl border border-[var(--border)]">
            <StepBadge n={1} label="Type & source" active={true} />
            <div className="flex-1 h-px bg-[var(--border)]" />
            <StepBadge n={2} label="Lots de médicaments" active={lignes[0].medicamentId !== null || lignes.length > 1} />
            <div className="flex-1 h-px bg-[var(--border)]" />
            <StepBadge n={3} label="Validation" active={lignesValides === lignes.length && lignes.length > 0} />
          </div>

          {/* ── Étape 1 : En-tête réception ──────────────────────────── */}
          <Card>
            <CardHeader>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center text-white shrink-0 shadow-sm">
                  <span className="text-xs font-bold">1</span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--text)]">Type et source de la réception</h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">Ces informations s'appliquent à tous les lots de cette réception</p>
                </div>
              </div>
            </CardHeader>
            <CardBody className="space-y-5">
              {/* Type selector */}
              <div>
                <label className={labelCls}>Type de réception *</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setType('ACHAT')}
                    className={cn(
                      'flex flex-col items-start gap-2 p-4 rounded-xl border-2 transition-all text-left',
                      type === 'ACHAT'
                        ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/20'
                        : 'border-[var(--border)] hover:border-[var(--border-hover)] bg-[var(--card-hover)]'
                    )}
                  >
                    <div className={cn('flex items-center gap-2', type === 'ACHAT' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[var(--text-muted)]')}>
                      <Truck size={16} />
                      <span className="text-sm font-bold">Achat fournisseur</span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">Médicaments achetés auprès d'un fournisseur. Un N° de facture peut être renseigné.</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('DON_RECU')}
                    className={cn(
                      'flex flex-col items-start gap-2 p-4 rounded-xl border-2 transition-all text-left',
                      type === 'DON_RECU'
                        ? 'border-violet-400 bg-violet-50 dark:bg-violet-950/20'
                        : 'border-[var(--border)] hover:border-[var(--border-hover)] bg-[var(--card-hover)]'
                    )}
                  >
                    <div className={cn('flex items-center gap-2', type === 'DON_RECU' ? 'text-violet-700 dark:text-violet-400' : 'text-[var(--text-muted)]')}>
                      <Gift size={16} />
                      <span className="text-sm font-bold">Don reçu</span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">Médicaments reçus gratuitement d'une organisation, d'un partenaire ou d'un particulier.</p>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                {/* Fournisseur / Donateur */}
                {type === 'ACHAT' ? (
                  <div>
                    <label className={labelCls}>Fournisseur</label>
                    <div className="relative">
                      <select value={fournisseurId} onChange={e => setFournisseurId(e.target.value)} className={cn(selectCls, 'pr-8')}>
                        <option value="">Sélectionner un fournisseur…</option>
                        {fournisseurs.map(f => <option key={f.id} value={f.id}>{f.nom}</option>)}
                      </select>
                      <ChevronDown size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-faint)] pointer-events-none" />
                    </div>
                    <p className="text-xs text-[var(--text-faint)] mt-1">Optionnel, mais recommandé pour la traçabilité</p>
                  </div>
                ) : (
                  <div>
                    <label className={labelCls}>Nom du donateur</label>
                    <input
                      type="text"
                      value={donateur}
                      onChange={e => setDonateur(e.target.value)}
                      placeholder="ONG Santé Plus, Ministère…"
                      className={inputCls}
                    />
                    <p className="text-xs text-[var(--text-faint)] mt-1">Laissez vide pour un don anonyme</p>
                  </div>
                )}

                {/* Référence */}
                <div>
                  <label className={labelCls}>
                    <Hash size={10} className="inline mr-1" />
                    {type === 'ACHAT' ? 'N° Facture / Bon de commande' : 'Référence du don'}
                  </label>
                  <input
                    type="text"
                    value={reference}
                    onChange={e => setReference(e.target.value)}
                    placeholder={type === 'ACHAT' ? 'FAC-2024-001' : 'BON-DON-001'}
                    className={inputCls}
                  />
                  <p className="text-xs text-[var(--text-faint)] mt-1">Reporté sur tous les lots de cette réception</p>
                </div>

                {/* Date */}
                <div>
                  <label className={labelCls}>
                    <Calendar size={10} className="inline mr-1" />
                    Date de réception *
                  </label>
                  <input
                    type="date"
                    value={dateReception}
                    onChange={e => setDateReception(e.target.value)}
                    required
                    className={inputCls}
                  />
                  <p className="text-xs text-[var(--text-faint)] mt-1">Date effective de livraison / remise</p>
                </div>

                {/* Notes */}
                <div className="md:col-span-2 lg:col-span-3">
                  <label className={labelCls}>Notes générales</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="Conditions de transport, remarques sur la livraison…"
                    className={inputCls}
                  />
                </div>
              </div>
            </CardBody>
          </Card>

          {/* ── Étape 2 : Lignes de lots ────────────────────────────── */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shrink-0 shadow-sm">
                    <span className="text-xs font-bold">2</span>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text)]">Lots de médicaments réceptionnés</h3>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {lignes.length} lot{lignes.length > 1 ? 's' : ''} · {lignesValides}/{lignes.length} complet{lignesValides > 1 ? 's' : ''}
                      {montantTotal > 0 && ` · ${montantTotal.toLocaleString('fr-FR')} FCFA`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={addLigne}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/30 transition-colors"
                >
                  <Plus size={12} /> Ajouter un lot
                </button>
              </div>
            </CardHeader>

            {/* Conseil */}
            <div className="mx-5 mb-4 flex items-start gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/30">
              <Lightbulb size={13} className="text-amber-500 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-700 dark:text-amber-300/80 leading-relaxed">
                <strong>Un lot = un médicament</strong> avec sa propre date de péremption et son numéro de lot fabricant.
                Si vous avez reçu 2 boîtes de Paracétamol de 2 lots différents, saisissez 2 lignes séparées.
                Le numéro de lot fabricant permet le suivi en cas de rappel produit.
              </p>
            </div>

            <CardBody className="p-0">
              <div className="divide-y divide-[var(--border)]">
                <AnimatePresence>
                  {lignes.map((ligne, idx) => {
                    const isComplete = ligne.medicamentId && ligne.quantiteInitiale && Number(ligne.quantiteInitiale) > 0;
                    const hasExpiry = !!ligne.datePeremption;
                    const isExpirySoon = hasExpiry && new Date(ligne.datePeremption) < new Date(Date.now() + 90 * 86400000);

                    return (
                      <motion.div
                        key={ligne._key}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="p-5"
                      >
                        <div className="flex items-start gap-3">
                          {/* Numéro de lot */}
                          <div className={cn(
                            'w-8 h-8 rounded-xl flex items-center justify-center text-sm font-bold shrink-0 mt-1 border-2 transition-colors',
                            isComplete
                              ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600'
                              : 'border-[var(--border)] bg-[var(--card-hover)] text-[var(--text-muted)]'
                          )}>
                            {isComplete ? <CheckCircle2 size={14} /> : idx + 1}
                          </div>

                          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {/* Médicament */}
                            <div className="md:col-span-2 lg:col-span-1">
                              <label className={labelCls}>
                                <FlaskConical size={10} className="inline mr-1" />
                                Médicament *
                              </label>
                              <MedicamentSearch
                                value={{ id: ligne.medicamentId, label: ligne.medicamentLabel }}
                                onChange={(id, label) => updateLigneMed(ligne._key, id, label)}
                                medicaments={medicaments}
                              />
                            </div>

                            {/* Quantité */}
                            <div>
                              <label className={labelCls}>Quantité reçue *</label>
                              <input
                                type="number" min={1}
                                value={ligne.quantiteInitiale}
                                onChange={e => updateLigne(ligne._key, 'quantiteInitiale', e.target.value)}
                                placeholder="ex: 100"
                                className={cn(inputCls, !ligne.quantiteInitiale && ligne.medicamentId && 'border-amber-400/60')}
                              />
                              <p className="text-xs text-[var(--text-faint)] mt-1">Nombre d'unités (comprimés, flacons…)</p>
                            </div>

                            {/* N° Lot */}
                            <div>
                              <label className={labelCls}>
                                <Hash size={10} className="inline mr-1" />
                                N° Lot fabricant
                              </label>
                              <input
                                type="text"
                                value={ligne.numeroLot}
                                onChange={e => updateLigne(ligne._key, 'numeroLot', e.target.value)}
                                placeholder="ex: LOT-2024-A01"
                                className={inputCls}
                              />
                              <p className="text-xs text-[var(--text-faint)] mt-1">Inscrit sur l'emballage du fabricant</p>
                            </div>

                            {/* Prix unitaire */}
                            <div>
                              <label className={labelCls}>
                                <DollarSign size={10} className="inline mr-1" />
                                Prix achat unitaire (FCFA)
                              </label>
                              <input
                                type="number" min={0} step="1"
                                value={ligne.prixAchatUnitaire}
                                onChange={e => updateLigne(ligne._key, 'prixAchatUnitaire', e.target.value)}
                                placeholder="ex: 250"
                                className={inputCls}
                              />
                              {ligne.quantiteInitiale && ligne.prixAchatUnitaire && (
                                <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
                                  Sous-total : {(Number(ligne.quantiteInitiale) * Number(ligne.prixAchatUnitaire)).toLocaleString('fr-FR')} FCFA
                                </p>
                              )}
                            </div>

                            {/* Date fabrication */}
                            <div>
                              <label className={labelCls}>
                                <Calendar size={10} className="inline mr-1" />
                                Date fabrication
                              </label>
                              <input
                                type="date"
                                value={ligne.dateFabrication}
                                onChange={e => updateLigne(ligne._key, 'dateFabrication', e.target.value)}
                                className={inputCls}
                              />
                            </div>

                            {/* Date péremption */}
                            <div>
                              <label className={labelCls}>
                                <Calendar size={10} className="inline mr-1" />
                                Date péremption
                              </label>
                              <input
                                type="date"
                                value={ligne.datePeremption}
                                onChange={e => updateLigne(ligne._key, 'datePeremption', e.target.value)}
                                className={cn(inputCls, isExpirySoon && 'border-amber-400/60')}
                              />
                              {isExpirySoon && (
                                <p className="text-xs text-amber-600 mt-1 flex items-center gap-1">
                                  <AlertTriangle size={10} /> Péremption dans moins de 90 jours
                                </p>
                              )}
                              {!ligne.datePeremption && (
                                <p className="text-xs text-[var(--text-faint)] mt-1">Requis pour le suivi FEFO</p>
                              )}
                            </div>

                            {/* Notes lot */}
                            <div className="lg:col-span-3">
                              <label className={labelCls}>Notes sur ce lot</label>
                              <input
                                type="text"
                                value={ligne.notes}
                                onChange={e => updateLigne(ligne._key, 'notes', e.target.value)}
                                placeholder="Conditionnement particulier, état à la réception…"
                                className={inputCls}
                              />
                            </div>
                          </div>

                          {/* Supprimer */}
                          {lignes.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeLigne(ligne._key)}
                              className="mt-1 p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-950/30 text-[var(--text-faint)] hover:text-red-500 transition-colors shrink-0"
                              title="Supprimer ce lot"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>

              {/* Pied de tableau : ajouter + total */}
              <div className="border-t border-[var(--border)] px-5 py-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={addLigne}
                  className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors"
                >
                  <Plus size={12} /> Ajouter un autre lot
                </button>
                {montantTotal > 0 && (
                  <div className="text-right">
                    <p className="text-xs text-[var(--text-muted)]">Total estimé</p>
                    <p className="text-base font-black text-[var(--text)] tabular-nums">{montantTotal.toLocaleString('fr-FR')} <span className="text-xs font-normal">FCFA</span></p>
                  </div>
                )}
              </div>
            </CardBody>
          </Card>

          {/* ── Étape 3 : Erreur + Submit ──────────────────────────────── */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/30 text-red-700 dark:text-red-400"
            >
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">Impossible de valider</p>
                <p className="text-xs mt-0.5">{error}</p>
              </div>
            </motion.div>
          )}

          <div className="flex items-center justify-between p-4 bg-[var(--card)] rounded-2xl border border-[var(--border)]">
            <div>
              <p className="text-sm font-semibold text-[var(--text)]">
                {lignesValides}/{lignes.length} lots valides
                {montantTotal > 0 && ` · ${montantTotal.toLocaleString('fr-FR')} FCFA`}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Une fois validée, la réception ne peut plus être modifiée
              </p>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => router.push('/stock/receptions')}
                className="px-4 py-2 rounded-xl text-sm text-[var(--text-muted)] hover:bg-[var(--card-hover)] transition-colors"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending || lignesValides === 0}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 shadow-sm"
              >
                <Save size={14} />
                {createMutation.isPending ? 'Enregistrement…' : `Valider la réception (${lignesValides} lot${lignesValides > 1 ? 's' : ''})`}
              </button>
            </div>
          </div>

        </form>
      </div>
    </div>
  );
}
