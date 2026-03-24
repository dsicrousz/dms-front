'use client';

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { api, getErrorMessage } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { SearchInput } from '@/components/ui/SearchInput';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import {
  ShoppingCart, Plus, X, ChevronLeft, ChevronRight,
  CreditCard, Package, Trash2, ClipboardList,
  AlertTriangle, CheckCircle2, XCircle, Clock,
  Receipt, Banknote, Pill, Printer, Search, FileText,
  Link2, Link2Off, Users,
} from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────────────────────

type StatutVente = 'EN_ATTENTE_PAIEMENT' | 'PAYEE' | 'DELIVREE' | 'ANNULEE';
type ModePaiement = 'ESPECES' | 'MOBILE_MONEY' | 'VIREMENT' | 'AUTRE';

interface VenteLigne {
  id: number;
  medicamentId?: number;
  medicament: string;
  quantite: number;
  prixUnitaire: number;
  montantLigne: number;
}

interface Vente {
  id: number;
  numero: string;
  statut: StatutVente;
  patientId?: number;
  prescriptionId?: number;
  montantTotal: number;
  montantPaye?: number;
  modePaiement?: ModePaiement;
  remise: number;
  dateVente: string;
  datePaiement?: string;
  dateDelivraison?: string;
  notes?: string;
  lignes: VenteLigne[];
  _count?: { lignes: number };
}

interface MedicamentOption {
  id: number;
  dci: string;
  nomCommercial?: string;
  prixVente?: number;
  stockActuel: number;
}

interface PrescriptionDetail {
  id: number;
  numero: string;
  statut: string;
  estUrgente: boolean;
  datePrescription: string;
  dateExpiration?: string;
  notes?: string;
  consultation?: {
    dossier?: {
      ncs?: string;
      prenomEtudiant?: string;
      nomEtudiant?: string;
      patient?: { nom: string; prenom: string };
    };
  };
  lignes: {
    medicament: string;
    dosage?: string;
    posologie?: string;
    duree?: number;
    quantite?: number;
  }[];
}

interface CreateVenteForm {
  patientId?: number;
  prescriptionId?: number;
  remise: number;
  notes?: string;
  lignes: { medicamentId?: number; medicament: string; quantite: number; prixUnitaire: number }[];
}

