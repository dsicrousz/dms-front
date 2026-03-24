'use client';

import { use } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils';
import {
  ArrowLeft, PackagePlus, Truck, Gift, Calendar, Package, Hash,
  CheckCircle2, XCircle, AlertTriangle, Info, FlaskConical,
  DollarSign, Box, TrendingDown, ChevronRight, Printer,
} from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────────────────────

interface LotDetail {
  id: number;
  medicamentId: number;
  medicament: {
    id: number;
    dci: string;
    nomCommercial: string | null;
    forme: string | null;
  };
  numeroLot: string | null;
  quantiteInitiale: number;
  quantiteActuelle: number;
  datePeremption: string | null;
  dateFabrication: string | null;
  prixAchatUnitaire: number | null;
  typeEntree: string;
  actif: boolean;
  notes: string | null;
  createdAt: string;
}

interface ReceptionDetail {
  id: number;
  type: 'ACHAT' | 'DON_RECU';
  statut: 'VALIDEE' | 'ANNULEE';
  fournisseur?: { id: number; nom: string } | null;
  donateur?: string | null;
  reference?: string | null;
  dateReception: string;
  montantTotal?: number | null;
  notes?: string | null;
  utilisateurId: number;
  lots: LotDetail[];
  createdAt: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
}

function formatDateShort(d: string) {
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatCFA(n?: number | null) {
  if (n == null) return '—';
  return n.toLocaleString('fr-FR') + ' FCFA';
}

function daysUntilExpiry(dateStr: string | null) {
  if (!dateStr) return null;
  const diff = Math.floor((new Date(dateStr).getTime() - Date.now()) / 86400000);
  return diff;
}

// ── Lot status badge ───────────────────────────────────────────────────────────

function LotStatusBadge({ lot }: { lot: LotDetail }) {
  if (!lot.actif) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--card-hover)] border border-[var(--border)] text-xs text-[var(--text-faint)]">
        <XCircle size={10} /> Épuisé
      </span>
    );
  }
  const days = lot.datePeremption ? daysUntilExpiry(lot.datePeremption) : null;
  if (days !== null && days < 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30 text-xs text-red-600 dark:text-red-400 font-semibold">
        <AlertTriangle size={10} /> Expiré
      </span>
    );
  }
  if (days !== null && days < 90) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/30 text-xs text-amber-600 dark:text-amber-400 font-semibold">
        <AlertTriangle size={10} /> Proche péremption
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/30 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
      <CheckCircle2 size={10} /> En stock
    </span>
  );
}

// ── Print ─────────────────────────────────────────────────────────────────────

