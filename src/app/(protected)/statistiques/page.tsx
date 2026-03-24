'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ReportGeneratorWidget } from '@/components/dashboard/ReportGeneratorWidget';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { PageSpinner } from '@/components/ui/Spinner';
import { formatDate } from '@/lib/utils';
import {
  Stethoscope, Pill, BedDouble, FolderOpen, RotateCcw,
  Package, FlaskConical, AlertTriangle, TrendingUp, ShoppingCart,
  HeartPulse, Activity, CalendarClock, ClipboardList,
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from 'recharts';

// ── Types ────────────────────────────────────────────────────────────────────

interface MedicalStats {
  rendezVous: {
    aVenir: number;
    prochains30j: { id: number; prochainRdv: string; dossier?: { ncs?: string | null; prenomEtudiant?: string | null; nomEtudiant?: string | null; patient?: { nom: string; prenom: string } | null } | null }[];
  };
  hospitalisationsEnCours: number;
  pathologies: {
    topCodes: { code: string | null; count: number }[];
    topCategories: { categorie: string | null; count: number }[];
    tauxCodage: number;
    total12mois: number;
    avecCode: number;
  };
  morbiditeMensuelle: { label: string; total: number; avecDiagnostic: number; avecPathologie: number }[];
}

interface ExtendedStats {
  medical: {
    totaux: {
      consultations: number;
      prescriptions: number;
      hospitalisations: number;
      dossiers: number;
      prescriptionsARenouveler: number;
    };
    repartitionType: { medicale: number; dentaire: number; psychoSociale: number };
    repartitionSexe: { masculin: number; feminin: number };
    consultationsParMois: { label: string; total: number; medicale: number; dentaire: number; psychoSociale: number }[];
    prescriptionsParMois: { label: string; total: number; aRenouveler: number }[];
    hospitalisationsParMois: { label: string; total: number }[];
  };
  pharmacie: {
    totaux: {
      medicamentsActifs: number;
      lotsActifs: number;
      lotsProchesPeremption: number;
      valeurStock: number;
      medicamentsEnAlerte: number;
    };
    stockParCategorie: { categorie: string; medicaments: number; stock: number }[];
    topMedicaments: { dci: string; nomCommercial: string | null; stockActuel: number; categorieTherapeutique: string; prixVente: number | null }[];
    lotsProchesPeremption: { id: number; medicament: string; numeroLot: string | null; datePeremption: string | null; quantite: number }[];
    mouvementsParMois: { label: string; entrees: number; sorties: number }[];
    ventesParMois: { label: string; montant: number; count: number }[];
    analyseABC?: {
      totalValeur: number;
      periodeJours: number;
      items: { id: number; dci: string; nomCommercial: string | null; quantite: number; valeur: number; pctCumul: number; classe: 'A' | 'B' | 'C' }[];
      resume: { A: number; B: number; C: number; total: number };
    };
  };
}

// ── Palette ───────────────────────────────────────────────────────────────────

const C = {
  blue: '#3b82f6',
  emerald: '#10b981',
  violet: '#8b5cf6',
  amber: '#f59e0b',
  rose: '#f43f5e',
  cyan: '#06b6d4',
  orange: '#f97316',
  teal: '#14b8a6',
};

// ── Shared Tooltip ────────────────────────────────────────────────────────────

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl px-3.5 py-3 shadow-xl text-xs">
      <p className="font-semibold text-[var(--text)] mb-2">{label}</p>
      {payload.map((p: any) => (
        <div key={p.name} className="flex items-center gap-2 mt-1">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ background: p.color || p.fill }} />
          <span className="text-[var(--text-muted)]">{p.name}</span>
          <span className="font-bold text-[var(--text)] ml-auto pl-3">{typeof p.value === 'number' ? p.value.toLocaleString('fr-FR') : p.value}</span>
        </div>
      ))}
    </div>
  );
}

function PieTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl px-3 py-2.5 shadow-xl text-xs">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full" style={{ background: payload[0].payload.fill }} />
        <span className="text-[var(--text-muted)]">{payload[0].name}</span>
        <span className="font-bold text-[var(--text)] ml-2">{payload[0].value.toLocaleString('fr-FR')}</span>
      </div>
    </div>
  );
}

// ── KPI Card ──────────────────────────────────────────────────────────────────

