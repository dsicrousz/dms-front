'use client';

import { useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { api, getErrorMessage } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils';
import {
  CheckCircle2, XCircle, AlertTriangle, TrendingUp, TrendingDown,
  Minus, Search, ChevronDown, Info, Lightbulb,
  BarChart3, Eye, FileText, Download, Trash2, PackageCheck,
  ArrowLeft, Clock, Calendar, RefreshCw,
} from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────────────────────

type StatutInventaire = 'EN_COURS' | 'VALIDE' | 'APPLIQUE' | 'ANNULE';
type TypeInventaire = 'INITIAL' | 'PERIODIQUE' | 'PARTIEL' | 'FIN_DE_GESTION';
type RaisonEcart = 'VOL' | 'CASSE' | 'PEREMPTION_NON_ENREGISTREE' | 'ERREUR_COMPTAGE' | 'ERREUR_SAISIE' | 'STOCK_INITIAL' | 'AUTRE';

const RAISON_LABELS: Record<RaisonEcart, string> = {
  VOL: 'Vol',
  CASSE: 'Casse',
  PEREMPTION_NON_ENREGISTREE: 'Péremption non enregistrée',
  ERREUR_COMPTAGE: 'Erreur de comptage',
  ERREUR_SAISIE: 'Erreur de saisie',
  STOCK_INITIAL: 'Stock initial',
  AUTRE: 'Autre',
};

interface LigneInventaire {
  id: number;
  inventaireId: number;
  medicamentId: number;
  medicament: {
    id: number; dci: string; nomCommercial?: string | null; forme: string;
    stockMinimal: number; stockSecurite: number; prixVente?: number | null;
  };
  qteVirtuelle: number;
  qtePhysique: number | null;
  ecart: number | null;
  raisonEcart?: RaisonEcart | null;
  notes?: string | null;
}

interface Inventaire {
  id: number;
  type: TypeInventaire;
  statut: StatutInventaire;
  reference?: string | null;
  notes?: string | null;
  dateDebut: string;
  dateFin?: string | null;
  valeurComptable?: number | null;
  valeurVente?: number | null;
  lignes: LigneInventaire[];
}

const TYPE_LABELS: Record<TypeInventaire, string> = {
  INITIAL: 'Inventaire initial',
  PERIODIQUE: 'Inventaire périodique',
  PARTIEL: 'Inventaire partiel',
  FIN_DE_GESTION: 'Fin de gestion',
};

// ── Export helpers ─────────────────────────────────────────────────────────────

function exportExcel(inventaire: Inventaire) {
  const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cell = (val: string | number | null | undefined, type: 'String' | 'Number' = 'String') =>
    `<Cell><Data ss:Type="${type}">${type === 'Number' ? (val ?? 0) : escape(String(val ?? ''))}</Data></Cell>`;

  const header = ['Médicament', 'Forme', 'Qté virtuelle', 'Qté physique', 'Écart', 'Raison écart', 'Notes'];
  const rows = inventaire.lignes.map(l => [
    cell(l.medicament.dci + (l.medicament.nomCommercial ? ` (${l.medicament.nomCommercial})` : '')),
    cell(l.medicament.forme),
    cell(l.qteVirtuelle, 'Number'),
    cell(l.qtePhysique, 'Number'),
    cell(l.ecart, 'Number'),
    cell(l.raisonEcart ? RAISON_LABELS[l.raisonEcart] : ''),
    cell(l.notes ?? ''),
  ].join(''));

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="hdr"><Font ss:Bold="1"/><Interior ss:Color="#E8F0FE" ss:Pattern="Solid"/></Style>
    <Style ss:ID="pos"><Interior ss:Color="#D1FAE5" ss:Pattern="Solid"/></Style>
    <Style ss:ID="neg"><Interior ss:Color="#FEE2E2" ss:Pattern="Solid"/></Style>
  </Styles>
  <Worksheet ss:Name="Inventaire">
    <Table>
      <Row>${header.map(h => `<Cell ss:StyleID="hdr"><Data ss:Type="String">${h}</Data></Cell>`).join('')}</Row>
      ${inventaire.lignes.map((l, i) => {
        const style = (l.ecart ?? 0) > 0 ? ' ss:StyleID="pos"' : (l.ecart ?? 0) < 0 ? ' ss:StyleID="neg"' : '';
        return `<Row${style}>${rows[i]}</Row>`;
      }).join('\n      ')}
    </Table>
  </Worksheet>
</Workbook>`;

  const blob = new Blob([xml], { type: 'application/vnd.ms-excel' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `inventaire-${inventaire.id}-${inventaire.reference ?? inventaire.type}.xls`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportPDF(inventaire: Inventaire) {
  const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString('fr-FR');
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const rows = inventaire.lignes.map(l => {
    const ecart = l.ecart ?? 0;
    const ecartColor = ecart > 0 ? '#059669' : ecart < 0 ? '#DC2626' : '#6B7280';
    const rowBg = ecart > 0 ? '#F0FDF4' : ecart < 0 ? '#FEF2F2' : '#FFFFFF';
    return `
      <tr style="background:${rowBg}">
        <td><strong>${esc(l.medicament.dci)}</strong>${l.medicament.nomCommercial ? `<br><span style="color:#6B7280;font-size:11px">${esc(l.medicament.nomCommercial)}</span>` : ''}</td>
        <td style="text-align:center">${l.qteVirtuelle}</td>
        <td style="text-align:center">${l.qtePhysique ?? '—'}</td>
        <td style="text-align:center;color:${ecartColor};font-weight:bold">${ecart > 0 ? '+' : ''}${ecart !== 0 ? ecart : '✓'}</td>
        <td style="font-size:11px">${l.raisonEcart ? esc(RAISON_LABELS[l.raisonEcart]) : '—'}</td>
        <td style="font-size:11px">${esc(l.notes ?? '—')}</td>
      </tr>`;
  }).join('');

  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
<title>Inventaire #${inventaire.id}</title>
<style>
  body { font-family: Arial, sans-serif; font-size: 12px; color: #1F2937; margin: 20px; }
  h1 { font-size: 18px; color: #1E3A5F; margin-bottom: 4px; }
  .meta { color: #6B7280; font-size: 11px; margin-bottom: 16px; }
  .summary { display: flex; gap: 16px; margin-bottom: 16px; }
  .stat { background: #F3F4F6; border-radius: 8px; padding: 8px 14px; }
  .stat strong { display: block; font-size: 16px; }
  .stat span { font-size: 10px; color: #6B7280; text-transform: uppercase; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th { background: #1E3A5F; color: white; padding: 8px 10px; text-align: left; font-weight: 600; font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; }
  td { padding: 7px 10px; border-bottom: 1px solid #E5E7EB; }
  @media print { body { margin: 0; } }
</style></head><body>
<h1>Inventaire #${inventaire.id} — ${esc(TYPE_LABELS[inventaire.type])}</h1>
<p class="meta">
  Référence : ${esc(inventaire.reference ?? '—')} &nbsp;|&nbsp;
  Débuté le ${new Date(inventaire.dateDebut).toLocaleDateString('fr-FR')}
  ${inventaire.dateFin ? ` &nbsp;|&nbsp; Terminé le ${new Date(inventaire.dateFin).toLocaleDateString('fr-FR')}` : ''}
  &nbsp;|&nbsp; Statut : ${inventaire.statut}
</p>
<div class="summary">
  <div class="stat"><strong>${inventaire.lignes.length}</strong><span>Médicaments</span></div>
  <div class="stat"><strong>${inventaire.lignes.filter(l => l.qtePhysique !== null).length}</strong><span>Saisis</span></div>
  <div class="stat" style="background:#D1FAE5"><strong style="color:#059669">+${inventaire.lignes.filter(l => (l.ecart ?? 0) > 0).length}</strong><span>Gains</span></div>
  <div class="stat" style="background:#FEE2E2"><strong style="color:#DC2626">${inventaire.lignes.filter(l => (l.ecart ?? 0) < 0).length}</strong><span>Pertes</span></div>
  ${inventaire.valeurVente != null ? `<div class="stat" style="background:#ECFDF5"><strong style="color:#059669">${fmt(inventaire.valeurVente)} FCFA</strong><span>Valeur vente</span></div>` : ''}
</div>
<table>
  <thead><tr>
    <th>Médicament</th><th>Qté virtuelle</th><th>Qté physique</th>
    <th>Écart</th><th>Raison</th><th>Notes</th>
  </tr></thead>
  <tbody>${rows}</tbody>
</table>
<p style="margin-top:16px;font-size:10px;color:#9CA3AF">Généré le ${new Date().toLocaleString('fr-FR')} — DMS CROUSZ</p>
<script>window.onload = () => window.print();</script>
</body></html>`;

  const w = window.open('', '_blank', 'width=1000,height=700,scrollbars=yes');
  if (!w) return;
  w.document.write(html);
  w.document.close();
}

// ── Composant d'aide contextuelle ─────────────────────────────────────────────

function HelpPanel({ statut }: { statut: StatutInventaire }) {
  const [open, setOpen] = useState(false);
  const steps = [
    { num: 1, title: 'Comptez et saisissez', desc: 'Entrez la quantité physique comptée pour chaque médicament. Appuyez sur Entrée ou cliquez ailleurs pour sauvegarder ligne par ligne.', color: 'blue', active: statut === 'EN_COURS' },
    { num: 2, title: 'Validez', desc: 'Vérifiez les écarts et cliquez sur "Valider". Cette étape confirme vos comptages sans encore modifier le stock.', color: 'amber', active: statut === 'EN_COURS' },
    { num: 3, title: 'Appliquez au stock', desc: 'Une fois l\'inventaire validé, cliquez sur "Appliquer au stock" pour que les corrections soient définitivement enregistrées (FEFO).', color: 'emerald', active: statut === 'VALIDE' },
  ];
  return (
    <div className="rounded-2xl border border-[var(--border)] overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 bg-[var(--card-hover)] hover:bg-[var(--card-hover)] transition-colors text-left"
      >
        <div className="flex items-center gap-2">
          <Info size={13} className="text-[var(--primary)]" />
          <span className="text-xs font-semibold text-[var(--text)]">Guide — processus en 3 étapes</span>
        </div>
        <ChevronDown size={14} className={cn('text-[var(--text-muted)] transition-transform', open && 'rotate-180')} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 py-4 grid grid-cols-1 md:grid-cols-3 gap-4 bg-[var(--card)]">
              {steps.map(s => (
                <div key={s.num} className={cn('flex items-start gap-3 p-3 rounded-xl border',
                  s.active ? `bg-${s.color}-50 dark:bg-${s.color}-950/20 border-${s.color}-200 dark:border-${s.color}-800/30` : 'bg-[var(--card-hover)] border-[var(--border)] opacity-50')}>
                  <div className={cn('w-7 h-7 rounded-xl flex items-center justify-center shrink-0',
                    `bg-${s.color}-100 dark:bg-${s.color}-950/30`)}>
                    <span className={`text-xs font-bold text-${s.color}-600`}>{s.num}</span>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[var(--text)] mb-1">{s.title}</p>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="px-4 pb-3 pt-1 bg-[var(--card)] border-t border-[var(--border)]">
              <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/20">
                <Lightbulb size={11} className="text-amber-500 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700 dark:text-amber-300/80">
                  La <strong>Qté virtuelle</strong> est ce que le système enregistre. La <strong>Qté physique</strong> est ce que vous avez compté.
                  Un inventaire peut être sauvegardé et repris plus tard — les saisies sont enregistrées au fil de l'eau.
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function InventaireDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const inventaireId = Number(id);
  const router = useRouter();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [filterEcart, setFilterEcart] = useState<'all' | 'saisies' | 'non_saisies' | 'ecart_pos' | 'ecart_neg'>('all');
  const [pending, setPending] = useState<Record<number, string>>({});
  const [pendingRaison, setPendingRaison] = useState<Record<number, RaisonEcart | ''>>({});
  const [pendingNotes, setPendingNotes] = useState<Record<number, string>>({});
  const [showValiderConfirm, setShowValiderConfirm] = useState(false);
  const [showAppliquerConfirm, setShowAppliquerConfirm] = useState(false);
  const [showSupprimerConfirm, setShowSupprimerConfirm] = useState(false);
  const [mutError, setMutError] = useState('');

  const { data: inventaire, isLoading } = useQuery<Inventaire>({
    queryKey: ['inventaire', inventaireId],
    queryFn: async () => {
      const res = await api.get(`/inventaires/${inventaireId}`);
      return res.data?.data ?? res.data;
    },
  });

  const saisirMutation = useMutation({
    mutationFn: ({ ligneId, qtePhysique, raisonEcart, notes }: { ligneId: number; qtePhysique: number; raisonEcart?: string; notes?: string }) =>
      api.patch(`/inventaires/${inventaireId}/lignes/${ligneId}`, {
        qtePhysique,
        ...(raisonEcart ? { raisonEcart } : {}),
        ...(notes !== undefined ? { notes } : {}),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['inventaire', inventaireId] }),
  });

  const validerMutation = useMutation({
    mutationFn: () => api.patch(`/inventaires/${inventaireId}/valider`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventaire', inventaireId] });
      queryClient.invalidateQueries({ queryKey: ['inventaires'] });
      setShowValiderConfirm(false);
    },
    onError: (err) => setMutError(getErrorMessage(err)),
  });

  const appliquerMutation = useMutation({
    mutationFn: () => api.patch(`/inventaires/${inventaireId}/appliquer`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventaire', inventaireId] });
      queryClient.invalidateQueries({ queryKey: ['inventaires'] });
      setShowAppliquerConfirm(false);
    },
    onError: (err) => setMutError(getErrorMessage(err)),
  });

  const annulerMutation = useMutation({
    mutationFn: () => api.patch(`/inventaires/${inventaireId}/annuler`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventaire', inventaireId] });
      queryClient.invalidateQueries({ queryKey: ['inventaires'] });
      router.push('/stock/inventaires');
    },
    onError: (err) => setMutError(getErrorMessage(err)),
  });

  const reactiverMutation = useMutation({
    mutationFn: () => api.patch(`/inventaires/${inventaireId}/reactiver`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventaire', inventaireId] });
      queryClient.invalidateQueries({ queryKey: ['inventaires'] });
    },
    onError: (err) => setMutError(getErrorMessage(err)),
  });

  const supprimerMutation = useMutation({
    mutationFn: () => api.delete(`/inventaires/${inventaireId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventaires'] });
      router.push('/stock/inventaires');
    },
    onError: (err) => setMutError(getErrorMessage(err)),
  });

  const handleBlurSave = (ligneId: number) => {
    const val = pending[ligneId];
    if (val === undefined) return;
    const n = Number(val);
    if (!isNaN(n) && n >= 0) {
      const raison = pendingRaison[ligneId] || undefined;
      const notes = pendingNotes[ligneId];
      saisirMutation.mutate({ ligneId, qtePhysique: n, raisonEcart: raison || undefined, notes });
    }
    setPending(prev => { const p = { ...prev }; delete p[ligneId]; return p; });
  };

  const handleNotesSave = (ligneId: number, qtePhysique: number | null) => {
    if (qtePhysique === null) return;
    const notes = pendingNotes[ligneId];
    if (notes === undefined) return;
    const raison = pendingRaison[ligneId] || undefined;
    saisirMutation.mutate({ ligneId, qtePhysique, raisonEcart: raison || undefined, notes });
    setPendingNotes(prev => { const p = { ...prev }; delete p[ligneId]; return p; });
  };

  if (isLoading || !inventaire) return <PageSpinner />;

  const lignes = inventaire.lignes ?? [];
  const isEditable = inventaire.statut === 'EN_COURS';
  const isValide  = inventaire.statut === 'VALIDE';
  const isApplique = inventaire.statut === 'APPLIQUE';

  const saisies    = lignes.filter(l => l.qtePhysique !== null).length;
  const nonSaisies = lignes.length - saisies;
  const avecEcart  = lignes.filter(l => l.ecart !== null && l.ecart !== 0).length;
  const ecartPositif = lignes.filter(l => (l.ecart ?? 0) > 0).length;
  const ecartNegatif = lignes.filter(l => (l.ecart ?? 0) < 0).length;
  const progressPct  = lignes.length > 0 ? Math.round((saisies / lignes.length) * 100) : 0;

  const filtered = lignes.filter(l => {
    if (search) {
      const q = search.toLowerCase();
      if (!l.medicament.dci.toLowerCase().includes(q) && !(l.medicament.nomCommercial?.toLowerCase().includes(q) ?? false)) return false;
    }
    if (filterEcart === 'saisies')     return l.qtePhysique !== null;
    if (filterEcart === 'non_saisies') return l.qtePhysique === null;
    if (filterEcart === 'ecart_pos')   return (l.ecart ?? 0) > 0;
    if (filterEcart === 'ecart_neg')   return (l.ecart ?? 0) < 0;
    return true;
  });

  // ── Status badge config ────────────────────────────────────────────────────

  const statusCfg = {
    EN_COURS: { label: 'En cours',    icon: Clock,        cls: 'bg-amber-100 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/40' },
    VALIDE:   { label: 'Validé',      icon: CheckCircle2, cls: 'bg-blue-100 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800/40' },
    APPLIQUE: { label: 'Appliqué',    icon: PackageCheck, cls: 'bg-emerald-100 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40' },
    ANNULE:   { label: 'Annulé',      icon: XCircle,      cls: 'bg-[var(--card-hover)] text-[var(--text-faint)] border-[var(--border)]' },
  }[inventaire.statut];
  const StatusIcon = statusCfg.icon;

  return (
    <div className="flex flex-col h-full">
      <Header
        title={TYPE_LABELS[inventaire.type]}
        breadcrumbs={[
          { label: 'Pharmacie' },
          { label: 'Inventaires', href: '/stock/inventaires' },
          { label: `#${inventaire.id}` },
        ]}
      />

      <div className="flex-1 overflow-auto p-6 lg:p-8 space-y-5">

        {/* ── Barre d'actions ──────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
          className="flex items-center justify-between flex-wrap gap-3">

          {/* Left — back + identity + status */}
          <div className="flex items-center gap-3 flex-wrap">
            <button onClick={() => router.back()}
              className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors">
              <ArrowLeft size={14} /> Retour
            </button>
            <div className="w-px h-4 bg-[var(--border)]" />
            <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border', statusCfg.cls)}>
              <StatusIcon size={11} className={isEditable ? 'animate-pulse' : ''} />
              {statusCfg.label}
            </span>
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <Calendar size={12} className="text-[var(--text-faint)]" />
              Débuté le {new Date(inventaire.dateDebut).toLocaleDateString('fr-FR')}
              {inventaire.dateFin && ` · terminé le ${new Date(inventaire.dateFin).toLocaleDateString('fr-FR')}`}
            </div>
            {inventaire.reference && (
              <span className="text-xs font-mono text-[var(--text-faint)] bg-[var(--card-hover)] border border-[var(--border)] px-2 py-0.5 rounded-lg">
                {inventaire.reference}
              </span>
            )}
          </div>

          {/* Right — export + actions */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Exports */}
            <button onClick={() => exportExcel(inventaire)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border)] text-[var(--text-muted)] hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 hover:border-emerald-300 transition-all">
              <Download size={13} /> Excel
            </button>
            <button onClick={() => exportPDF(inventaire)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border)] text-[var(--text-muted)] hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/20 hover:border-blue-300 transition-all">
              <FileText size={13} /> PDF
            </button>

            {/* Separator + destructive: visible for all states except ANNULE alone */}
            <div className="w-px h-5 bg-[var(--border)]" />
            <button onClick={() => { setMutError(''); setShowSupprimerConfirm(true); }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border)] text-[var(--text-muted)] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 hover:border-red-300 transition-all">
              <Trash2 size={13} /> Supprimer
            </button>

            {/* Primary action */}
            {isEditable && (
              <button onClick={() => { setMutError(''); setShowValiderConfirm(true); }}
                disabled={validerMutation.isPending || saisies === 0}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 text-white text-sm font-semibold hover:bg-amber-600 transition-colors disabled:opacity-40 shadow-sm shadow-amber-500/25">
                <CheckCircle2 size={15} />
                Valider l'inventaire
                {saisies > 0 && (
                  <span className="bg-white/25 text-white text-xs px-1.5 py-0.5 rounded-md font-bold">{progressPct}%</span>
                )}
              </button>
            )}

            {isValide && (
              <button onClick={() => { setMutError(''); setShowAppliquerConfirm(true); }}
                disabled={appliquerMutation.isPending}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 text-white text-sm font-semibold hover:bg-emerald-600 transition-colors disabled:opacity-40 shadow-sm shadow-emerald-500/25">
                <PackageCheck size={15} />
                Appliquer au stock
              </button>
            )}

            {isApplique && (
              <div className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40">
                <PackageCheck size={14} /> Appliqué au stock
              </div>
            )}

            {inventaire.statut === 'ANNULE' && (
              <button onClick={() => { setMutError(''); reactiverMutation.mutate(); }}
                disabled={reactiverMutation.isPending}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-500 text-white text-sm font-semibold hover:bg-blue-600 transition-colors disabled:opacity-40 shadow-sm shadow-blue-500/25">
                <RefreshCw size={15} className={reactiverMutation.isPending ? 'animate-spin' : ''} />
                {reactiverMutation.isPending ? 'Réactivation…' : 'Réactiver'}
              </button>
            )}
          </div>
        </motion.div>

        {/* Guide */}
        {(isEditable || isValide) && <HelpPanel statut={inventaire.statut} />}

        {/* Bannière "VALIDE — en attente d'application" */}
        {isValide && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/30">
            <AlertTriangle size={16} className="text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Inventaire validé — stock non encore mis à jour</p>
              <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                Les quantités ont été vérifiées. Cliquez sur <strong>Appliquer au stock</strong> pour enregistrer définitivement les corrections.
              </p>
            </div>
          </motion.div>
        )}

        {/* Barre de progression (EN_COURS) */}
        {isEditable && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <Card>
              <CardBody>
                <div className="flex items-center gap-4 mb-4 flex-wrap">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-[var(--card-hover)] flex items-center justify-center">
                      <span className="text-lg font-black text-[var(--text)]">{progressPct}%</span>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[var(--text)]">{saisies} / {lignes.length} médicaments saisis</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {nonSaisies > 0 ? `${nonSaisies} restant${nonSaisies > 1 ? 's' : ''} à compter` : 'Tous les médicaments ont été saisis ✓'}
                      </p>
                    </div>
                  </div>
                  <div className="w-px h-10 bg-[var(--border)] hidden md:block" />
                  <div className="flex items-center gap-4">
                    <button onClick={() => setFilterEcart(filterEcart === 'ecart_pos' ? 'all' : 'ecart_pos')}
                      className={cn('flex items-center gap-2 px-3 py-2 rounded-xl transition-all text-sm',
                        filterEcart === 'ecart_pos' ? 'bg-emerald-100 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400' : 'hover:bg-[var(--card-hover)] text-[var(--text-muted)]')}>
                      <TrendingUp size={14} className="text-emerald-500" />
                      <span className="font-bold tabular-nums">{ecartPositif}</span>
                      <span className="text-xs">gain{ecartPositif > 1 ? 's' : ''}</span>
                    </button>
                    <button onClick={() => setFilterEcart(filterEcart === 'ecart_neg' ? 'all' : 'ecart_neg')}
                      className={cn('flex items-center gap-2 px-3 py-2 rounded-xl transition-all text-sm',
                        filterEcart === 'ecart_neg' ? 'bg-red-100 dark:bg-red-950/30 text-red-700 dark:text-red-400' : 'hover:bg-[var(--card-hover)] text-[var(--text-muted)]')}>
                      <TrendingDown size={14} className="text-red-500" />
                      <span className="font-bold tabular-nums">{ecartNegatif}</span>
                      <span className="text-xs">perte{ecartNegatif > 1 ? 's' : ''}</span>
                    </button>
                    {avecEcart > 0 && (
                      <div className="flex items-center gap-1 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/20 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800/30">
                        <AlertTriangle size={11} />
                        {avecEcart} écart{avecEcart > 1 ? 's' : ''}
                      </div>
                    )}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[var(--text-faint)]">
                    <span>Progression de la saisie</span><span>{saisies}/{lignes.length}</span>
                  </div>
                  <div className="h-2.5 bg-[var(--card-hover)] rounded-full overflow-hidden">
                    <motion.div
                      className={cn('h-full rounded-full', progressPct === 100 ? 'bg-emerald-500' : 'bg-gradient-to-r from-blue-500 to-teal-500')}
                      initial={{ width: 0 }} animate={{ width: `${progressPct}%` }}
                      transition={{ duration: 0.6, ease: 'easeOut' }}
                    />
                  </div>
                </div>
              </CardBody>
            </Card>
          </motion.div>
        )}

        {/* Résumé validé / appliqué */}
        {(isValide || isApplique) && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Médicaments', value: lignes.length, icon: BarChart3, color: 'blue' },
                { label: 'Sans écart', value: lignes.filter(l => l.ecart === 0 && l.qtePhysique !== null).length, icon: CheckCircle2, color: 'emerald' },
                { label: 'Gains', value: ecartPositif, icon: TrendingUp, color: 'teal' },
                { label: 'Pertes', value: ecartNegatif, icon: TrendingDown, color: 'red' },
              ].map(({ label, value, icon: Icon, color }) => (
                <Card key={label}>
                  <div className="p-4 flex items-center gap-3">
                    <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
                      color === 'blue' && 'bg-blue-100 dark:bg-blue-950/30 text-blue-600',
                      color === 'emerald' && 'bg-emerald-100 dark:bg-emerald-950/30 text-emerald-600',
                      color === 'teal' && 'bg-teal-100 dark:bg-teal-950/30 text-teal-600',
                      color === 'red' && 'bg-red-100 dark:bg-red-950/30 text-red-500',
                    )}><Icon size={15} /></div>
                    <div>
                      <p className="text-xl font-black text-[var(--text)] tabular-nums">{value}</p>
                      <p className="text-xs text-[var(--text-muted)]">{label}</p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
            {(inventaire.valeurComptable != null || inventaire.valeurVente != null) && (
              <div className="grid grid-cols-2 gap-4">
                {inventaire.valeurComptable != null && (
                  <Card><div className="p-4">
                    <p className="text-xs text-[var(--text-muted)] uppercase tracking-wider font-semibold mb-1">Valeur comptable (achat)</p>
                    <p className="text-2xl font-black text-[var(--text)] tabular-nums">{Math.round(inventaire.valeurComptable).toLocaleString('fr-FR')} <span className="text-sm font-normal text-[var(--text-muted)]">FCFA</span></p>
                  </div></Card>
                )}
                {inventaire.valeurVente != null && (
                  <Card><div className="p-4">
                    <p className="text-xs text-[var(--text-muted)] uppercase tracking-wider font-semibold mb-1">Valeur de vente (PV)</p>
                    <p className="text-2xl font-black text-emerald-600 tabular-nums">{Math.round(inventaire.valeurVente).toLocaleString('fr-FR')} <span className="text-sm font-normal text-[var(--text-muted)]">FCFA</span></p>
                  </div></Card>
                )}
              </div>
            )}
          </motion.div>
        )}

        {/* Filtres */}
        <div className="flex gap-3 flex-wrap items-center">
          <div className="relative">
            <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-faint)] pointer-events-none" />
            <input type="text" placeholder="Rechercher un médicament…" value={search} onChange={e => setSearch(e.target.value)}
              className="pl-8 pr-3 py-2 text-xs bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)] rounded-xl text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 transition-all min-w-[220px]"
            />
          </div>
          <div className="relative">
            <select value={filterEcart} onChange={e => setFilterEcart(e.target.value as typeof filterEcart)}
              className="pl-3 pr-7 py-2 text-xs bg-[var(--surface)] dark:bg-[var(--card)] border border-[var(--border)] rounded-xl text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 transition-all appearance-none cursor-pointer">
              <option value="all">Toutes les lignes ({lignes.length})</option>
              <option value="non_saisies">Non saisies ({nonSaisies})</option>
              <option value="saisies">Saisies ({saisies})</option>
              <option value="ecart_pos">Gains ({ecartPositif})</option>
              <option value="ecart_neg">Pertes ({ecartNegatif})</option>
            </select>
            <ChevronDown size={10} className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-faint)] pointer-events-none" />
          </div>
          {(search || filterEcart !== 'all') && (
            <button onClick={() => { setSearch(''); setFilterEcart('all'); }} className="text-xs text-[var(--text-faint)] hover:text-[var(--danger)] transition-colors">
              Réinitialiser
            </button>
          )}
          <span className="ml-auto text-xs text-[var(--text-faint)]">{filtered.length} médicament{filtered.length > 1 ? 's' : ''} affichés</span>
        </div>

        {/* Table */}
        <Card>
          {isEditable && (
            <div className="px-5 pt-4 pb-2">
              <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                <Eye size={11} />
                Saisissez la <strong>Qté physique</strong> — <kbd className="px-1 py-0.5 rounded bg-[var(--card-hover)] border border-[var(--border)] font-mono">Entrée</kbd> ou clic ailleurs pour sauvegarder. Les saisies sont conservées si vous quittez la page.
              </p>
            </div>
          )}
          <CardBody className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[var(--card-hover)] border-b border-[var(--border)]">
                    <th className="text-left px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Médicament</th>
                    <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                      <span title="Ce que le système enregistre" className="flex items-center justify-center gap-1 cursor-help">Qté virtuelle<Info size={10} className="opacity-60" /></span>
                    </th>
                    <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                      <span title="Ce que vous avez compté" className="flex items-center justify-center gap-1 cursor-help">Qté physique<Info size={10} className="opacity-60" /></span>
                    </th>
                    <th className="text-center px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                      <span title="physique − virtuelle" className="flex items-center justify-center gap-1 cursor-help">Écart<Info size={10} className="opacity-60" /></span>
                    </th>
                    <th className="px-4 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden xl:table-cell text-left">Raison écart</th>
                    <th className="px-6 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider hidden lg:table-cell text-left">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {filtered.map((ligne, i) => {
                    const pendingVal = pending[ligne.id];
                    const displayQte = pendingVal !== undefined ? pendingVal : (ligne.qtePhysique !== null ? String(ligne.qtePhysique) : '');
                    const ecart = pendingVal !== undefined ? Number(pendingVal) - ligne.qteVirtuelle : ligne.ecart;
                    const hasEcart = ecart !== null && ecart !== 0;
                    const isAlertStock = ligne.qteVirtuelle <= ligne.medicament.stockSecurite;
                    const notesDisplay = pendingNotes[ligne.id] !== undefined ? pendingNotes[ligne.id] : (ligne.notes ?? '');

                    return (
                      <motion.tr key={ligne.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.006 }}
                        className={cn('hover:bg-[var(--card-hover)] transition-colors',
                          hasEcart && 'bg-amber-50/20 dark:bg-amber-950/5',
                          ligne.qtePhysique !== null && !hasEcart && 'bg-emerald-50/10 dark:bg-emerald-950/5',
                        )}>
                        {/* Médicament */}
                        <td className="px-6 py-3">
                          <div className="flex items-start gap-2">
                            {isAlertStock && <AlertTriangle size={12} className="text-red-400 shrink-0 mt-0.5" title="Stock sous le seuil de sécurité" />}
                            <div>
                              <p className="font-semibold text-[var(--text)] text-sm">{ligne.medicament.dci}</p>
                              {ligne.medicament.nomCommercial && <p className="text-xs text-[var(--text-faint)]">{ligne.medicament.nomCommercial}</p>}
                            </div>
                          </div>
                        </td>

                        {/* Qté virtuelle */}
                        <td className="px-4 py-3 text-center">
                          <span className={cn('text-base font-bold tabular-nums',
                            ligne.qteVirtuelle === 0 ? 'text-red-500' :
                            ligne.qteVirtuelle <= ligne.medicament.stockSecurite ? 'text-red-400' :
                            ligne.qteVirtuelle <= ligne.medicament.stockMinimal ? 'text-amber-500' : 'text-[var(--text)]')}>
                            {ligne.qteVirtuelle}
                          </span>
                          {ligne.qteVirtuelle === 0 && <p className="text-xs text-red-400 mt-0.5">Rupture</p>}
                        </td>

                        {/* Qté physique */}
                        <td className="px-4 py-3 text-center">
                          {isEditable ? (
                            <div className="flex flex-col items-center gap-1">
                              <input type="number" min={0} value={displayQte}
                                onChange={e => setPending(prev => ({ ...prev, [ligne.id]: e.target.value }))}
                                onBlur={() => handleBlurSave(ligne.id)}
                                onKeyDown={e => e.key === 'Enter' && handleBlurSave(ligne.id)}
                                placeholder="—"
                                className={cn('w-20 text-center px-2 py-1.5 text-sm rounded-xl border-2 transition-all focus:outline-none focus:ring-2',
                                  'bg-[var(--surface)] dark:bg-[var(--card)] text-[var(--text)]',
                                  ligne.qtePhysique !== null ? 'border-emerald-400/60 focus:ring-emerald-400/20 focus:border-emerald-400' : 'border-[var(--border)] focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/40',
                                )}
                              />
                              {ligne.qtePhysique !== null && <CheckCircle2 size={10} className="text-emerald-500" />}
                            </div>
                          ) : (
                            <span className="text-base font-bold tabular-nums text-[var(--text)]">
                              {ligne.qtePhysique ?? <Minus size={14} className="mx-auto text-[var(--text-faint)]" />}
                            </span>
                          )}
                        </td>

                        {/* Écart */}
                        <td className="px-4 py-3 text-center">
                          {ecart === null || (pendingVal === undefined && ligne.qtePhysique === null) ? (
                            <Minus size={14} className="mx-auto text-[var(--text-faint)]" />
                          ) : ecart === 0 ? (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20 px-2 py-0.5 rounded-lg">
                              <CheckCircle2 size={10} /> Conforme
                            </span>
                          ) : (
                            <div>
                              <span className={cn('inline-flex items-center gap-1 text-sm font-black tabular-nums px-2.5 py-1 rounded-xl',
                                ecart > 0 ? 'text-emerald-700 bg-emerald-100 dark:bg-emerald-950/30 dark:text-emerald-400' : 'text-red-700 bg-red-100 dark:bg-red-950/30 dark:text-red-400')}>
                                {ecart > 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                                {ecart > 0 ? '+' : ''}{ecart}
                              </span>
                              <p className="text-xs text-[var(--text-faint)] mt-0.5">{ecart > 0 ? 'à ajouter' : 'à retirer'}</p>
                            </div>
                          )}
                        </td>

                        {/* Raison écart */}
                        <td className="px-4 py-3 hidden xl:table-cell">
                          {isEditable && hasEcart ? (
                            <select
                              value={pendingRaison[ligne.id] ?? ligne.raisonEcart ?? ''}
                              onChange={e => {
                                const v = e.target.value as RaisonEcart | '';
                                setPendingRaison(prev => ({ ...prev, [ligne.id]: v }));
                                if (ligne.qtePhysique !== null) {
                                  api.patch(`/inventaires/${inventaireId}/lignes/${ligne.id}`, {
                                    qtePhysique: ligne.qtePhysique,
                                    ...(v ? { raisonEcart: v } : {}),
                                  }).then(() => queryClient.invalidateQueries({ queryKey: ['inventaire', inventaireId] }));
                                }
                              }}
                              className="text-xs px-2 py-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]/20 w-full max-w-[180px]"
                            >
                              <option value="">— Raison —</option>
                              {(Object.entries(RAISON_LABELS) as [RaisonEcart, string][]).map(([k, v]) => (
                                <option key={k} value={k}>{v}</option>
                              ))}
                            </select>
                          ) : ligne.raisonEcart ? (
                            <span className="text-xs text-[var(--text-muted)]">{RAISON_LABELS[ligne.raisonEcart]}</span>
                          ) : (
                            <span className="text-[var(--text-faint)]">—</span>
                          )}
                        </td>

                        {/* Notes */}
                        <td className="px-6 py-3 hidden lg:table-cell">
                          {isEditable ? (
                            <input
                              type="text"
                              value={notesDisplay}
                              onChange={e => setPendingNotes(prev => ({ ...prev, [ligne.id]: e.target.value }))}
                              onBlur={() => handleNotesSave(ligne.id, ligne.qtePhysique)}
                              onKeyDown={e => e.key === 'Enter' && handleNotesSave(ligne.id, ligne.qtePhysique)}
                              placeholder="Observation…"
                              className="w-full text-xs px-2 py-1 rounded-lg border border-transparent bg-transparent hover:border-[var(--border)] focus:border-[var(--border)] focus:bg-[var(--surface)] text-[var(--text-muted)] focus:text-[var(--text)] focus:outline-none transition-all placeholder:text-[var(--text-faint)] min-w-[120px]"
                            />
                          ) : (
                            <span className="text-xs text-[var(--text-muted)]">{ligne.notes ?? <span className="text-[var(--text-faint)]">—</span>}</span>
                          )}
                        </td>
                      </motion.tr>
                    );
                  })}
                  {filtered.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-12 text-center">
                      <Search size={24} className="mx-auto mb-2 opacity-20" />
                      <p className="text-sm text-[var(--text-muted)]">Aucune ligne ne correspond aux filtres</p>
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>

        {mutError && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30 text-red-700 dark:text-red-400">
            <AlertTriangle size={15} className="shrink-0 mt-0.5" />
            <p className="text-sm">{mutError}</p>
          </motion.div>
        )}
      </div>

      {/* ── Modal valider ──────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showValiderConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowValiderConfirm(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-[var(--card)] rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/30 flex items-center justify-center mx-auto">
                <CheckCircle2 size={22} className="text-amber-500" />
              </div>
              <div className="text-center">
                <h2 className="text-base font-bold text-[var(--text)]">Valider l'inventaire ?</h2>
                <p className="text-sm text-[var(--text-muted)] mt-2 leading-relaxed">
                  Les quantités seront verrouillées. Le stock <strong>ne sera pas encore modifié</strong> — il faudra ensuite cliquer sur <em>Appliquer au stock</em>.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {ecartPositif > 0 && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/30 text-center">
                    <p className="text-xl font-black text-emerald-600">+{ecartPositif}</p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">gain(s) détecté(s)</p>
                  </div>
                )}
                {ecartNegatif > 0 && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30 text-center">
                    <p className="text-xl font-black text-red-600">{ecartNegatif}</p>
                    <p className="text-xs text-red-700 dark:text-red-400">perte(s) détectée(s)</p>
                  </div>
                )}
                {avecEcart === 0 && (
                  <div className="col-span-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/30 text-center">
                    <p className="text-sm font-bold text-emerald-600">Inventaire conforme — aucun écart</p>
                  </div>
                )}
              </div>
              {nonSaisies > 0 && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/30">
                  <AlertTriangle size={12} className="text-amber-500 shrink-0" />
                  <p className="text-xs text-amber-700 dark:text-amber-300/80">
                    {nonSaisies} médicament{nonSaisies > 1 ? 's' : ''} non saisi{nonSaisies > 1 ? 's' : ''} — traité{nonSaisies > 1 ? 's' : ''} comme sans écart.
                  </p>
                </div>
              )}
              <div className="flex gap-3">
                <button onClick={() => setShowValiderConfirm(false)}
                  className="flex-1 py-2 rounded-xl text-sm text-[var(--text-muted)] hover:bg-[var(--card-hover)] border border-[var(--border)] transition-colors">
                  Vérifier encore
                </button>
                <button onClick={() => validerMutation.mutate()} disabled={validerMutation.isPending}
                  className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
                  <CheckCircle2 size={14} />
                  {validerMutation.isPending ? 'Validation…' : 'Confirmer'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Modal appliquer au stock ────────────────────────────────────────── */}
      <AnimatePresence>
        {showAppliquerConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowAppliquerConfirm(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-[var(--card)] rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/30 flex items-center justify-center mx-auto">
                <PackageCheck size={22} className="text-emerald-500" />
              </div>
              <div className="text-center">
                <h2 className="text-base font-bold text-[var(--text)]">Appliquer les corrections au stock ?</h2>
                <p className="text-sm text-[var(--text-muted)] mt-2 leading-relaxed">
                  Cette action est <strong>irréversible</strong>. Les écarts seront appliqués sur le stock réel selon la méthode FEFO.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {ecartPositif > 0 && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/30 text-center">
                    <p className="text-xl font-black text-emerald-600">+{ecartPositif}</p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">lot(s) à créditer</p>
                  </div>
                )}
                {ecartNegatif > 0 && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30 text-center">
                    <p className="text-xl font-black text-red-600">{ecartNegatif}</p>
                    <p className="text-xs text-red-700 dark:text-red-400">lot(s) à débiter (FEFO)</p>
                  </div>
                )}
                {avecEcart === 0 && (
                  <div className="col-span-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/30 text-center">
                    <p className="text-sm font-bold text-emerald-600">Aucune correction à appliquer</p>
                  </div>
                )}
              </div>
              <div className="flex gap-3">
                <button onClick={() => setShowAppliquerConfirm(false)}
                  className="flex-1 py-2 rounded-xl text-sm text-[var(--text-muted)] hover:bg-[var(--card-hover)] border border-[var(--border)] transition-colors">
                  Annuler
                </button>
                <button onClick={() => appliquerMutation.mutate()} disabled={appliquerMutation.isPending}
                  className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
                  <PackageCheck size={14} />
                  {appliquerMutation.isPending ? 'Application…' : 'Appliquer au stock'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Modal supprimer ─────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showSupprimerConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowSupprimerConfirm(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-[var(--card)] rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-red-100 dark:bg-red-950/30 flex items-center justify-center mx-auto">
                <Trash2 size={22} className="text-red-500" />
              </div>
              <div className="text-center">
                <h2 className="text-base font-bold text-[var(--text)]">Supprimer l'inventaire ?</h2>
                <p className="text-sm text-[var(--text-muted)] mt-2 leading-relaxed">
                  {isApplique
                    ? 'Cet inventaire a déjà été appliqué au stock. La suppression va <strong>inverser toutes les corrections</strong> (gains supprimés, pertes restaurées).'
                    : 'L\'inventaire et toutes ses lignes seront supprimés définitivement. Aucune modification de stock ne sera effectuée.'}
                </p>
              </div>
              {isApplique && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30">
                  <AlertTriangle size={13} className="text-red-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-red-700 dark:text-red-400">
                    Cette action est irréversible. Le stock sera recalculé après inversion des corrections.
                  </p>
                </div>
              )}
              {mutError && (
                <p className="text-xs text-red-500 flex items-center gap-1"><AlertTriangle size={11} /> {mutError}</p>
              )}
              <div className="flex gap-3">
                <button onClick={() => setShowSupprimerConfirm(false)}
                  className="flex-1 py-2 rounded-xl text-sm text-[var(--text-muted)] hover:bg-[var(--card-hover)] border border-[var(--border)] transition-colors">
                  Annuler
                </button>
                <button onClick={() => supprimerMutation.mutate()} disabled={supprimerMutation.isPending}
                  className="flex-1 py-2 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
                  <Trash2 size={14} />
                  {supprimerMutation.isPending ? 'Suppression…' : 'Confirmer la suppression'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