function printBonReception(reception: ReceptionDetail) {
  const montantLigne = (lot: LotDetail) =>
    lot.prixAchatUnitaire ? (lot.prixAchatUnitaire * lot.quantiteInitiale).toLocaleString('fr-FR') + ' FCFA' : '—';
  const fmtD = (d: string | null) => d ? new Date(d).toLocaleDateString('fr-FR') : '—';

  const rows = reception.lots.map(lot => `
    <tr>
      <td>${lot.medicament.dci}${lot.medicament.nomCommercial ? '<br/><small>' + lot.medicament.nomCommercial + '</small>' : ''}</td>
      <td>${lot.numeroLot ?? '—'}</td>
      <td>${lot.quantiteInitiale}</td>
      <td>${lot.prixAchatUnitaire ? lot.prixAchatUnitaire.toLocaleString('fr-FR') + ' FCFA' : '—'}</td>
      <td>${montantLigne(lot)}</td>
      <td>${fmtD(lot.datePeremption)}</td>
    </tr>`).join('');

  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"/>
  <title>Bon de Réception #${reception.id}</title>
  <style>
    body { font-family: Arial, sans-serif; font-size: 12px; margin: 20px; color: #222; }
    h1 { font-size: 18px; margin-bottom: 4px; }
    .subtitle { color: #666; margin-bottom: 16px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
    .info-block { border: 1px solid #ddd; border-radius: 6px; padding: 10px; }
    .info-block h3 { font-size: 10px; text-transform: uppercase; color: #888; margin: 0 0 6px; letter-spacing: 0.05em; }
    .info-block p { margin: 2px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th { background: #f0f0f0; text-align: left; padding: 7px 8px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; }
    td { padding: 6px 8px; border-bottom: 1px solid #eee; font-size: 11px; vertical-align: top; }
    .total-row td { font-weight: bold; background: #f8f8f8; }
    .footer { margin-top: 24px; display: flex; justify-content: space-between; font-size: 10px; color: #999; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 10px; font-weight: bold; }
    .badge-ok { background: #d1fae5; color: #065f46; }
    .badge-err { background: #fee2e2; color: #991b1b; }
  </style></head><body>
  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px">
    <div>
      <h1>Bon de Réception #${reception.id}</h1>
      <p class="subtitle">${reception.type === 'ACHAT' ? 'Achat fournisseur' : 'Don reçu'} · ${fmtD(reception.dateReception)}</p>
    </div>
    <div>
      <span class="badge ${reception.statut === 'VALIDEE' ? 'badge-ok' : 'badge-err'}">${reception.statut}</span>
    </div>
  </div>
  <div class="grid">
    <div class="info-block">
      <h3>Fournisseur / Donateur</h3>
      <p><strong>${reception.fournisseur?.nom ?? reception.donateur ?? '—'}</strong></p>
    </div>
    <div class="info-block">
      <h3>Références</h3>
      <p>Réf. : ${reception.reference ?? '—'}</p>
      <p>Montant total : ${reception.montantTotal ? reception.montantTotal.toLocaleString('fr-FR') + ' FCFA' : '—'}</p>
    </div>
  </div>
  <table>
    <thead><tr>
      <th>Médicament</th><th>N° Lot</th><th>Qté</th><th>Prix unitaire</th><th>Montant</th><th>DLC</th>
    </tr></thead>
    <tbody>${rows}</tbody>
    <tfoot><tr class="total-row"><td colspan="4">TOTAL</td>
      <td colspan="2">${reception.montantTotal ? reception.montantTotal.toLocaleString('fr-FR') + ' FCFA' : '—'}</td>
    </tr></tfoot>
  </table>
  ${reception.notes ? '<p style="margin-top:12px;color:#555;"><strong>Notes :</strong> ' + reception.notes + '</p>' : ''}
  <div class="footer">
    <span>Imprimé le ${new Date().toLocaleDateString('fr-FR', { day:'2-digit', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit' })}</span>
    <span>DMS — Pharmacie universitaire CROUSZ</span>
  </div>
  </body></html>`;

  const w = window.open('', '_blank', 'width=900,height=700');
  if (!w) return;
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 400);
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function ReceptionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  const { data: reception, isLoading, isError } = useQuery<ReceptionDetail>({
    queryKey: ['reception', id],
    queryFn: async () => {
      const res = await api.get(`/receptions/${id}`);
      return res.data?.data ?? res.data;
    },
  });

  if (isLoading) return <PageSpinner />;

  if (isError || !reception) {
    return (
      <div className="flex flex-col h-full">
        <Header
          title="Réception introuvable"
          breadcrumbs={[{ label: 'Pharmacie' }, { label: 'Stock' }, { label: 'Réceptions', href: '/stock/receptions' }, { label: 'Détail' }]}
        />
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="text-center">
            <div className="w-14 h-14 rounded-2xl bg-red-100 dark:bg-red-950/30 flex items-center justify-center mx-auto mb-4">
              <XCircle size={24} className="text-red-500" />
            </div>
            <h2 className="text-base font-bold text-[var(--text)] mb-2">Réception introuvable</h2>
            <p className="text-sm text-[var(--text-muted)] mb-6">Cette réception n'existe pas ou a été supprimée.</p>
            <Link
              href="/stock/receptions"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--primary)] text-white text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              <ArrowLeft size={14} /> Retour aux réceptions
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Computed stats
  const totalLots = reception.lots.length;
  const totalUnites = reception.lots.reduce((s, l) => s + l.quantiteInitiale, 0);
  const stockRestant = reception.lots.reduce((s, l) => s + l.quantiteActuelle, 0);
  const lotsExpires = reception.lots.filter(l => {
    const d = daysUntilExpiry(l.datePeremption);
    return d !== null && d < 0;
  }).length;
  const lotsProches = reception.lots.filter(l => {
    const d = daysUntilExpiry(l.datePeremption);
    return d !== null && d >= 0 && d < 90;
  }).length;
  const source = reception.type === 'ACHAT'
    ? (reception.fournisseur?.nom ?? 'Fournisseur non renseigné')
    : (reception.donateur ?? 'Donateur anonyme');

  return (
    <div className="flex flex-col h-full">
      <Header
        title={`Réception #${reception.id}`}
        subtitle={`${formatDate(reception.dateReception)} · ${source}`}
        breadcrumbs={[
          { label: 'Pharmacie' },
          { label: 'Stock' },
          { label: 'Réceptions', href: '/stock/receptions' },
          { label: `#${reception.id}` },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() => printBonReception(reception)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border)] text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)] transition-all"
            >
              <Printer size={14} /> Imprimer BL
            </button>
            <Link
              href="/stock/receptions"
              className="flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border)] text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)] transition-all"
            >
              <ArrowLeft size={14} /> Retour
            </Link>
          </div>
        }
      />

      <div className="flex-1 overflow-auto p-6 lg:p-8 space-y-6">

        {/* ── Annulée warning ─────────────────────────────────────────── */}
        {reception.statut === 'ANNULEE' && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30"
          >
            <XCircle size={16} className="text-red-500 shrink-0 mt-0.5" />
            <p className="text-sm text-red-700 dark:text-red-300">
              <strong>Réception annulée.</strong> Cette réception a été marquée comme annulée. Les lots restent dans le stock jusqu'à leur utilisation.
            </p>
          </motion.div>
        )}

        {/* ── Header card ──────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card>
            <CardBody className="p-6">
              <div className="flex flex-col md:flex-row md:items-start gap-6">

                {/* Type icon + badge */}
                <div className="shrink-0">
                  <div className={cn(
                    'w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm',
                    reception.type === 'ACHAT'
                      ? 'bg-gradient-to-br from-emerald-500 to-teal-600'
                      : 'bg-gradient-to-br from-violet-500 to-purple-600'
                  )}>
                    {reception.type === 'ACHAT'
                      ? <Truck size={22} className="text-white" />
                      : <Gift size={22} className="text-white" />
                    }
                  </div>
                  <div className="mt-2 text-center">
                    <span className={cn(
                      'inline-block text-xs font-bold px-2 py-0.5 rounded-md',
                      reception.type === 'ACHAT'
                        ? 'bg-emerald-100 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                        : 'bg-violet-100 dark:bg-violet-950/30 text-violet-700 dark:text-violet-400'
                    )}>
                      {reception.type === 'ACHAT' ? 'Achat' : 'Don'}
                    </span>
                  </div>
                </div>

                {/* Main info */}
                <div className="flex-1 grid grid-cols-2 md:grid-cols-3 gap-x-8 gap-y-4">
                  <InfoRow
                    icon={<Calendar size={13} className="text-[var(--text-faint)]" />}
                    label="Date de réception"
                    value={formatDate(reception.dateReception)}
                  />
                  {reception.type === 'ACHAT' ? (
                    <InfoRow
                      icon={<Truck size={13} className="text-[var(--text-faint)]" />}
                      label="Fournisseur"
                      value={reception.fournisseur?.nom ?? '—'}
                    />
                  ) : (
                    <InfoRow
                      icon={<Gift size={13} className="text-[var(--text-faint)]" />}
                      label="Donateur"
                      value={reception.donateur ?? 'Anonyme'}
                    />
                  )}
                  <InfoRow
                    icon={<Hash size={13} className="text-[var(--text-faint)]" />}
                    label="Référence facture"
                    value={reception.reference
                      ? <span className="font-mono text-xs bg-[var(--card-hover)] px-2 py-0.5 rounded border border-[var(--border)]">{reception.reference}</span>
                      : '—'
                    }
                  />
                  <InfoRow
                    icon={<DollarSign size={13} className="text-[var(--text-faint)]" />}
                    label="Montant total"
                    value={formatCFA(reception.montantTotal)}
                  />
                  <InfoRow
                    icon={<Package size={13} className="text-[var(--text-faint)]" />}
                    label="Statut"
                    value={
                      reception.statut === 'VALIDEE' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 size={12} /> Validée
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[var(--text-faint)]">
                          <XCircle size={12} /> Annulée
                        </span>
                      )
                    }
                  />
                  {reception.notes && (
                    <div className="col-span-2 md:col-span-3">
                      <p className="text-xs text-[var(--text-faint)] mb-1">Notes</p>
                      <p className="text-sm text-[var(--text-muted)] bg-[var(--card-hover)] rounded-lg px-3 py-2 border border-[var(--border)] italic">
                        {reception.notes}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </CardBody>
          </Card>
        </motion.div>

        {/* ── KPI mini cards ───────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="grid grid-cols-2 md:grid-cols-4 gap-4"
        >
          <MiniKPI
            icon={<FlaskConical size={15} className="text-blue-600" />}
            bg="bg-blue-100 dark:bg-blue-950/30"
            value={totalLots}
            label="Lots réceptionnés"
          />
          <MiniKPI
            icon={<Box size={15} className="text-emerald-600" />}
            bg="bg-emerald-100 dark:bg-emerald-950/30"
            value={totalUnites}
            label="Unités reçues"
          />
          <MiniKPI
            icon={<TrendingDown size={15} className="text-cyan-600" />}
            bg="bg-cyan-100 dark:bg-cyan-950/30"
            value={stockRestant}
            label="Unités restantes"
            sub={totalUnites > 0 ? `${Math.round((stockRestant / totalUnites) * 100)}% du stock initial` : undefined}
          />
          {lotsExpires > 0 ? (
            <MiniKPI
              icon={<AlertTriangle size={15} className="text-red-500" />}
              bg="bg-red-100 dark:bg-red-950/30"
              value={lotsExpires}
              label="Lot(s) expiré(s)"
              valueClass="text-red-600 dark:text-red-400"
            />
          ) : lotsProches > 0 ? (
            <MiniKPI
              icon={<AlertTriangle size={15} className="text-amber-500" />}
              bg="bg-amber-100 dark:bg-amber-950/30"
              value={lotsProches}
              label="Proche péremption"
              valueClass="text-amber-600 dark:text-amber-400"
            />
          ) : (
            <MiniKPI
              icon={<CheckCircle2 size={15} className="text-emerald-600" />}
              bg="bg-emerald-100 dark:bg-emerald-950/30"
              value="OK"
              label="Péremptions"
              sub="Aucune alerte"
            />
          )}
        </motion.div>

        {/* ── Info banner ──────────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="flex items-start gap-3 p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/30"
        >
          <Info size={13} className="text-blue-500 shrink-0 mt-0.5" />
          <p className="text-xs text-blue-700/80 dark:text-blue-300/80 leading-relaxed">
            Chaque ligne correspond à un <strong>lot de médicament</strong> entré lors de cette réception.
            La quantité restante diminue au fur et à mesure des ventes ou sorties.
            Un lot épuisé est automatiquement désactivé mais reste visible pour la traçabilité.
          </p>
        </motion.div>

        {/* ── Lots table ───────────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
        >
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center text-white shadow-sm shrink-0">
                  <PackagePlus size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--text)]">Lots réceptionnés</h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {totalLots} lot{totalLots > 1 ? 's' : ''} · {totalUnites} unité{totalUnites > 1 ? 's' : ''} reçue{totalUnites > 1 ? 's' : ''}
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardBody className="p-0">
              {reception.lots.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <Package size={28} className="text-[var(--text-faint)] mx-auto mb-3" />
                  <p className="text-sm text-[var(--text-muted)]">Aucun lot enregistré pour cette réception.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
                        <th className="text-left px-5 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Médicament</th>
                        <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden md:table-cell">N° Lot</th>
                        <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                          <span title="Quantité reçue lors de cette réception">Reçu</span>
                        </th>
                        <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                          <span title="Quantité encore disponible en stock">Restant</span>
                        </th>
                        <th className="text-left px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden lg:table-cell">Péremption</th>
                        <th className="text-right px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden lg:table-cell">Prix achat</th>
                        <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">État</th>
                        <th className="px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {reception.lots.map((lot, i) => {
                        const expiryDays = daysUntilExpiry(lot.datePeremption);
                        const isExpired = expiryDays !== null && expiryDays < 0;
                        const isNearExpiry = expiryDays !== null && expiryDays >= 0 && expiryDays < 90;
                        const consumed = lot.quantiteInitiale - lot.quantiteActuelle;
                        const pct = lot.quantiteInitiale > 0
                          ? Math.round((lot.quantiteActuelle / lot.quantiteInitiale) * 100)
                          : 0;

                        return (
                          <motion.tr
                            key={lot.id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: i * 0.02 }}
                            className={cn(
                              'hover:bg-[var(--card-hover)] transition-colors group',
                              !lot.actif && 'opacity-60'
                            )}
                          >
                            {/* Médicament */}
                            <td className="px-5 py-3.5">
                              <div>
                                <p className="text-sm font-semibold text-[var(--text)]">
                                  {lot.medicament.dci}
                                </p>
                                {lot.medicament.nomCommercial && (
                                  <p className="text-xs text-[var(--text-muted)]">{lot.medicament.nomCommercial}</p>
                                )}
                                {lot.medicament.forme && (
                                  <span className="inline-block text-[10px] bg-[var(--card-hover)] border border-[var(--border)] text-[var(--text-faint)] px-1.5 py-0.5 rounded mt-0.5">
                                    {lot.medicament.forme}
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* N° Lot */}
                            <td className="px-4 py-3.5 hidden md:table-cell">
                              {lot.numeroLot ? (
                                <span className="font-mono text-xs bg-[var(--card-hover)] px-2 py-0.5 rounded border border-[var(--border)] text-[var(--text-muted)]">
                                  {lot.numeroLot}
                                </span>
                              ) : (
                                <span className="text-xs text-[var(--text-faint)]">—</span>
                              )}
                            </td>

                            {/* Reçu */}
                            <td className="px-4 py-3.5 text-center">
                              <span className="text-sm font-bold text-[var(--text)] tabular-nums">
                                {lot.quantiteInitiale}
                              </span>
                            </td>

                            {/* Restant */}
                            <td className="px-4 py-3.5 text-center">
                              <div className="flex flex-col items-center gap-1">
                                <span className={cn(
                                  'text-sm font-bold tabular-nums',
                                  lot.quantiteActuelle === 0 ? 'text-[var(--text-faint)]' : 'text-[var(--text)]'
                                )}>
                                  {lot.quantiteActuelle}
                                </span>
                                {consumed > 0 && (
                                  <div className="w-16 h-1 rounded-full bg-[var(--border)] overflow-hidden">
                                    <div
                                      className={cn(
                                        'h-full rounded-full transition-all',
                                        pct > 50 ? 'bg-emerald-500' : pct > 20 ? 'bg-amber-500' : 'bg-red-500'
                                      )}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                )}
                              </div>
                            </td>

                            {/* Péremption */}
                            <td className="px-4 py-3.5 hidden lg:table-cell">
                              {lot.datePeremption ? (
                                <div>
                                  <p className={cn(
                                    'text-xs font-medium',
                                    isExpired ? 'text-red-600 dark:text-red-400' :
                                    isNearExpiry ? 'text-amber-600 dark:text-amber-400' :
                                    'text-[var(--text-muted)]'
                                  )}>
                                    {formatDateShort(lot.datePeremption)}
                                  </p>
                                  {expiryDays !== null && (
                                    <p className={cn(
                                      'text-[10px] mt-0.5',
                                      isExpired ? 'text-red-500' : isNearExpiry ? 'text-amber-500' : 'text-[var(--text-faint)]'
                                    )}>
                                      {isExpired
                                        ? `Expiré il y a ${Math.abs(expiryDays)} j`
                                        : expiryDays === 0 ? "Expire aujourd'hui"
                                        : `Dans ${expiryDays} jours`}
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <span className="text-xs text-[var(--text-faint)]">—</span>
                              )}
                            </td>

                            {/* Prix achat */}
                            <td className="px-4 py-3.5 text-right hidden lg:table-cell">
                              <span className="text-xs font-mono text-[var(--text-muted)]">
                                {formatCFA(lot.prixAchatUnitaire)}
                              </span>
                            </td>

                            {/* État */}
                            <td className="px-4 py-3.5 text-center">
                              <LotStatusBadge lot={lot} />
                            </td>

                            {/* Action */}
                            <td className="px-4 py-3.5 text-right">
                              <Link
                                href={`/stock/mouvements?lotId=${lot.id}`}
                                className="inline-flex items-center gap-1 text-[10px] font-medium text-[var(--text-faint)] hover:text-[var(--primary)] transition-colors opacity-0 group-hover:opacity-100"
                                title="Voir les mouvements de ce lot"
                              >
                                Mouvements <ChevronRight size={10} />
                              </Link>
                            </td>
                          </motion.tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardBody>
          </Card>
        </motion.div>

      </div>
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-1 mb-1">
        {icon}
        <p className="text-xs text-[var(--text-faint)]">{label}</p>
      </div>
      <p className="text-sm font-semibold text-[var(--text)]">{value}</p>
    </div>
  );
}

function MiniKPI({
  icon,
  bg,
  value,
  label,
  sub,
  valueClass,
}: {
  icon: React.ReactNode;
  bg: string;
  value: number | string;
  label: string;
  sub?: string;
  valueClass?: string;
}) {
  return (
    <Card>
      <div className="p-4">
        <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center mb-3', bg)}>
          {icon}
        </div>
        <p className={cn('text-2xl font-black tabular-nums', valueClass ?? 'text-[var(--text)]')}>{value}</p>
        <p className="text-xs font-medium text-[var(--text-muted)] mt-0.5">{label}</p>
        {sub && <p className="text-[10px] text-[var(--text-faint)] mt-0.5">{sub}</p>}
      </div>
    </Card>
  );
}