function KpiCard({ label, value, sub, icon: Icon, gradient, i }: {
  label: string; value: string | number; sub?: string;
  icon: React.ElementType; gradient: string; i: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.06, duration: 0.4 }}
      className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 relative overflow-hidden"
    >
      <div className={`absolute -top-6 -right-6 w-24 h-24 rounded-full blur-2xl opacity-15 ${gradient}`} />
      <div className={`w-10 h-10 rounded-xl ${gradient} flex items-center justify-center mb-4 shadow-lg`}>
        <Icon size={18} className="text-white" />
      </div>
      <p className="text-2xl font-bold text-[var(--text)] tabular-nums">
        {typeof value === 'number' ? value.toLocaleString('fr-FR') : value}
      </p>
      <p className="text-sm text-[var(--text-muted)] mt-0.5">{label}</p>
      {sub && <p className="text-[11px] text-[var(--text-faint)] mt-1">{sub}</p>}
    </motion.div>
  );
}

// ── Chart Card ────────────────────────────────────────────────────────────────

function ChartCard({ title, sub, children, delay = 0 }: {
  title: string; sub?: string; children: React.ReactNode; delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.45 }}
      className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6"
    >
      <h3 className="text-sm font-bold text-[var(--text)]">{title}</h3>
      {sub && <p className="text-xs text-[var(--text-muted)] mt-0.5 mb-5">{sub}</p>}
      {!sub && <div className="mb-5" />}
      {children}
    </motion.div>
  );
}

// ── Medical Section ───────────────────────────────────────────────────────────