interface PayerForm {
  modePaiement: ModePaiement;
  montantPaye: number;
  notes?: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function formatDate(d?: string | null) {
  if (!d) return '—';
  return new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatCFA(n: number) {
  return n.toLocaleString('fr-FR') + ' FCFA';
}

const STATUT_CONFIG: Record<StatutVente, { label: string; variant: 'warning' | 'default' | 'success' | 'danger' }> = {
  EN_ATTENTE_PAIEMENT: { label: 'En attente paiement', variant: 'warning' },
  PAYEE:               { label: 'Payée — en attente livraison', variant: 'default' },
  DELIVREE:            { label: 'Livrée', variant: 'success' },
  ANNULEE:             { label: 'Annulée', variant: 'danger' },
};

const MODE_LABELS: Record<ModePaiement, string> = {
  ESPECES: 'Espèces', MOBILE_MONEY: 'Mobile Money', VIREMENT: 'Virement', AUTRE: 'Autre',
};

const STATUT_GRADIENT: Record<StatutVente, string> = {
  EN_ATTENTE_PAIEMENT: 'from-amber-500 to-orange-600',
  PAYEE:               'from-blue-500 to-cyan-600',
  DELIVREE:            'from-emerald-500 to-teal-600',
  ANNULEE:             'from-red-500 to-rose-600',
};

const STATUT_ICON: Record<StatutVente, React.ElementType> = {
  EN_ATTENTE_PAIEMENT: Clock,
  PAYEE:               CreditCard,
  DELIVREE:            CheckCircle2,
  ANNULEE:             XCircle,
};

// ── Print helpers ─────────────────────────────────────────────────────────────

function printFacture(vente: Vente) {
  const date = new Date(vente.dateVente).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' } as any);
  const lignesHtml = vente.lignes.map((l, i) => `
    <tr>
      <td>${i + 1}</td>
      <td><strong>${l.medicament}</strong></td>
      <td style="text-align:center">${l.quantite}</td>
      <td style="text-align:right">${l.prixUnitaire.toLocaleString('fr-FR')} FCFA</td>
      <td style="text-align:right"><strong>${l.montantLigne.toLocaleString('fr-FR')} FCFA</strong></td>
    </tr>`).join('');

  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
<title>Facture ${vente.numero}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Arial,sans-serif;font-size:13px;color:#1a1a2e;background:#fff;padding:28px 36px}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px double #1a3c5e;padding-bottom:16px;margin-bottom:20px}
.org-name{font-size:18px;font-weight:bold;color:#1a3c5e}.org-sub{font-size:11px;color:#555;line-height:1.6}
.doc-label{font-size:10px;color:#888;text-transform:uppercase;letter-spacing:1px}
.doc-num{font-size:20px;font-weight:900;color:#1a3c5e;font-family:monospace}
.meta{display:flex;gap:28px;margin-bottom:18px;font-size:12px}
.meta-item label{font-size:10px;color:#888;text-transform:uppercase;letter-spacing:.5px;display:block}
.meta-item span{font-weight:bold;color:#1a1a2e}
.tag{display:inline-block;padding:2px 10px;border-radius:4px;font-size:10px;font-weight:bold}
.tag-wait{background:#fff7ed;color:#c2410c;border:1px solid #fed7aa}
.tag-paid{background:#f0fdf4;color:#15803d;border:1px solid #bbf7d0}
.tag-done{background:#ecfdf5;color:#065f46;border:1px solid #6ee7b7}
table{width:100%;border-collapse:collapse;margin-top:12px}
thead tr{background:#1a3c5e;color:#fff}
th{padding:8px 12px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.5px}
tbody tr{border-bottom:1px solid #e5e7eb}
tbody tr:nth-child(even){background:#f9fafb}
td{padding:8px 12px}
.total-row{border-top:2px solid #1a3c5e;font-weight:bold}
.grand-total{font-size:16px;color:#1a3c5e;font-weight:900}
.footer{margin-top:32px;border-top:1px solid #ccc;padding-top:16px;display:flex;justify-content:space-between}
.sig{width:200px;text-align:center}
.sig-line{border-bottom:1px solid #333;height:40px;margin:8px 0}
.sig p{font-size:10px;color:#888}
.actions{margin-bottom:20px;display:flex;gap:12px}
.btn{padding:8px 20px;border:none;border-radius:6px;cursor:pointer;font-size:13px;font-weight:bold}
.btn-print{background:#1a3c5e;color:#fff}.btn-close{background:#f1f5f9;color:#333;border:1px solid #ccc}
@media print{.actions{display:none!important}}
</style></head><body>
<div class="actions">
  <button class="btn btn-print" onclick="window.print()">🖨 Imprimer la facture</button>
  <button class="btn btn-close" onclick="window.close()">✕ Fermer</button>
</div>
<div class="header">
  <div>
    <div class="org-name">CROUSZ</div>
    <div class="org-sub">Centre de Santé Universitaire<br>Université Assane Seck de Ziguinchor<br>Service Pharmacie</div>
  </div>
  <div style="text-align:right">
    <div class="doc-label">Facture de vente</div>
    <div class="doc-num">${vente.numero}</div>
    ${vente.prescriptionId ? `<div style="font-size:11px;color:#666;margin-top:4px">Ordonnance liée : #${vente.prescriptionId}</div>` : ''}
  </div>
</div>
<div class="meta">
  <div class="meta-item"><label>Date</label><span>${date}</span></div>
  <div class="meta-item"><label>Statut</label><span class="tag ${vente.statut === 'EN_ATTENTE_PAIEMENT' ? 'tag-wait' : vente.statut === 'PAYEE' ? 'tag-paid' : 'tag-done'}">${STATUT_CONFIG[vente.statut].label}</span></div>
  ${vente.modePaiement ? `<div class="meta-item"><label>Paiement</label><span>${MODE_LABELS[vente.modePaiement]}</span></div>` : ''}
</div>
<table>
  <thead><tr><th>#</th><th>Médicament</th><th style="text-align:center">Qté</th><th style="text-align:right">Prix unit.</th><th style="text-align:right">Total</th></tr></thead>
  <tbody>
    ${lignesHtml}
    ${vente.remise > 0 ? `<tr><td colspan="4" style="text-align:right;color:#888">Remise</td><td style="text-align:right;color:#dc2626">- ${vente.remise.toLocaleString('fr-FR')} FCFA</td></tr>` : ''}
    <tr class="total-row"><td colspan="4" style="text-align:right">TOTAL À PAYER</td><td style="text-align:right" class="grand-total">${formatCFA(vente.montantTotal)}</td></tr>
  </tbody>
</table>
${vente.notes ? `<div style="margin-top:16px;padding:10px 14px;background:#fffbeb;border:1px solid #f59e0b;border-radius:6px;font-size:12px;color:#92400e"><strong>Notes :</strong> ${vente.notes}</div>` : ''}
<div class="footer">
  <div style="font-size:11px;color:#888"><p>Cette facture est valide comme justificatif de vente.</p><p style="margin-top:4px">CROUSZ — Service Pharmacie</p></div>
  <div class="sig"><p>Signature du vendeur</p><div class="sig-line"></div><p style="font-size:10px;color:#888">Cachet & signature</p></div>
</div>
<script>window.onload=function(){setTimeout(function(){window.print()},400)}</script>
</body></html>`;
  const w = window.open('', '_blank', 'width=820,height=900,scrollbars=yes');
  if (!w) return;
  w.document.write(html);
  w.document.close();
}

function printRecu(vente: Vente) {
  if (!vente.montantPaye) return;
  const dateP = vente.datePaiement
    ? new Date(vente.datePaiement).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' } as any)
    : '—';
  const monnaie = vente.montantPaye - vente.montantTotal;

  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
<title>Reçu ${vente.numero}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Arial,sans-serif;font-size:13px;color:#1a1a2e;background:#fff;padding:24px;max-width:400px;margin:0 auto}
.header{text-align:center;border-bottom:2px dashed #1a3c5e;padding-bottom:16px;margin-bottom:16px}
.org-name{font-size:20px;font-weight:900;color:#1a3c5e;letter-spacing:1px}
.org-sub{font-size:10px;color:#666;margin-top:2px}
.doc-title{font-size:13px;font-weight:bold;text-transform:uppercase;letter-spacing:2px;margin-top:12px;background:#1a3c5e;color:#fff;padding:4px 12px;border-radius:4px;display:inline-block}
.num{font-family:monospace;font-size:11px;color:#888;margin-top:6px}
.paid-stamp{text-align:center;margin:20px 0;border:3px solid #15803d;border-radius:8px;padding:10px;color:#15803d}
.paid-stamp .amount{font-size:28px;font-weight:900}
.paid-stamp .label{font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#666}
.row{display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px dotted #e5e7eb;font-size:12px}
.row .key{color:#666}.row .val{font-weight:bold}
.section-title{font-size:10px;font-weight:bold;text-transform:uppercase;letter-spacing:.5px;color:#888;margin:12px 0 6px}
.articles{background:#f9fafb;border-radius:6px;padding:8px;margin:8px 0;font-size:12px}
.article{display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px dotted #e5e7eb}
.article:last-child{border-bottom:none;font-weight:bold}
.footer{text-align:center;margin-top:20px;padding-top:14px;border-top:2px dashed #ccc;font-size:10px;color:#888;line-height:1.8}
.actions{margin-bottom:16px;display:flex;gap:10px;justify-content:center}
.btn{padding:8px 18px;border:none;border-radius:6px;cursor:pointer;font-size:12px;font-weight:bold}
.btn-print{background:#1a3c5e;color:#fff}.btn-close{background:#f1f5f9;color:#333;border:1px solid #ccc}
@media print{.actions{display:none!important}body{max-width:100%}}
</style></head><body>
<div class="actions">
  <button class="btn btn-print" onclick="window.print()">🖨 Imprimer le reçu</button>
  <button class="btn btn-close" onclick="window.close()">✕ Fermer</button>
</div>
<div class="header">
  <div class="org-name">CROUSZ</div>
  <div class="org-sub">Pharmacie Universitaire — Ziguinchor</div>
  <div class="doc-title">Reçu de paiement</div>
  <div class="num">${vente.numero}</div>
</div>

<div class="paid-stamp">
  <div class="label">Montant encaissé</div>
  <div class="amount">${formatCFA(vente.montantPaye)}</div>
  <div class="label" style="margin-top:4px">${vente.modePaiement ? MODE_LABELS[vente.modePaiement] : ''} — ${dateP}</div>
</div>

<div class="section-title">Détails du paiement</div>
<div class="row"><span class="key">N° facture</span><span class="val" style="font-family:monospace">${vente.numero}</span></div>
<div class="row"><span class="key">Total facture</span><span class="val">${formatCFA(vente.montantTotal)}</span></div>
${vente.remise > 0 ? `<div class="row"><span class="key">Remise</span><span class="val" style="color:#15803d">- ${formatCFA(vente.remise)}</span></div>` : ''}
<div class="row"><span class="key">Mode de paiement</span><span class="val">${vente.modePaiement ? MODE_LABELS[vente.modePaiement] : '—'}</span></div>
<div class="row"><span class="key">Montant reçu</span><span class="val">${formatCFA(vente.montantPaye)}</span></div>
${monnaie > 0 ? `<div class="row"><span class="key">Monnaie rendue</span><span class="val" style="color:#1a3c5e">${formatCFA(monnaie)}</span></div>` : ''}

<div class="section-title">Articles (${vente.lignes.length})</div>
<div class="articles">
  ${vente.lignes.map(l => `<div class="article"><span>${l.medicament} × ${l.quantite}</span><span>${formatCFA(l.montantLigne)}</span></div>`).join('')}
  <div class="article"><span><strong>Total</strong></span><span><strong>${formatCFA(vente.montantTotal)}</strong></span></div>
</div>

<div class="footer">
  <p>Merci de votre confiance.</p>
  <p>CROUSZ — Service Pharmacie, Ziguinchor</p>
  <p style="margin-top:6px;font-family:monospace;font-size:9px">Réf: ${vente.numero} | ${new Date().toLocaleDateString('fr-FR')}</p>
</div>
<script>window.onload=function(){setTimeout(function(){window.print()},400)}</script>
</body></html>`;
  const w = window.open('', '_blank', 'width=440,height=750,scrollbars=yes');
  if (!w) return;
  w.document.write(html);
  w.document.close();
}

// ── Drawer: détail vente ───────────────────────────────────────────────────────

function VenteDetailDrawer({
  vente,
  onClose,
  onPayer,
  onLivrer,
  onAnnuler,
  userRole,
}: {
  vente: Vente;
  onClose: () => void;
  onPayer: (v: Vente) => void;
  onLivrer: (id: number) => void;
  onAnnuler: (id: number) => void;
  userRole: string | null;
}) {
  const isVendeur  = ['VENDEUR', 'SUPER_ADMIN', 'ADMIN', 'PHARMACIEN'].includes(userRole ?? '');
  const isCaissier = ['CAISSIER', 'SUPER_ADMIN', 'ADMIN', 'PHARMACIEN'].includes(userRole ?? '');
  const StatIcon = STATUT_ICON[vente.statut];
  const canPrintRecu = (vente.statut === 'PAYEE' || vente.statut === 'DELIVREE') && vente.montantPaye != null;

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40" onClick={onClose} />
      <motion.div
        initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="fixed right-0 top-0 h-full w-full max-w-lg bg-[var(--card)] border-l border-[var(--border)] z-50 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header gradient */}
        <div className={cn('h-20 bg-gradient-to-r relative shrink-0', STATUT_GRADIENT[vente.statut])}>
          <div className="absolute -bottom-6 left-6">
            <div className={cn('w-12 h-12 rounded-2xl bg-gradient-to-br flex items-center justify-center text-white shadow-xl border-4 border-[var(--card)]', STATUT_GRADIENT[vente.statut])}>
              <StatIcon size={20} />
            </div>
          </div>
          <div className="absolute top-3 right-3 flex items-center gap-2">
            <button onClick={() => printFacture(vente)} className="flex items-center gap-1.5 text-xs font-semibold text-white/90 bg-white/20 backdrop-blur-sm hover:bg-white/30 transition-colors px-3 py-1.5 rounded-lg" title="Imprimer la facture">
              <FileText size={13} /> Facture
            </button>
            {canPrintRecu && (
              <button onClick={() => printRecu(vente)} className="flex items-center gap-1.5 text-xs font-semibold text-white/90 bg-white/20 backdrop-blur-sm hover:bg-white/30 transition-colors px-3 py-1.5 rounded-lg" title="Imprimer le reçu">
                <Printer size={13} /> Reçu
              </button>
            )}
            <button onClick={onClose} className="w-8 h-8 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/30 transition-colors">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="pt-10 px-6 pb-4 border-b border-[var(--border)]">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black text-[var(--text)] font-mono">{vente.numero}</h2>
              <Badge variant={STATUT_CONFIG[vente.statut].variant} className="mt-1">{STATUT_CONFIG[vente.statut].label}</Badge>
              {vente.prescriptionId && (
                <p className="text-xs text-[var(--primary)] mt-1 flex items-center gap-1"><Link2 size={10} /> Ordonnance #{vente.prescriptionId}</p>
              )}
            </div>
            <div className="text-right">
              <p className="text-xl font-black text-[var(--text)]">{formatCFA(vente.montantTotal)}</p>
              {vente.remise > 0 && <p className="text-[10px] text-[var(--text-faint)]">Remise: {formatCFA(vente.remise)}</p>}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Workflow steps */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] dark:bg-[var(--card-hover)] p-4">
            <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-3">Progression du workflow</p>
            <div className="relative">
              <div className="flex items-center">
                {([
                  { key: 'EN_ATTENTE_PAIEMENT', label: '① Facture\n(Vendeur)', icon: FileText },
                  { key: 'PAYEE',               label: '② Encaissement\n(Caissier)', icon: CreditCard },
                  { key: 'DELIVREE',             label: '③ Livraison\n(Vendeur)', icon: Package },
                ] as { key: StatutVente; label: string; icon: React.ElementType }[]).map((step, i) => {
                  const order: StatutVente[] = ['EN_ATTENTE_PAIEMENT', 'PAYEE', 'DELIVREE'];
                  const currentIdx = order.indexOf(vente.statut);
                  const stepIdx = order.indexOf(step.key);
                  const done   = vente.statut !== 'ANNULEE' && stepIdx < currentIdx;
                  const active = vente.statut === step.key;
                  const StepIcon = step.icon;
                  return (
                    <div key={step.key} className="flex items-center flex-1">
                      <div className="flex flex-col items-center">
                        <div className={cn(
                          'w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all',
                          active ? 'border-[var(--primary)] bg-[var(--primary)] text-white shadow-md' :
                          done   ? 'border-emerald-500 bg-emerald-500 text-white' :
                                   'border-[var(--border)] bg-[var(--card)] text-[var(--text-faint)]',
                        )}>
                          {done ? <CheckCircle2 size={16} /> : <StepIcon size={14} />}
                        </div>
                        <p className="text-[9px] text-center text-[var(--text-faint)] mt-1 whitespace-pre leading-tight max-w-[60px]">{step.label}</p>
                      </div>
                      {i < 2 && <div className={cn('flex-1 h-0.5 mb-4 rounded-full mx-1', done ? 'bg-emerald-500' : 'bg-[var(--border)]')} />}
                    </div>
                  );
                })}
              </div>
            </div>
            {vente.statut === 'ANNULEE' && (
              <p className="text-xs text-red-500 font-semibold text-center mt-2 flex items-center justify-center gap-1"><XCircle size={12} /> Vente annulée</p>
            )}
          </div>

          {/* Paiement info */}
          {vente.montantPaye != null && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50 dark:bg-emerald-950/20 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold uppercase tracking-wider">Encaissé</p>
                  <p className="text-lg font-black text-emerald-600 dark:text-emerald-400">{formatCFA(vente.montantPaye)}</p>
                  {vente.montantPaye > vente.montantTotal && (
                    <p className="text-xs text-emerald-500 mt-0.5">Monnaie rendue: {formatCFA(vente.montantPaye - vente.montantTotal)}</p>
                  )}
                </div>
                {vente.modePaiement && (
                  <span className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400">
                    {MODE_LABELS[vente.modePaiement]}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Dates */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Chronologie</p>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center gap-2"><span className="text-[var(--text-faint)] w-24">Facture créée</span><span className="text-[var(--text)]">{formatDate(vente.dateVente)}</span></div>
              {vente.datePaiement && <div className="flex items-center gap-2"><span className="text-[var(--text-faint)] w-24">Paiement reçu</span><span className="text-[var(--text)]">{formatDate(vente.datePaiement)}</span></div>}
              {vente.dateDelivraison && <div className="flex items-center gap-2"><span className="text-[var(--text-faint)] w-24">Médicaments livrés</span><span className="text-[var(--text)]">{formatDate(vente.dateDelivraison)}</span></div>}
            </div>
          </div>

          {/* Lignes */}
          <div>
            <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-2">Articles ({vente.lignes.length})</p>
            <div className="space-y-2">
              {vente.lignes.map((l) => (
                <div key={l.id} className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] dark:bg-[var(--card-hover)] px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/30 text-blue-500 border border-blue-200 dark:border-blue-800/40 flex items-center justify-center shrink-0"><Pill size={13} /></div>
                    <div>
                      <p className="text-sm font-semibold text-[var(--text)]">{l.medicament}</p>
                      <p className="text-xs text-[var(--text-muted)]">{l.quantite} × {formatCFA(l.prixUnitaire)}</p>
                    </div>
                  </div>
                  <p className="text-sm font-bold text-[var(--text)]">{formatCFA(l.montantLigne)}</p>
                </div>
              ))}
              {/* Total */}
              <div className="flex items-center justify-between rounded-xl border-2 border-[var(--primary)]/30 bg-[var(--primary-bg)] px-4 py-3">
                <span className="text-sm font-bold text-[var(--text-muted)]">Total</span>
                <span className="text-base font-black text-[var(--primary)]">{formatCFA(vente.montantTotal)}</span>
              </div>
            </div>
          </div>

          {vente.notes && (
            <div className="space-y-1">
              <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Notes</p>
              <p className="text-sm text-[var(--text-muted)]">{vente.notes}</p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="shrink-0 px-6 py-4 border-t border-[var(--border)] space-y-2">
          {vente.statut === 'EN_ATTENTE_PAIEMENT' && isCaissier && (
            <Button className="w-full" onClick={() => onPayer(vente)}>
              <CreditCard size={14} /> Enregistrer le paiement
            </Button>
          )}
          {vente.statut === 'PAYEE' && isVendeur && (
            <Button className="w-full" onClick={() => onLivrer(vente.id)}>
              <Package size={14} /> Confirmer la livraison des médicaments
            </Button>
          )}
          {vente.statut !== 'DELIVREE' && vente.statut !== 'ANNULEE' && (
            <Button variant="secondary" className="w-full !text-red-600 dark:!text-red-400 !border-red-200 dark:!border-red-800/40 hover:!bg-red-50 dark:hover:!bg-red-950/20" onClick={() => onAnnuler(vente.id)}>
              <XCircle size={14} /> Annuler la vente
            </Button>
          )}
        </div>
      </motion.div>
    </>
  );
}

// ── OrdonnanceSelector ────────────────────────────────────────────────────────

function OrdonnanceSelector({
  selected,
  onSelect,
  onImport,
}: {
  selected: PrescriptionDetail | null;
  onSelect: (p: PrescriptionDetail | null) => void;
  onImport: () => void;
}) {
  const [mode, setMode] = useState<'choose' | 'interne' | 'externe'>('choose');
  const [ncsQuery, setNcsQuery] = useState('');

  const { data: prescriptionsData, isFetching } = useQuery<PrescriptionDetail[]>({
    queryKey: ['prescriptions-vente-list', ncsQuery],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: '10' });
      if (ncsQuery.trim().length >= 3) params.set('ncs', ncsQuery.trim());
      const res = await api.get(`/prescriptions?${params}`);
      const d = res.data?.data ?? res.data;
      return Array.isArray(d) ? d : (d?.data ?? []);
    },
    enabled: mode === 'interne' && !selected,
    staleTime: 30_000,
  });

  const prescriptions = prescriptionsData ?? [];

  const getPatientName = (p: PrescriptionDetail) => {
    const d = p.consultation?.dossier;
    if (!d) return null;
    if (d.prenomEtudiant) return `${d.prenomEtudiant} ${d.nomEtudiant ?? ''}`.trim();
    if (d.patient) return `${d.patient.prenom} ${d.patient.nom}`;
    return null;
  };

  const inputCls = 'w-full pl-9 pr-4 py-2.5 text-sm rounded-xl bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)] text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/50 hover:border-[var(--border-hover)] transition-all';

  // ── Ordonnance sélectionnée ────────────────────────────────────────────────
  if (selected) {
    const name = getPatientName(selected);
    const ncs = selected.consultation?.dossier?.ncs;
    return (
      <div className="rounded-xl border-2 border-blue-400/50 dark:border-blue-600/40 bg-blue-50 dark:bg-blue-950/20 p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500 flex items-center justify-center text-white shrink-0">
              <FileText size={16} />
            </div>
            <div>
              <p className="text-xs font-bold text-blue-500 uppercase tracking-wider mb-0.5">Ordonnance interne liée</p>
              <p className="text-sm font-bold text-[var(--text)] font-mono">{selected.numero}</p>
              {name && <p className="text-xs text-[var(--text-muted)]">{name}{ncs ? ` · ${ncs}` : ''}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={() => { onSelect(null); setMode('choose'); }}
            className="p-1.5 rounded-lg text-[var(--text-faint)] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors shrink-0"
          >
            <X size={15} />
          </button>
        </div>
        <div className="flex items-center justify-between pt-1 border-t border-blue-200 dark:border-blue-800/40">
          <p className="text-xs text-blue-600/80 dark:text-blue-400/70">
            {selected.lignes.length} médicament{selected.lignes.length > 1 ? 's' : ''} prescrit{selected.lignes.length > 1 ? 's' : ''}
            {selected.estUrgente && <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] bg-red-100 dark:bg-red-950/30 text-red-600 dark:text-red-400 font-bold">URGENTE</span>}
          </p>
          <button
            type="button"
            onClick={onImport}
            className="flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
          >
            <Pill size={12} /> Importer les médicaments
          </button>
        </div>
      </div>
    );
  }

  // ── Choix du mode ──────────────────────────────────────────────────────────
  if (mode === 'choose') {
    return (
      <div className="space-y-2">
        <p className="text-xs text-[var(--text-muted)] pb-1">Sélectionner le type de vente :</p>

        <button
          type="button"
          onClick={() => setMode('interne')}
          className="w-full flex items-start gap-3 p-4 rounded-xl border-2 border-blue-200 dark:border-blue-800/40 bg-blue-50 dark:bg-blue-950/20 hover:border-blue-400 dark:hover:border-blue-600 transition-all text-left"
        >
          <div className="w-9 h-9 rounded-xl bg-blue-500 flex items-center justify-center text-white shrink-0 mt-0.5">
            <FileText size={16} />
          </div>
          <div>
            <p className="text-sm font-bold text-blue-700 dark:text-blue-300">Ordonnance interne</p>
            <p className="text-xs text-blue-600/70 dark:text-blue-400/70 mt-0.5">Ordonnance émise dans ce système — rechercher par NCS de l'étudiant</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => { setMode('externe'); onSelect(null); }}
          className="w-full flex items-start gap-3 p-4 rounded-xl border-2 border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-950/20 hover:border-amber-400 dark:hover:border-amber-600 transition-all text-left"
        >
          <div className="w-9 h-9 rounded-xl bg-amber-500 flex items-center justify-center text-white shrink-0 mt-0.5">
            <ClipboardList size={16} />
          </div>
          <div>
            <p className="text-sm font-bold text-amber-700 dark:text-amber-300">Ordonnance externe</p>
            <p className="text-xs text-amber-600/70 dark:text-amber-400/70 mt-0.5">Ordonnance papier d'un médecin extérieur — saisie manuelle des médicaments</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => { setMode('externe'); onSelect(null); }}
          className="w-full flex items-center gap-3 p-3 rounded-xl border border-[var(--border)] hover:border-[var(--border-hover)] hover:bg-[var(--card-hover)] transition-all text-left"
        >
          <ShoppingCart size={14} className="text-[var(--text-faint)] shrink-0" />
          <p className="text-xs text-[var(--text-muted)]">Vente libre — sans ordonnance</p>
        </button>
      </div>
    );
  }

  // ── Mode externe ───────────────────────────────────────────────────────────
  if (mode === 'externe') {
    return (
      <div className="rounded-xl border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-950/20 p-4">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <ClipboardList size={14} className="text-amber-600 dark:text-amber-400" />
            <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">Ordonnance externe / Vente libre</p>
          </div>
          <button type="button" onClick={() => setMode('choose')} className="text-xs text-[var(--text-faint)] hover:text-[var(--text-muted)] underline">Changer</button>
        </div>
        <p className="text-xs text-amber-600/80 dark:text-amber-400/70">Saisir les médicaments manuellement dans la section Articles ci-dessous.</p>
      </div>
    );
  }

  // ── Mode interne — liste des prescriptions ─────────────────────────────────
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-[var(--text-muted)]">Ordonnances internes</p>
        <button type="button" onClick={() => setMode('choose')} className="text-xs text-[var(--text-faint)] hover:text-[var(--text-muted)] underline">Changer</button>
      </div>

      {/* NCS search */}
      <div className="relative">
        <Users size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-faint)] pointer-events-none" />
        <input
          type="text"
          value={ncsQuery}
          onChange={(e) => setNcsQuery(e.target.value)}
          placeholder="Rechercher par NCS (ex: 2024-0005)"
          className={inputCls}
        />
      </div>

      {/* Liste des prescriptions */}
      <div className="space-y-1.5 max-h-72 overflow-y-auto pr-0.5">
        {isFetching && (
          <div className="flex items-center gap-2 py-3 text-xs text-[var(--text-faint)]">
            <div className="w-3 h-3 border-2 border-blue-400 border-t-transparent rounded-full animate-spin shrink-0" />
            Chargement des ordonnances…
          </div>
        )}
        {!isFetching && prescriptions.length === 0 && (
          <p className="text-xs text-[var(--text-faint)] py-3 text-center">Aucune ordonnance trouvée</p>
        )}
        {prescriptions.map(p => {
          const name = getPatientName(p);
          const ncs = p.consultation?.dossier?.ncs;
          const expired = p.dateExpiration ? new Date(p.dateExpiration) < new Date() : false;
          const cancelled = p.statut === 'ANNULEE';
          const disabled = expired || cancelled;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => { if (!disabled) onSelect(p); }}
              disabled={disabled}
              className="w-full flex items-center gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] dark:bg-[var(--card)] hover:border-blue-400/60 hover:bg-blue-50 dark:hover:bg-blue-950/20 transition-all text-left disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <div className={cn(
                'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
                expired   ? 'bg-red-50 dark:bg-red-950/30 text-red-400'
                : cancelled ? 'bg-gray-100 dark:bg-gray-900/30 text-gray-400'
                : p.statut === 'DELIVREE' ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-500'
                : 'bg-blue-50 dark:bg-blue-950/30 text-blue-500',
              )}>
                <FileText size={13} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-bold font-mono text-[var(--text)]">{p.numero}</span>
                  {p.estUrgente && <span className="text-[9px] font-bold bg-red-100 dark:bg-red-950/30 text-red-600 dark:text-red-400 px-1.5 py-0.5 rounded">URGENT</span>}
                  {expired && <span className="text-[9px] font-bold bg-red-100 dark:bg-red-950/30 text-red-600 dark:text-red-400 px-1.5 py-0.5 rounded">EXPIRÉE</span>}
                  {cancelled && <span className="text-[9px] font-bold bg-gray-100 dark:bg-gray-900/30 text-gray-500 px-1.5 py-0.5 rounded">ANNULÉE</span>}
                </div>
                {name && <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">{name}</p>}
                <div className="flex items-center gap-2 mt-0.5">
                  {ncs && <span className="text-[10px] text-[var(--text-faint)]">NCS: {ncs}</span>}
                  <span className="text-[10px] text-[var(--text-faint)]">{p.lignes.length} méd.</span>
                  <span className="text-[10px] text-[var(--text-faint)]">{new Date(p.datePrescription).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}</span>
                </div>
              </div>
              <ChevronRight size={14} className="text-[var(--text-faint)] shrink-0" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function VentesPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [page, setPage] = useState(1);
  const [statutFilter, setStatutFilter] = useState<StatutVente | ''>('');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [showPayer, setShowPayer] = useState<Vente | null>(null);
  const [selectedVente, setSelectedVente] = useState<Vente | null>(null);
  const [prescriptionLiee, setPrescriptionLiee] = useState<PrescriptionDetail | null>(null);

  const isVendeur  = ['VENDEUR', 'SUPER_ADMIN', 'ADMIN', 'PHARMACIEN'].includes(user?.role ?? '');
  const isCaissier = ['CAISSIER', 'SUPER_ADMIN', 'ADMIN', 'PHARMACIEN'].includes(user?.role ?? '');

  // ── Queries ────────────────────────────────────────────────────────
  const { data: ventesData, isLoading } = useQuery<{ data: Vente[]; total: number; totalPages: number }>({
    queryKey: ['ventes', page, statutFilter],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (statutFilter) params.set('statut', statutFilter);
      const res = await api.get(`/stock/ventes?${params}`);
      return res.data.data ?? res.data;
    },
  });

  const { data: medicaments } = useQuery<MedicamentOption[]>({
    queryKey: ['medicaments-vente'],
    queryFn: async () => {
      const res = await api.get('/medicaments?limit=200&actif=true');
      const d = res.data.data ?? res.data;
      return Array.isArray(d) ? d : d.data;
    },
  });

  // ── Mutations ──────────────────────────────────────────────────────
  const invalidate = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['ventes'] });
    qc.invalidateQueries({ queryKey: ['stock-etat'] });
  }, [qc]);

  const createMutation = useMutation({
    mutationFn: (d: CreateVenteForm) => api.post('/stock/ventes', {
      ...d,
      patientId: d.patientId ? Number(d.patientId) : undefined,
      prescriptionId: prescriptionLiee?.id ?? (d.prescriptionId ? Number(d.prescriptionId) : undefined),
      remise: Number(d.remise) || 0,
      lignes: d.lignes.map(l => ({
        ...l,
        medicamentId: l.medicamentId ? Number(l.medicamentId) : undefined,
        quantite: Number(l.quantite),
        prixUnitaire: Number(l.prixUnitaire),
      })),
    }),
    onSuccess: () => {
      invalidate();
      setShowCreate(false);
      resetCreate();
      setPrescriptionLiee(null);
      toast.success('Facture créée', 'La vente a été enregistrée et transmise au caissier.');
    },
  });

  const payerMutation = useMutation({
    mutationFn: ({ id, dto }: { id: number; dto: PayerForm }) =>
      api.patch(`/stock/ventes/${id}/payer`, { ...dto, montantPaye: Number(dto.montantPaye) }),
    onSuccess: (_, { id }) => {
      invalidate();
      const updated = ventesData?.data.find(v => v.id === id);
      setShowPayer(null);
      if (updated) setSelectedVente({ ...updated, statut: 'PAYEE' });
      resetPayer();
      toast.success('Paiement enregistré', 'Le reçu peut maintenant être imprimé.');
    },
  });

  const livrerMutation = useMutation({
    mutationFn: (id: number) => api.patch(`/stock/ventes/${id}/livrer`, {}),
    onSuccess: () => { invalidate(); setSelectedVente(null); toast.success('Livraison confirmée', 'Le stock a été décrémenté (FEFO).'); },
  });

  const annulerMutation = useMutation({
    mutationFn: (id: number) => api.patch(`/stock/ventes/${id}/annuler`, {}),
    onSuccess: () => { invalidate(); setSelectedVente(null); toast.success('Vente annulée'); },
  });

  // ── Forms ──────────────────────────────────────────────────────────
  const {
    register: regCreate, handleSubmit: handleCreate, reset: resetCreate,
    control, watch: watchCreate, setValue: setCreateValue,
    formState: { errors: errCreate },
  } = useForm<CreateVenteForm>({
    defaultValues: { remise: 0, lignes: [{ medicament: '', quantite: 1, prixUnitaire: 0 }] },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'lignes' });
  const lignesWatch = watchCreate('lignes');
  const remiseWatch = watchCreate('remise');
  const total = (lignesWatch ?? []).reduce((s, l) => s + (Number(l.quantite) || 0) * (Number(l.prixUnitaire) || 0), 0) - (Number(remiseWatch) || 0);

  const { register: regPayer, handleSubmit: handlePayer, reset: resetPayer, watch: watchPayer, formState: { errors: errPayer } } = useForm<PayerForm>();
  const montantPayeWatch = watchPayer('montantPaye');
  const monnaieRendue = showPayer ? (Number(montantPayeWatch) || 0) - showPayer.montantTotal : 0;

  const medList = medicaments ?? [];
  const ventes = ventesData?.data ?? [];
  const totalPages = ventesData?.totalPages ?? 1;

  // Pre-fill from prescription (?from=<id>)
  useEffect(() => {
    const fromId = searchParams.get('from');
    if (!fromId) return;
    api.get(`/prescriptions/${fromId}`).then(res => {
      const p: PrescriptionDetail = res.data.data ?? res.data;
      setPrescriptionLiee(p);
      // Auto-fill lignes from prescription
      const newLignes = p.lignes.map(l => {
        const name = l.dosage ? `${l.medicament} ${l.dosage}` : l.medicament;
        const catalogMed = medList.find(m =>
          m.dci.toLowerCase().includes(l.medicament.toLowerCase().split(' ')[0]) ||
          l.medicament.toLowerCase().includes(m.dci.toLowerCase())
        );
        return { medicament: name, quantite: l.quantite ?? 1, prixUnitaire: catalogMed?.prixVente ?? 0 };
      });
      resetCreate({ remise: 0, lignes: newLignes.length > 0 ? newLignes : [{ medicament: '', quantite: 1, prixUnitaire: 0 }] });
      setShowCreate(true);
      router.replace('/stock/ventes');
    }).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Import lignes from linked prescription
  const handleImportFromPrescription = () => {
    if (!prescriptionLiee) return;
    const newLignes = prescriptionLiee.lignes.map(l => {
      const name = l.dosage ? `${l.medicament} ${l.dosage}` : l.medicament;
      const catalogMed = medList.find(m =>
        m.dci.toLowerCase().includes(l.medicament.toLowerCase().split(' ')[0]) ||
        l.medicament.toLowerCase().includes(m.dci.toLowerCase())
      );
      return { medicament: name, quantite: l.quantite ?? 1, prixUnitaire: catalogMed?.prixVente ?? 0 };
    });
    resetCreate({ remise: 0, lignes: newLignes });
  };

  // Stats
  const stats = useMemo(() => ({
    total: ventesData?.total ?? 0,
    enAttente: ventes.filter(v => v.statut === 'EN_ATTENTE_PAIEMENT').length,
    payees: ventes.filter(v => v.statut === 'PAYEE').length,
    livrees: ventes.filter(v => v.statut === 'DELIVREE').length,
  }), [ventes, ventesData]);

  const inputCls = 'w-full px-4 py-2.5 text-sm rounded-xl bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)] text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/50 hover:border-[var(--border-hover)] transition-all';
  const labelCls = 'block text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1.5';

  if (isLoading) return <PageSpinner />;

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Ventes"
        subtitle="Workflow : Vendeur → Caissier → Livraison"
        breadcrumbs={[{ label: 'Pharmacie' }, { label: 'Ventes' }]}
        actions={isVendeur ? (
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus size={14} className="mr-1.5" /> Nouvelle vente
          </Button>
        ) : undefined}
      />

      <div className="flex-1 overflow-auto p-4 sm:p-6 lg:p-8 space-y-6">

        {/* ── Stats ───────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <VStatCard label="Total ventes" value={stats.total} icon={Receipt} gradient="from-blue-500 to-cyan-600" textColor="text-blue-600 dark:text-blue-400" />
          <VStatCard label="En attente paiement" value={stats.enAttente} icon={Clock} gradient="from-amber-500 to-orange-600" textColor="text-amber-600 dark:text-amber-400" />
          <VStatCard label="Payées (à livrer)" value={stats.payees} icon={CreditCard} gradient="from-violet-500 to-purple-600" textColor="text-violet-600 dark:text-violet-400" />
          <VStatCard label="Livrées" value={stats.livrees} icon={CheckCircle2} gradient="from-emerald-500 to-teal-600" textColor="text-emerald-600 dark:text-emerald-400" />
        </motion.div>

        {/* ── Workflow legend ──────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.04 }}
          className="flex items-center gap-4 text-xs text-[var(--text-muted)] bg-[var(--card)] border border-[var(--border)] rounded-xl px-4 py-3">
          <div className="flex items-center gap-1.5"><div className="w-5 h-5 rounded-full bg-amber-500 flex items-center justify-center text-white text-[10px] font-bold">1</div><span>Vendeur crée la facture</span></div>
          <div className="w-4 h-px bg-[var(--border)]" />
          <div className="flex items-center gap-1.5"><div className="w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center text-white text-[10px] font-bold">2</div><span>Caissier encaisse &amp; génère le reçu</span></div>
          <div className="w-4 h-px bg-[var(--border)]" />
          <div className="flex items-center gap-1.5"><div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-white text-[10px] font-bold">3</div><span>Vendeur livre les médicaments (FEFO)</span></div>
        </motion.div>

        {/* ── Main card ───────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.08 }}>
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white shadow-sm shrink-0"><ShoppingCart size={16} /></div>
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text)]">Ventes</h3>
                    <p className="text-xs text-[var(--text-muted)]">{ventesData?.total ?? 0} enregistrements</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center bg-[var(--card-hover)] rounded-lg p-0.5">
                    {(['', 'EN_ATTENTE_PAIEMENT', 'PAYEE', 'DELIVREE', 'ANNULEE'] as const).map((s) => (
                      <button key={s} onClick={() => { setStatutFilter(s); setPage(1); }}
                        className={cn('px-3 py-1.5 text-xs font-semibold rounded-md transition-all', statutFilter === s ? 'bg-[var(--card)] shadow-sm text-[var(--text)]' : 'text-[var(--text-faint)] hover:text-[var(--text-muted)]')}
                      >{s === '' ? 'Toutes' : STATUT_CONFIG[s as StatutVente].label}</button>
                    ))}
                  </div>
                  <SearchInput value={search} onChange={setSearch} placeholder="N° vente..." className="w-48" />
                </div>
              </div>
            </CardHeader>
            <CardBody className="p-0">
              {/* ── Mobile cards ── */}
              <div className="lg:hidden divide-y divide-[var(--border)]">
                {ventes.filter(v => !search || v.numero.toLowerCase().includes(search.toLowerCase())).map((v, i) => {
                  const StatVIcon = STATUT_ICON[v.statut];
                  return (
                    <motion.div
                      key={v.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.015 }}
                      onClick={() => setSelectedVente(v)}
                      className="px-4 py-3.5 hover:bg-[var(--card-hover)] active:bg-[var(--card-hover)] transition-colors cursor-pointer"
                    >
                      <div className="flex items-start gap-3">
                        <div className={cn('w-9 h-9 rounded-xl bg-gradient-to-br flex items-center justify-center text-white shrink-0 mt-0.5', STATUT_GRADIENT[v.statut])}>
                          <StatVIcon size={15} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <p className="text-sm font-semibold text-[var(--text)] font-mono">{v.numero}</p>
                            <span className="text-xs text-[var(--text-faint)] shrink-0">
                              {new Date(v.dateVente).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant={STATUT_CONFIG[v.statut].variant}>{STATUT_CONFIG[v.statut].label}</Badge>
                            <span className="text-xs text-[var(--text-muted)]">{v._count?.lignes ?? v.lignes?.length ?? 0} article{(v._count?.lignes ?? v.lignes?.length ?? 0) > 1 ? 's' : ''}</span>
                            <span className="text-sm font-bold text-[var(--text)] ml-auto">{formatCFA(v.montantTotal)}</span>
                          </div>
                          {v.prescriptionId && (
                            <p className="text-[10px] text-[var(--primary)] flex items-center gap-0.5 mt-1"><Link2 size={9} /> Ord. #{v.prescriptionId}</p>
                          )}
                          <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                            {v.statut === 'EN_ATTENTE_PAIEMENT' && isCaissier && (
                              <Button size="xs" variant="outline" onClick={() => { setSelectedVente(null); setShowPayer(v); }}>
                                <CreditCard size={11} /> Encaisser
                              </Button>
                            )}
                            {v.statut === 'PAYEE' && isVendeur && (
                              <Button size="xs" onClick={() => livrerMutation.mutate(v.id)} loading={livrerMutation.isPending}>
                                <Package size={11} /> Livrer
                              </Button>
                            )}
                            {v.statut === 'DELIVREE' && (
                              <button onClick={() => printRecu(v)} className="inline-flex items-center gap-1 text-xs text-emerald-500 font-semibold hover:text-emerald-600 transition-colors">
                                <Printer size={11} /> Reçu
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
                {ventes.length === 0 && (
                  <div className="px-4 py-16 text-center">
                    <ShoppingCart size={32} className="mx-auto mb-2 opacity-20" />
                    <p className="text-sm text-[var(--text-muted)]">Aucune vente</p>
                  </div>
                )}
              </div>
              {/* ── Desktop table ── */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
                      <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">N° Vente</th>
                      <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Statut</th>
                      <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden md:table-cell">Articles</th>
                      <th className="text-right px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Montant</th>
                      <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden md:table-cell">Date</th>
                      <th className="text-center px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {ventes.filter(v => !search || v.numero.toLowerCase().includes(search.toLowerCase())).map((v, i) => {
                      const StatVIcon = STATUT_ICON[v.statut];
                      return (
                        <motion.tr key={v.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.015 }}
                          className="hover:bg-[var(--card-hover)] transition-colors cursor-pointer group"
                          onClick={() => setSelectedVente(v)}
                        >
                          <td className="px-6 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className={cn('w-8 h-8 rounded-lg bg-gradient-to-br flex items-center justify-center text-white shrink-0', STATUT_GRADIENT[v.statut])}>
                                <StatVIcon size={13} />
                              </div>
                              <div>
                                <p className="text-sm font-semibold text-[var(--text)] font-mono group-hover:text-[var(--primary)] transition-colors">{v.numero}</p>
                                {v.prescriptionId && <p className="text-[10px] text-[var(--primary)] flex items-center gap-0.5 mt-0.5"><Link2 size={9} /> Ord. #{v.prescriptionId}</p>}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <Badge variant={STATUT_CONFIG[v.statut].variant}>{STATUT_CONFIG[v.statut].label}</Badge>
                          </td>
                          <td className="px-4 py-3.5 text-center text-[var(--text-muted)] hidden md:table-cell">{v._count?.lignes ?? v.lignes?.length ?? 0}</td>
                          <td className="px-4 py-3.5 text-right">
                            <span className="text-sm font-bold text-[var(--text)]">{formatCFA(v.montantTotal)}</span>
                          </td>
                          <td className="px-4 py-3.5 text-center text-xs text-[var(--text-muted)] hidden md:table-cell">
                            {new Date(v.dateVente).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                          </td>
                          <td className="px-6 py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                            {v.statut === 'EN_ATTENTE_PAIEMENT' && isCaissier && (
                              <Button size="sm" variant="outline" onClick={() => { setSelectedVente(null); setShowPayer(v); }}>
                                <CreditCard size={12} /> Encaisser
                              </Button>
                            )}
                            {v.statut === 'PAYEE' && isVendeur && (
                              <Button size="sm" onClick={() => livrerMutation.mutate(v.id)} loading={livrerMutation.isPending}>
                                <Package size={12} /> Livrer
                              </Button>
                            )}
                            {v.statut === 'DELIVREE' && (
                              <button onClick={(e) => { e.stopPropagation(); printRecu(v); }} className="inline-flex items-center gap-1 text-xs text-emerald-500 font-semibold hover:text-emerald-600 transition-colors">
                                <Printer size={12} /> Reçu
                              </button>
                            )}
                            {v.statut === 'ANNULEE' && (
                              <span className="text-xs text-[var(--text-faint)]">Annulée</span>
                            )}
                          </td>
                        </motion.tr>
                      );
                    })}
                    {ventes.length === 0 && (
                      <tr><td colSpan={6} className="px-4 py-16 text-center">
                        <ShoppingCart size={32} className="mx-auto mb-2 opacity-20" />
                        <p className="text-sm text-[var(--text-muted)]">Aucune vente</p>
                      </td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-6 py-4 border-t border-[var(--border)]">
                  <p className="text-xs text-[var(--text-muted)]">Page {page}/{totalPages}</p>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"><ChevronLeft size={16} /></button>
                    {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                      let pn: number;
                      if (totalPages <= 7) pn = i + 1; else if (page <= 4) pn = i + 1; else if (page >= totalPages - 3) pn = totalPages - 6 + i; else pn = page - 3 + i;
                      return <button key={pn} onClick={() => setPage(pn)} className={cn('w-8 h-8 rounded-lg text-xs font-semibold transition-all', pn === page ? 'bg-[var(--primary)] text-white shadow-sm' : 'text-[var(--text-muted)] hover:bg-[var(--card-hover)]')}>{pn}</button>;
                    })}
                    <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="p-1.5 rounded-lg hover:bg-[var(--card-hover)] disabled:opacity-30 transition-colors text-[var(--text-muted)]"><ChevronRight size={16} /></button>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </motion.div>
      </div>

      {/* Drawer: détail vente */}
      <AnimatePresence>
        {selectedVente && !showPayer && (
          <VenteDetailDrawer
            vente={selectedVente}
            userRole={user?.role ?? null}
            onClose={() => setSelectedVente(null)}
            onPayer={(v) => { setSelectedVente(null); setShowPayer(v); }}
            onLivrer={(id) => livrerMutation.mutate(id)}
            onAnnuler={(id) => annulerMutation.mutate(id)}
          />
        )}
      </AnimatePresence>

      {/* Drawer: paiement (caissier) */}
      <AnimatePresence>
        {showPayer && (
          <div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40" onClick={() => { setShowPayer(null); resetPayer(); }} />
            <motion.div
              initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="fixed right-0 top-0 h-full w-full max-w-sm bg-[var(--card)] border-l border-[var(--border)] z-50 flex flex-col overflow-hidden"
            >
              <div className="h-2 bg-gradient-to-r from-emerald-500 to-teal-600 shrink-0" />
              <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)] shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm"><Banknote size={16} /></div>
                  <div>
                    <h2 className="text-sm font-bold text-[var(--text)]">Encaissement</h2>
                    <p className="text-xs text-[var(--text-muted)] font-mono">{showPayer.numero}</p>
                  </div>
                </div>
                <button onClick={() => { setShowPayer(null); resetPayer(); }} className="w-8 h-8 rounded-lg hover:bg-[var(--card-hover)] flex items-center justify-center text-[var(--text-muted)] transition-colors"><X size={16} /></button>
              </div>
              <form onSubmit={handlePayer((d) => payerMutation.mutate({ id: showPayer.id, dto: d }))} className="flex-1 overflow-y-auto p-6 space-y-5">
                {payerMutation.isError && (
                  <div className="flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]">
                    <AlertTriangle size={14} />{getErrorMessage(payerMutation.error)}
                  </div>
                )}

                {/* Facture récapitulatif */}
                <div className="rounded-xl border border-[var(--border)] bg-[var(--card-hover)] divide-y divide-[var(--border)] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[var(--primary)] text-white">
                    <p className="text-xs font-bold uppercase tracking-wider">Facture {showPayer.numero}</p>
                  </div>
                  {showPayer.lignes.map(l => (
                    <div key={l.id} className="px-4 py-2 flex justify-between text-xs">
                      <span className="text-[var(--text-muted)]">{l.medicament} × {l.quantite}</span>
                      <span className="font-semibold text-[var(--text)]">{formatCFA(l.montantLigne)}</span>
                    </div>
                  ))}
                  {showPayer.remise > 0 && (
                    <div className="px-4 py-2 flex justify-between text-xs">
                      <span className="text-[var(--text-muted)]">Remise</span>
                      <span className="font-semibold text-red-500">- {formatCFA(showPayer.remise)}</span>
                    </div>
                  )}
                  <div className="px-4 py-3 flex justify-between">
                    <span className="text-sm font-bold text-[var(--text)]">TOTAL</span>
                    <span className="text-lg font-black text-[var(--primary)]">{formatCFA(showPayer.montantTotal)}</span>
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Mode de paiement *</label>
                  <select {...regPayer('modePaiement', { required: true })} className={cn(inputCls, errPayer.modePaiement && 'border-[var(--danger)]')}>
                    <option value="">Sélectionner...</option>
                    {(Object.entries(MODE_LABELS) as [ModePaiement, string][]).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Montant reçu (FCFA) *</label>
                  <input type="number" min={0} step="1" {...regPayer('montantPaye', { required: true, min: 0 })} defaultValue={showPayer.montantTotal} className={cn(inputCls, errPayer.montantPaye && 'border-[var(--danger)]')} />
                  {monnaieRendue > 0 && (
                    <div className="mt-2 flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/30">
                      <Banknote size={13} className="text-emerald-600 shrink-0" />
                      <span className="text-sm font-black text-emerald-600">Monnaie à rendre : {formatCFA(monnaieRendue)}</span>
                    </div>
                  )}
                  {monnaieRendue < 0 && (
                    <p className="text-xs text-red-500 mt-1">Le montant reçu est inférieur au total — veuillez corriger.</p>
                  )}
                </div>
                <div>
                  <label className={labelCls}>Notes (optionnel)</label>
                  <input type="text" {...regPayer('notes')} className={inputCls} />
                </div>
                <div className="flex gap-3 pt-3 border-t border-[var(--border)]">
                  <Button type="button" variant="secondary" className="flex-1" onClick={() => { setShowPayer(null); resetPayer(); }}>Annuler</Button>
                  <Button type="submit" className="flex-1" loading={payerMutation.isPending}>
                    <CreditCard size={14} /> Confirmer l'encaissement
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Drawer: nouvelle vente */}
      <AnimatePresence>
        {showCreate && (
          <div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40" onClick={() => { setShowCreate(false); resetCreate(); setPrescriptionLiee(null); }} />
            <motion.div
              initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="fixed right-0 top-0 h-full w-full max-w-xl bg-[var(--card)] border-l border-[var(--border)] z-50 flex flex-col overflow-hidden"
            >
              <div className="h-2 bg-gradient-to-r from-violet-500 to-purple-600 shrink-0" />
              <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)] shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white shadow-sm"><ShoppingCart size={16} /></div>
                  <div>
                    <h2 className="text-sm font-bold text-[var(--text)]">Nouvelle vente</h2>
                    <p className="text-xs text-[var(--text-muted)]">Étape 1 — Création de la facture</p>
                  </div>
                </div>
                <button onClick={() => { setShowCreate(false); resetCreate(); setPrescriptionLiee(null); }} className="w-8 h-8 rounded-lg hover:bg-[var(--card-hover)] flex items-center justify-center text-[var(--text-muted)] transition-colors"><X size={16} /></button>
              </div>

              <form onSubmit={handleCreate((d) => createMutation.mutate(d))} className="flex-1 overflow-y-auto p-6 space-y-5">
                {createMutation.isError && (
                  <div className="flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)]">
                    <AlertTriangle size={14} />{getErrorMessage(createMutation.error)}
                  </div>
                )}

                {/* Section: Ordonnance */}
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5">
                    <ClipboardList size={12} /> Type de vente
                  </p>
                  <OrdonnanceSelector
                    selected={prescriptionLiee}
                    onSelect={setPrescriptionLiee}
                    onImport={handleImportFromPrescription}
                  />
                </div>

                {/* Section: Articles */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider flex items-center gap-1.5"><Pill size={12} /> Articles</p>
                    <button type="button" onClick={() => append({ medicament: '', quantite: 1, prixUnitaire: 0 })} className="text-xs text-[var(--primary)] hover:underline flex items-center gap-1 font-semibold">
                      <Plus size={12} /> Ajouter
                    </button>
                  </div>
                  <div className="space-y-3 pt-2">
                    {fields.map((field, idx) => {
                      const currentQte = Number(lignesWatch?.[idx]?.quantite ?? 0);
                      const currentPrix = Number(lignesWatch?.[idx]?.prixUnitaire ?? 0);
                      const ligneTotal = currentQte * currentPrix;
                      return (
                        <div key={field.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] dark:bg-[var(--card-hover)] p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[var(--text-muted)]">Article {idx + 1}</span>
                            <div className="flex items-center gap-2">
                              {ligneTotal > 0 && <span className="text-xs font-bold text-[var(--primary)]">{formatCFA(ligneTotal)}</span>}
                              {fields.length > 1 && (
                                <button type="button" onClick={() => remove(idx)} className="p-1 rounded-lg text-[var(--text-muted)] hover:bg-rose-50 dark:hover:bg-rose-950/20 hover:text-rose-400 transition-all"><Trash2 size={13} /></button>
                              )}
                            </div>
                          </div>
                          {/* Catalogue select + auto-price */}
                          <div>
                            <label className={labelCls}>Choisir dans le catalogue</label>
                            <select
                              className={inputCls}
                              onChange={(e) => {
                                const id = Number(e.target.value);
                                const med = medList.find(m => m.id === id);
                                if (med) {
                                  setCreateValue(`lignes.${idx}.medicamentId`, id);
                                  setCreateValue(`lignes.${idx}.medicament`, med.dci + (med.nomCommercial ? ` — ${med.nomCommercial}` : ''));
                                  if (med.prixVente) setCreateValue(`lignes.${idx}.prixUnitaire`, med.prixVente);
                                }
                              }}
                            >
                              <option value="">— Saisie manuelle —</option>
                              {medList.map(m => (
                                <option key={m.id} value={m.id}>
                                  {m.dci}{m.nomCommercial ? ` — ${m.nomCommercial}` : ''} {m.prixVente ? `(${m.prixVente.toLocaleString('fr-FR')} FCFA)` : ''} · stock: {m.stockActuel}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className={labelCls}>Médicament *</label>
                            <input type="text" {...regCreate(`lignes.${idx}.medicament`, { required: true })} className={cn(inputCls, errCreate.lignes?.[idx]?.medicament && 'border-[var(--danger)]')} placeholder="DCI ou nom commercial" />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className={labelCls}>Quantité *</label>
                              <input type="number" min={1} {...regCreate(`lignes.${idx}.quantite`, { required: true, min: 1 })} className={inputCls} />
                            </div>
                            <div>
                              <label className={labelCls}>Prix unit. (FCFA) *</label>
                              <input type="number" min={0} step="1" {...regCreate(`lignes.${idx}.prixUnitaire`, { required: true, min: 0 })} className={inputCls} placeholder="Auto-rempli si catalogue" />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Remise */}
                <div>
                  <label className={labelCls}>Remise (FCFA)</label>
                  <input type="number" min={0} {...regCreate('remise')} className={inputCls} defaultValue={0} />
                </div>

                {/* Total */}
                <div className="rounded-xl bg-gradient-to-r from-violet-500/10 to-purple-500/10 border border-violet-200 dark:border-violet-800/40 p-4 flex justify-between items-center">
                  <div>
                    <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Total facture</span>
                    {prescriptionLiee && (
                      <p className="text-[10px] text-[var(--primary)] flex items-center gap-1 mt-0.5"><Link2 size={9} /> Lié à {prescriptionLiee.numero}</p>
                    )}
                  </div>
                  <span className="text-xl font-black text-violet-600 dark:text-violet-400">{formatCFA(Math.max(0, total))}</span>
                </div>

                <div>
                  <label className={labelCls}>Notes</label>
                  <textarea {...regCreate('notes')} rows={2} className={cn(inputCls, 'resize-none')} placeholder="Informations complémentaires..." />
                </div>

                <div className="flex gap-3 pt-3 border-t border-[var(--border)]">
                  <Button type="button" variant="secondary" className="flex-1" onClick={() => { setShowCreate(false); resetCreate(); setPrescriptionLiee(null); }}>Annuler</Button>
                  <Button type="submit" className="flex-1" loading={createMutation.isPending}>
                    <ShoppingCart size={14} /> Générer la facture
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Stat card ────────────────────────────────────────────────────────────────

function VStatCard({ label, value, icon: Icon, gradient, textColor }: { label: string; value: number; icon: React.ElementType; gradient: string; textColor: string }) {
  return (
    <Card><CardBody className="p-4">
      <div className="flex items-center gap-3">
        <div className={cn('w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center text-white shadow-sm shrink-0', gradient)}><Icon size={18} /></div>
        <div><p className="text-[11px] text-[var(--text-faint)] uppercase tracking-wider font-medium">{label}</p><p className={cn('text-lg font-black', textColor)}>{value}</p></div>
      </div>
    </CardBody></Card>
  );
}