function MedicalSection({ data }: { data: ExtendedStats['medical'] }) {
  const { totaux, repartitionType, repartitionSexe, consultationsParMois, prescriptionsParMois, hospitalisationsParMois } = data;

  const totalType = repartitionType.medicale + repartitionType.dentaire + repartitionType.psychoSociale;
  const typeDonut = [
    { name: 'Médicale', value: repartitionType.medicale, fill: C.blue },
    { name: 'Dentaire', value: repartitionType.dentaire, fill: C.violet },
    { name: 'Psycho-sociale', value: repartitionType.psychoSociale, fill: C.emerald },
  ];

  const totalSexe = repartitionSexe.masculin + repartitionSexe.feminin;
  const sexeDonut = [
    { name: 'Masculin', value: repartitionSexe.masculin, fill: C.blue },
    { name: 'Féminin', value: repartitionSexe.feminin, fill: C.rose },
  ];

  return (
    <div className="space-y-6">
      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard label="Consultations" value={totaux.consultations} icon={Stethoscope} gradient="bg-gradient-to-br from-blue-500 to-cyan-600" i={0} />
        <KpiCard label="Prescriptions" value={totaux.prescriptions} sub={`${totaux.prescriptionsARenouveler} à renouveler`} icon={Pill} gradient="bg-gradient-to-br from-violet-500 to-purple-600" i={1} />
        <KpiCard label="Hospitalisations" value={totaux.hospitalisations} icon={BedDouble} gradient="bg-gradient-to-br from-rose-500 to-pink-600" i={2} />
        <KpiCard label="Dossiers médicaux" value={totaux.dossiers} icon={FolderOpen} gradient="bg-gradient-to-br from-emerald-500 to-teal-600" i={3} />
        <KpiCard label="À renouveler" value={totaux.prescriptionsARenouveler} sub={`sur ${totaux.prescriptions} prescriptions`} icon={RotateCcw} gradient="bg-gradient-to-br from-amber-500 to-orange-600" i={4} />
      </div>

      {/* Consultations par mois */}
      <ChartCard title="Évolution des consultations" sub="12 derniers mois — par type" delay={0.1}>
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={consultationsParMois} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
            <defs>
              <linearGradient id="gBlue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={C.blue} stopOpacity={0.25} />
                <stop offset="95%" stopColor={C.blue} stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gViolet" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={C.violet} stopOpacity={0.25} />
                <stop offset="95%" stopColor={C.violet} stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gEmerald" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={C.emerald} stopOpacity={0.25} />
                <stop offset="95%" stopColor={C.emerald} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'var(--border)', strokeWidth: 1 }} />
            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: 'var(--text-muted)' }} />
            <Area type="monotone" dataKey="medicale" name="Médicale" stroke={C.blue} strokeWidth={2} fill="url(#gBlue)" dot={{ fill: C.blue, r: 2.5, strokeWidth: 0 }} activeDot={{ r: 4 }} />
            <Area type="monotone" dataKey="dentaire" name="Dentaire" stroke={C.violet} strokeWidth={2} fill="url(#gViolet)" dot={{ fill: C.violet, r: 2.5, strokeWidth: 0 }} activeDot={{ r: 4 }} />
            <Area type="monotone" dataKey="psychoSociale" name="Psycho-sociale" stroke={C.emerald} strokeWidth={2} fill="url(#gEmerald)" dot={{ fill: C.emerald, r: 2.5, strokeWidth: 0 }} activeDot={{ r: 4 }} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Type + Gender row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Type donut */}
        <ChartCard title="Répartition par type" sub="Total sur la période" delay={0.15}>
          <div className="flex items-center gap-6">
            <ResponsiveContainer width="45%" height={160}>
              <PieChart>
                <Pie data={typeDonut} cx="50%" cy="50%" innerRadius={42} outerRadius={68} paddingAngle={3} dataKey="value" stroke="none">
                  {typeDonut.map((e, i) => <Cell key={i} fill={e.fill} />)}
                </Pie>
                <Tooltip content={<PieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex-1 space-y-3">
              {typeDonut.map(({ name, value, fill }) => (
                <div key={name} className="flex items-center gap-3">
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: fill }} />
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between mb-1">
                      <span className="text-xs font-medium text-[var(--text)]">{name}</span>
                      <span className="text-xs font-bold text-[var(--text)]">{value}</span>
                    </div>
                    <div className="h-1.5 bg-[var(--border)] rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: totalType ? `${(value / totalType) * 100}%` : '0%', backgroundColor: fill }} />
                    </div>
                  </div>
                </div>
              ))}
              <p className="text-xs text-[var(--text-muted)] pt-1">{totalType} consultations au total</p>
            </div>
          </div>
        </ChartCard>

        {/* Sex donut (patients locaux) */}
        <ChartCard title="Répartition par sexe" sub="Patients locaux (hors étudiants eCampus)" delay={0.2}>
          <div className="flex items-center gap-6">
            <ResponsiveContainer width="45%" height={160}>
              <PieChart>
                <Pie data={sexeDonut} cx="50%" cy="50%" innerRadius={42} outerRadius={68} paddingAngle={3} dataKey="value" stroke="none">
                  {sexeDonut.map((e, i) => <Cell key={i} fill={e.fill} />)}
                </Pie>
                <Tooltip content={<PieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex-1 space-y-3">
              {sexeDonut.map(({ name, value, fill }) => (
                <div key={name} className="flex items-center gap-3">
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: fill }} />
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between mb-1">
                      <span className="text-xs font-medium text-[var(--text)]">{name}</span>
                      <span className="text-xs font-bold text-[var(--text)]">{value}</span>
                    </div>
                    <div className="h-1.5 bg-[var(--border)] rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: totalSexe ? `${(value / totalSexe) * 100}%` : '0%', backgroundColor: fill }} />
                    </div>
                  </div>
                </div>
              ))}
              <p className="text-xs text-[var(--text-muted)] pt-1">{totalSexe} patients au total</p>
            </div>
          </div>
        </ChartCard>
      </div>

      {/* Prescriptions par mois */}
      <ChartCard title="Évolution des prescriptions" sub="12 derniers mois — total et à renouveler" delay={0.25}>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={prescriptionsParMois} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--border)', opacity: 0.4 }} />
            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: 'var(--text-muted)' }} />
            <Bar dataKey="total" name="Total" fill={C.violet} radius={[4, 4, 0, 0]} maxBarSize={32} />
            <Bar dataKey="aRenouveler" name="À renouveler" fill={C.amber} radius={[4, 4, 0, 0]} maxBarSize={32} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Hospitalisations par mois */}
      <ChartCard title="Hospitalisations par mois" sub="12 derniers mois" delay={0.3}>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={hospitalisationsParMois} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--border)', opacity: 0.4 }} />
            <Bar dataKey="total" name="Hospitalisations" fill={C.rose} radius={[4, 4, 0, 0]} maxBarSize={36} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}

// ── Pharmacie Section ─────────────────────────────────────────────────────────

function PharmacieSection({ data }: { data: ExtendedStats['pharmacie'] }) {
  const { totaux, stockParCategorie, topMedicaments, lotsProchesPeremption, mouvementsParMois, ventesParMois, analyseABC } = data;

  const maxStock = Math.max(...topMedicaments.map((m) => m.stockActuel), 1);

  return (
    <div className="space-y-6">
      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard label="Médicaments actifs" value={totaux.medicamentsActifs} icon={FlaskConical} gradient="bg-gradient-to-br from-teal-500 to-emerald-600" i={0} />
        <KpiCard label="Lots en stock" value={totaux.lotsActifs} icon={Package} gradient="bg-gradient-to-br from-blue-500 to-cyan-600" i={1} />
        <KpiCard label="Valeur du stock" value={`${totaux.valeurStock.toLocaleString('fr-FR')} F`} icon={TrendingUp} gradient="bg-gradient-to-br from-violet-500 to-purple-600" i={2} />
        <KpiCard label="En alerte stock" value={totaux.medicamentsEnAlerte} sub="sous seuil minimal" icon={AlertTriangle} gradient="bg-gradient-to-br from-amber-500 to-orange-600" i={3} />
        <KpiCard label="Lots ≤ 90 jours" value={totaux.lotsProchesPeremption} sub="expiration proche" icon={Activity} gradient="bg-gradient-to-br from-rose-500 to-pink-600" i={4} />
      </div>

      {/* Stock par catégorie */}
      <ChartCard title="Stock par catégorie thérapeutique" sub="Nombre d'unités en stock" delay={0.1}>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={stockParCategorie} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
            <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="categorie" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={120} />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--border)', opacity: 0.4 }} />
            <Bar dataKey="stock" name="Unités en stock" fill={C.teal} radius={[0, 4, 4, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Top meds + lots peremption */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Top médicaments */}
        <ChartCard title="Top médicaments par stock" sub="10 médicaments les mieux dotés" delay={0.15}>
          <div className="space-y-2.5">
            {topMedicaments.map((m, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="text-[11px] font-bold text-[var(--text-faint)] w-5 text-right">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between mb-1">
                    <span className="text-xs font-medium text-[var(--text)] truncate">{m.nomCommercial || m.dci}</span>
                    <span className="text-xs font-bold text-[var(--text)] ml-2 shrink-0">{m.stockActuel}</span>
                  </div>
                  <div className="h-1.5 bg-[var(--border)] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${(m.stockActuel / maxStock) * 100}%`, backgroundColor: C.teal }}
                    />
                  </div>
                  <p className="text-[10px] text-[var(--text-faint)] mt-0.5">{m.categorieTherapeutique}</p>
                </div>
              </div>
            ))}
          </div>
        </ChartCard>

        {/* Lots proches péremption */}
        <ChartCard title="Lots proches de péremption" sub="Expirant dans moins de 90 jours" delay={0.2}>
          {lotsProchesPeremption.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center mb-3">
                <Package size={22} className="text-emerald-500" />
              </div>
              <p className="text-sm font-medium text-[var(--text)]">Aucun lot critique</p>
              <p className="text-xs text-[var(--text-muted)] mt-1">Tous les lots sont valides au-delà de 90 jours</p>
            </div>
          ) : (
            <div className="space-y-2">
              {lotsProchesPeremption.map((lot) => {
                const daysLeft = lot.datePeremption
                  ? Math.ceil((new Date(lot.datePeremption).getTime() - Date.now()) / 86400000)
                  : null;
                const urgency = daysLeft !== null && daysLeft <= 30 ? 'text-[var(--danger)]' : 'text-[var(--warning)]';
                return (
                  <div key={lot.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[var(--text)] truncate">{lot.medicament}</p>
                      {lot.numeroLot && <p className="text-[10px] text-[var(--text-faint)]">Lot : {lot.numeroLot}</p>}
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`text-xs font-bold ${urgency}`}>{formatDate(lot.datePeremption)}</p>
                      {daysLeft !== null && (
                        <p className={`text-[10px] ${urgency}`}>{daysLeft}j restants</p>
                      )}
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--border)] text-[var(--text-muted)]">
                      {lot.quantite} u.
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </ChartCard>
      </div>

      {/* Mouvements stock */}
      <ChartCard title="Mouvements de stock" sub="12 derniers mois — entrées et sorties (unités)" delay={0.25}>
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={mouvementsParMois} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
            <defs>
              <linearGradient id="gEntrees" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={C.emerald} stopOpacity={0.25} />
                <stop offset="95%" stopColor={C.emerald} stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gSorties" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={C.rose} stopOpacity={0.25} />
                <stop offset="95%" stopColor={C.rose} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'var(--border)', strokeWidth: 1 }} />
            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: 'var(--text-muted)' }} />
            <Area type="monotone" dataKey="entrees" name="Entrées" stroke={C.emerald} strokeWidth={2} fill="url(#gEntrees)" dot={{ fill: C.emerald, r: 2.5, strokeWidth: 0 }} activeDot={{ r: 4 }} />
            <Area type="monotone" dataKey="sorties" name="Sorties" stroke={C.rose} strokeWidth={2} fill="url(#gSorties)" dot={{ fill: C.rose, r: 2.5, strokeWidth: 0 }} activeDot={{ r: 4 }} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Ventes par mois */}
      <ChartCard title="Ventes par mois" sub="12 derniers mois — chiffre d'affaires (FCFA)" delay={0.3}>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={ventesParMois} margin={{ top: 4, right: 4, bottom: 0, left: -4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={(v) => v >= 1000 ? `${Math.round(v / 1000)}k` : v} />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--border)', opacity: 0.4 }} />
            <Bar dataKey="montant" name="Montant (FCFA)" fill={C.orange} radius={[4, 4, 0, 0]} maxBarSize={36} />
          </BarChart>
        </ResponsiveContainer>
        <div className="mt-4 flex flex-wrap gap-2">
          {ventesParMois.filter(v => v.count > 0).slice(-6).map((v) => (
            <span key={v.label} className="text-[10px] px-2 py-1 rounded-full bg-[var(--border)] text-[var(--text-muted)]">
              {v.label} : <span className="font-bold text-[var(--text)]">{v.count} vente{v.count > 1 ? 's' : ''}</span>
            </span>
          ))}
        </div>
      </ChartCard>

      {/* Analyse ABC */}
      {analyseABC && analyseABC.items.length > 0 && (
        <ChartCard title="Analyse ABC — Classification par valeur consommée" sub="Règle 80/15/5 sur les 12 derniers mois" delay={0.35}>
          {/* Resume badges */}
          <div className="flex items-center gap-3 mb-5 flex-wrap">
            {[
              { classe: 'A', label: 'Classe A', count: analyseABC.resume.A, desc: '80% de la valeur', bg: 'bg-red-100 dark:bg-red-950/30 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800/30' },
              { classe: 'B', label: 'Classe B', count: analyseABC.resume.B, desc: '15% de la valeur', bg: 'bg-amber-100 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/30' },
              { classe: 'C', label: 'Classe C', count: analyseABC.resume.C, desc: '5% de la valeur', bg: 'bg-emerald-100 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/30' },
            ].map(b => (
              <div key={b.classe} className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${b.bg}`}>
                <span className="text-lg font-black">{b.count}</span>
                <div>
                  <p className="text-xs font-bold">{b.label}</p>
                  <p className="text-[10px] opacity-75">{b.desc}</p>
                </div>
              </div>
            ))}
            <span className="ml-auto text-xs text-[var(--text-muted)]">
              Valeur totale : <strong className="text-[var(--text)]">{analyseABC.totalValeur.toLocaleString('fr-FR')} FCFA</strong>
            </span>
          </div>

          {/* Top 15 items table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  <th className="text-left py-2 pr-3 text-[var(--text-muted)] font-semibold uppercase tracking-wider">#</th>
                  <th className="text-left py-2 pr-3 text-[var(--text-muted)] font-semibold uppercase tracking-wider">Médicament</th>
                  <th className="text-right py-2 pr-3 text-[var(--text-muted)] font-semibold uppercase tracking-wider">Qté sortie</th>
                  <th className="text-right py-2 pr-3 text-[var(--text-muted)] font-semibold uppercase tracking-wider">Valeur consommée</th>
                  <th className="text-right py-2 pr-3 text-[var(--text-muted)] font-semibold uppercase tracking-wider">% Cumulé</th>
                  <th className="text-center py-2 text-[var(--text-muted)] font-semibold uppercase tracking-wider">Classe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {analyseABC.items.slice(0, 20).map((item, i) => (
                  <tr key={item.id} className="hover:bg-[var(--card-hover)] transition-colors">
                    <td className="py-2 pr-3 text-[var(--text-faint)] tabular-nums">{i + 1}</td>
                    <td className="py-2 pr-3">
                      <p className="font-semibold text-[var(--text)]">{item.dci}</p>
                      {item.nomCommercial && <p className="text-[10px] text-[var(--text-faint)]">{item.nomCommercial}</p>}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums text-[var(--text-muted)]">{item.quantite.toLocaleString('fr-FR')}</td>
                    <td className="py-2 pr-3 text-right tabular-nums font-semibold text-[var(--text)]">{Math.round(item.valeur).toLocaleString('fr-FR')} F</td>
                    <td className="py-2 pr-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-16 h-1.5 bg-[var(--border)] rounded-full overflow-hidden">
                          <div className="h-full rounded-full" style={{
                            width: `${Math.min(item.pctCumul, 100)}%`,
                            backgroundColor: item.classe === 'A' ? '#ef4444' : item.classe === 'B' ? '#f59e0b' : '#10b981',
                          }} />
                        </div>
                        <span className="text-[var(--text-muted)]">{item.pctCumul}%</span>
                      </div>
                    </td>
                    <td className="py-2 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-black ${
                        item.classe === 'A' ? 'bg-red-100 dark:bg-red-950/30 text-red-700 dark:text-red-400' :
                        item.classe === 'B' ? 'bg-amber-100 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400' :
                        'bg-emerald-100 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                      }`}>{item.classe}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {analyseABC.items.length > 20 && (
            <p className="text-center text-xs text-[var(--text-faint)] mt-3">
              + {analyseABC.items.length - 20} autres médicaments · {analyseABC.resume.total} au total
            </p>
          )}
        </ChartCard>
      )}
    </div>
  );
}

// ── Épidémiologie Section ─────────────────────────────────────────────────────

function PathologiesSection({ data }: { data: MedicalStats }) {
  const { rendezVous, hospitalisationsEnCours, pathologies, morbiditeMensuelle } = data;
  const { topCodes, topCategories, tauxCodage, total12mois, avecCode } = pathologies;

  const maxPath = Math.max(...topCodes.map(p => p.count), 1);
  const maxCat = Math.max(...topCategories.map(c => c.count), 1);

  return (
    <div className="space-y-6">
      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="RDV à venir" value={rendezVous.aVenir} sub="prochains rendez-vous planifiés" icon={CalendarClock} gradient="bg-gradient-to-br from-blue-500 to-cyan-600" i={0} />
        <KpiCard label="Hospitalisations en cours" value={hospitalisationsEnCours} sub="patients actuellement hospitalisés" icon={BedDouble} gradient="bg-gradient-to-br from-rose-500 to-pink-600" i={1} />
        <KpiCard label="Taux de codage CIM-10" value={`${tauxCodage}%`} sub={`${avecCode} / ${total12mois} consultations (12 mois)`} icon={ClipboardList} gradient="bg-gradient-to-br from-violet-500 to-purple-600" i={2} />
        <KpiCard label="Consultations codées" value={avecCode} sub={`sur ${total12mois} au cours des 12 derniers mois`} icon={Stethoscope} gradient="bg-gradient-to-br from-emerald-500 to-teal-600" i={3} />
      </div>

      {/* Morbidité mensuelle */}
      <ChartCard title="Morbidité mensuelle" sub="12 derniers mois — consultations totales vs codées CIM-10" delay={0.1}>
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={morbiditeMensuelle} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
            <defs>
              <linearGradient id="gMorbTotal" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={C.blue} stopOpacity={0.2} />
                <stop offset="95%" stopColor={C.blue} stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gMorbDiag" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={C.emerald} stopOpacity={0.2} />
                <stop offset="95%" stopColor={C.emerald} stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gMorbPath" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={C.violet} stopOpacity={0.2} />
                <stop offset="95%" stopColor={C.violet} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'var(--border)', strokeWidth: 1 }} />
            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: 'var(--text-muted)' }} />
            <Area type="monotone" dataKey="total" name="Total" stroke={C.blue} strokeWidth={2} fill="url(#gMorbTotal)" dot={{ fill: C.blue, r: 2.5, strokeWidth: 0 }} activeDot={{ r: 4 }} />
            <Area type="monotone" dataKey="avecDiagnostic" name="Avec diagnostic" stroke={C.emerald} strokeWidth={2} fill="url(#gMorbDiag)" dot={{ fill: C.emerald, r: 2.5, strokeWidth: 0 }} activeDot={{ r: 4 }} />
            <Area type="monotone" dataKey="avecPathologie" name="Codées CIM-10" stroke={C.violet} strokeWidth={2} fill="url(#gMorbPath)" dot={{ fill: C.violet, r: 2.5, strokeWidth: 0 }} activeDot={{ r: 4 }} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Top pathologies + catégories */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Top pathologies CIM-10" sub="15 codes les plus fréquents (12 mois)" delay={0.15}>
          {topCodes.length === 0 ? (
            <div className="py-8 text-center text-sm text-[var(--text-muted)]">Aucune pathologie codée</div>
          ) : (
            <div className="space-y-2.5">
              {topCodes.map((p, i) => (
                <div key={p.code ?? i} className="flex items-center gap-3">
                  <span className="text-[11px] font-bold text-[var(--text-faint)] w-5 text-right">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between mb-1">
                      <span className="text-xs font-mono font-semibold text-[var(--text)] truncate">{p.code ?? '—'}</span>
                      <span className="text-xs font-bold text-[var(--text)] ml-2 shrink-0">{p.count}</span>
                    </div>
                    <div className="h-1.5 bg-[var(--border)] rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(p.count / maxPath) * 100}%`, backgroundColor: C.violet }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ChartCard>

        <ChartCard title="Top catégories pathologiques" sub="10 catégories les plus fréquentes (12 mois)" delay={0.2}>
          {topCategories.length === 0 ? (
            <div className="py-8 text-center text-sm text-[var(--text-muted)]">Aucune catégorie renseignée</div>
          ) : (
            <div className="space-y-2.5">
              {topCategories.map((c, i) => (
                <div key={c.categorie ?? i} className="flex items-center gap-3">
                  <span className="text-[11px] font-bold text-[var(--text-faint)] w-5 text-right">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between mb-1">
                      <span className="text-xs font-medium text-[var(--text)] truncate">{c.categorie ?? '—'}</span>
                      <span className="text-xs font-bold text-[var(--text)] ml-2 shrink-0">{c.count}</span>
                    </div>
                    <div className="h-1.5 bg-[var(--border)] rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(c.count / maxCat) * 100}%`, backgroundColor: C.cyan }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ChartCard>
      </div>

      {/* RDV à venir */}
      {rendezVous.prochains30j.length > 0 && (
        <ChartCard title="Rendez-vous à venir (30 jours)" sub="Prochaines consultations planifiées" delay={0.25}>
          <div className="space-y-2">
            {rendezVous.prochains30j.map((rdv) => {
              const patient = rdv.dossier?.patient;
              const name = patient
                ? `${patient.prenom} ${patient.nom}`
                : rdv.dossier?.prenomEtudiant
                  ? `${rdv.dossier.prenomEtudiant} ${rdv.dossier.nomEtudiant ?? ''}`
                  : rdv.dossier?.ncs
                    ? `NCS: ${rdv.dossier.ncs}`
                    : '—';
              const daysLeft = Math.ceil((new Date(rdv.prochainRdv).getTime() - Date.now()) / 86400000);
              return (
                <div key={rdv.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
                  <div className="w-9 h-9 rounded-xl bg-blue-500/10 flex flex-col items-center justify-center shrink-0">
                    <span className="text-[10px] font-black text-blue-500 leading-none">{new Date(rdv.prochainRdv).getDate()}</span>
                    <span className="text-[8px] text-blue-400 uppercase leading-none">{new Date(rdv.prochainRdv).toLocaleString('fr-FR', { month: 'short' })}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[var(--text)] truncate">{name}</p>
                    <p className="text-[10px] text-[var(--text-muted)]">{new Date(rdv.prochainRdv).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold shrink-0 ${
                    daysLeft <= 2 ? 'bg-rose-100 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400' :
                    daysLeft <= 7 ? 'bg-amber-100 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400' :
                    'bg-blue-100 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400'
                  }`}>
                    J-{daysLeft <= 0 ? '0' : daysLeft}
                  </span>
                </div>
              );
            })}
          </div>
        </ChartCard>
      )}
    </div>
  );
}

// ── Report examples ───────────────────────────────────────────────────────────

const MEDICAL_REPORT_EXAMPLES = [
  'Rapport mensuel d\'activité médicale — consultations et hospitalisations',
  'Rapport épidémiologique sur les pathologies CIM-10 les plus fréquentes',
  'Rapport annuel de synthèse médicale du Service de Santé CROUS/Z',
  'Analyse des tendances de morbidité et rendez-vous médicaux à venir',
  'Rapport sur les prescriptions médicales et taux de renouvellement',
];

const PHARMACIE_REPORT_EXAMPLES = [
  'Rapport d\'état du stock de médicaments — alertes et péremptions',
  'Rapport mensuel des ventes et mouvements de stock de la pharmacie',
  'Analyse ABC des médicaments par valeur consommée',
  'Rapport annuel de la pharmacie du CROUS/Z — activité et performance',
  'Rapport sur les lots proches de péremption et recommandations de gestion',
];

// ── Page ──────────────────────────────────────────────────────────────────────

const TABS = [
  { key: 'medical', label: 'Médical', icon: HeartPulse },
  { key: 'pharmacie', label: 'Pharmacie', icon: ShoppingCart },
  { key: 'epidemiologie', label: 'Épidémiologie', icon: Activity },
] as const;

type TabKey = typeof TABS[number]['key'];

export default function StatistiquesPage() {
  const [tab, setTab] = useState<TabKey>('medical');

  const { data, isLoading } = useQuery({
    queryKey: ['stats-extended'],
    queryFn: async () => {
      const res = await api.get('/stats/extended');
      return (res.data.data ?? res.data) as ExtendedStats;
    },
    staleTime: 5 * 60 * 1000,
  });

  const { data: medicalStats, isLoading: medLoading } = useQuery({
    queryKey: ['stats-medical'],
    queryFn: async () => {
      const res = await api.get('/stats/medical');
      return (res.data.data ?? res.data) as MedicalStats;
    },
    staleTime: 5 * 60 * 1000,
    enabled: tab === 'epidemiologie' || tab === 'medical',
  });

  return (
    <>
      <Header
        title="Statistiques"
        subtitle="Analyse détaillée — Médical, Pharmacie & Épidémiologie"
        breadcrumbs={[{ label: 'Statistiques' }]}
      />

      <div className="flex-1 p-6 lg:p-8 space-y-6 overflow-y-auto">
        {/* Tabs — always visible */}
        <div className="flex items-center gap-1 p-1 bg-[var(--card)] border border-[var(--border)] rounded-2xl w-fit">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key as TabKey)}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                tab === key
                  ? 'bg-[var(--primary)] text-white shadow-md shadow-[var(--primary)]/25'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--border)]'
              }`}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
          >
            {tab === 'epidemiologie' ? (
              medLoading ? <PageSpinner /> : !medicalStats ? (
                <div className="flex items-center justify-center py-20 text-[var(--text-muted)] text-sm">
                  Impossible de charger les données épidémiologiques.
                </div>
              ) : (
                <PathologiesSection data={medicalStats} />
              )
            ) : isLoading ? (
              <PageSpinner />
            ) : !data ? (
              <div className="flex items-center justify-center py-20 text-[var(--text-muted)] text-sm">
                Impossible de charger les statistiques.
              </div>
            ) : (
              <>
                {tab === 'medical' && (
                  <div className="space-y-6">
                    <MedicalSection data={data.medical} />
                    <ReportGeneratorWidget
                      stats={{ extended: data.medical, detail: medicalStats ?? null }}
                      apiRoute="/api/ai/rapport/medical"
                      title="Agent de Rapports IA — Médical"
                      subtitle="Générez des rapports médicaux officiels avec analyse IA et données réelles"
                      examples={MEDICAL_REPORT_EXAMPLES}
                      accent="violet"
                    />
                  </div>
                )}
                {tab === 'pharmacie' && (
                  <div className="space-y-6">
                    <PharmacieSection data={data.pharmacie} />
                    <ReportGeneratorWidget
                      stats={data.pharmacie}
                      apiRoute="/api/ai/rapport/pharmacie"
                      title="Agent de Rapports IA — Pharmacie"
                      subtitle="Générez des rapports pharmaceutiques officiels avec analyse IA et données réelles"
                      examples={PHARMACIE_REPORT_EXAMPLES}
                      accent="teal"
                    />
                  </div>
                )}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </>
  );
}
