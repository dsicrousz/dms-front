'use client';

import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import { Header } from '@/components/layout/Header';
import { PageSpinner } from '@/components/ui/Spinner';
import { useAuth } from '@/contexts/AuthContext';
import {
  Stethoscope, FolderOpen, Pill, Users, Activity,
  CalendarDays, HeartPulse, GraduationCap, Briefcase, Globe,
  Clock, UserCheck, TrendingUp, TrendingDown,
} from 'lucide-react';
import Link from 'next/link';
import {
  AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';

// ── Types ────────────────────────────────────────────────────────────────────

interface DashboardStats {
  aujourdhui: { consultations: number; nouveauxDossiers: number; prescriptions: number };
  totaux: { dossiers: number; consultations: number; prescriptions: number; patients: number };
  alertes: { utilisateursEnAttente: number; prescriptionsEnAttente: number };
  activite7jours: { date: string; jour: string; consultations: number; dossiers: number }[];
  repartitionDossiers: { etudiants: number; personnel: number; externe: number };
  repartitionPrescriptions: { enAttente: number; delivrees: number; annulees: number };
}

// ── Custom Tooltip ───────────────────────────────────────────────────────────

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl px-3.5 py-3 shadow-xl text-xs">
      <p className="font-semibold text-[var(--text)] mb-2">{label}</p>
      {payload.map((p: any) => (
        <div key={p.name} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ background: p.color }} />
          <span className="text-[var(--text-muted)]">{p.name}</span>
          <span className="font-bold text-[var(--text)] ml-auto pl-3">{p.value}</span>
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
        <span className="font-bold text-[var(--text)] ml-2">{payload[0].value}</span>
      </div>
    </div>
  );
}

// ── Stat Card ────────────────────────────────────────────────────────────────

function StatCard({
  label, value, todayValue, icon: Icon, gradient, href, i,
}: {
  label: string; value: number; todayValue?: number;
  icon: React.ElementType; gradient: string; href?: string; i: number;
}) {
  const card = (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.07, duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
      whileHover={{ y: -3, transition: { duration: 0.18 } }}
      className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 group relative overflow-hidden cursor-pointer"
    >
      <div className={`absolute -top-6 -right-6 w-24 h-24 rounded-full blur-2xl opacity-15 group-hover:opacity-30 transition-opacity ${gradient}`} />
      <div className="relative">
        <div className={`w-11 h-11 rounded-xl ${gradient} flex items-center justify-center mb-4 shadow-lg`}>
          <Icon size={20} className="text-white" />
        </div>
        <p className="text-3xl font-bold text-[var(--text)] tabular-nums">{value.toLocaleString('fr-FR')}</p>
        <div className="flex items-center justify-between mt-1">
          <p className="text-sm text-[var(--text-muted)]">{label}</p>
          {todayValue !== undefined && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--primary)]/10 text-[var(--primary)]">
              +{todayValue} auj.
            </span>
          )}
        </div>
      </div>
    </motion.div>
  );
  if (href) return <Link href={href}>{card}</Link>;
  return card;
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { user } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const res = await api.get('/stats/dashboard');
      return (res.data.data ?? res.data) as DashboardStats;
    },
    refetchInterval: 60_000,
  });

  const canSeeAlerts = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  const pieDonut = [
    { name: 'Étudiants', value: data?.repartitionDossiers.etudiants ?? 0, fill: '#8b5cf6' },
    { name: 'Personnel', value: data?.repartitionDossiers.personnel ?? 0, fill: '#10b981' },
    { name: 'Externe', value: data?.repartitionDossiers.externe ?? 0, fill: '#f59e0b' },
  ];

  const prescDonut = [
    { name: 'En attente', value: data?.repartitionPrescriptions.enAttente ?? 0, fill: '#f59e0b' },
    { name: 'Délivrées', value: data?.repartitionPrescriptions.delivrees ?? 0, fill: '#10b981' },
    { name: 'Annulées', value: data?.repartitionPrescriptions.annulees ?? 0, fill: '#ef4444' },
  ];

  const totalDossierTypes = pieDonut.reduce((s, d) => s + d.value, 0);
  const totalPrescs = prescDonut.reduce((s, d) => s + d.value, 0);

  const act = data?.activite7jours ?? [];
  const todayAct = act[6];
  const yesterdayAct = act[5];
  const consultTrend = yesterdayAct?.consultations
    ? Math.round(((todayAct?.consultations ?? 0) - yesterdayAct.consultations) / yesterdayAct.consultations * 100)
    : null;

  return (
    <>
      <Header
        title="Tableau de bord"
        subtitle="Vue d'ensemble"
        breadcrumbs={[{ label: 'Tableau de bord' }]}
      />
      <div className="flex-1 p-6 lg:p-8 space-y-7 overflow-y-auto">
        {isLoading ? <PageSpinner /> : (
          <>
            {/* Welcome banner */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="relative overflow-hidden rounded-2xl p-6 lg:p-8 text-white"
              style={{ background: '#040E26' }}
            >
              {/* Background image */}
              <div className="absolute inset-0" style={{
                backgroundImage: 'url(https://cdn.prod.website-files.com/6466101d017ab9d60c8d0137/65df25f0a339915ec6c00de7_Out%20of%20Hospital%20Costs_Savings%20for%20Medical%20Schemes.jpg)',
                backgroundSize: 'cover',
                backgroundPosition: 'center 35%',
                filter: 'brightness(0.28) saturate(0.65) blur(1px)',
                transform: 'scale(1.04)',
              }} />
              {/* Gradient overlay */}
              <div className="absolute inset-0" style={{
                background: 'linear-gradient(135deg, rgba(4,14,38,0.95) 0%, rgba(7,24,60,0.88) 55%, rgba(37,99,235,0.28) 100%)',
              }} />
              {/* Dot grid */}
              <div className="absolute inset-0 pointer-events-none" style={{
                opacity: 0.06,
                backgroundImage: 'radial-gradient(circle, rgba(255,255,255,1) 1px, transparent 1px)',
                backgroundSize: '30px 30px',
              }} />
              {/* Glows */}
              <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full pointer-events-none" style={{
                background: 'radial-gradient(circle, rgba(37,99,235,0.25) 0%, transparent 65%)',
                filter: 'blur(40px)',
              }} />
              <div className="absolute bottom-0 left-0 w-48 h-48 rounded-full pointer-events-none" style={{
                background: 'radial-gradient(circle, rgba(16,185,129,0.15) 0%, transparent 65%)',
                filter: 'blur(30px)',
              }} />
              {/* ECG line */}
              <div className="absolute bottom-0 left-0 right-0 opacity-40">
                <svg viewBox="0 0 600 30" className="w-full h-8" preserveAspectRatio="none">
                  <path d="M0,15 L100,15 L110,13 L120,15 L135,15 L140,4 L145,0 L150,28 L155,15 L165,13 L175,15 L300,15 L310,13 L320,15 L335,15 L340,4 L345,0 L350,28 L355,15 L365,13 L375,15 L600,15"
                    fill="none" stroke="rgba(96,165,250,0.7)" strokeWidth="1.5" strokeLinecap="round"
                    className="ecg-path" style={{ animationDuration: '4s' }}
                  />
                </svg>
              </div>

              <div className="relative flex items-center justify-between gap-6">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <CalendarDays size={13} className="text-blue-200" />
                    <p className="text-blue-200 text-sm">
                      {new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                    </p>
                  </div>
                  <h2 className="text-2xl lg:text-3xl font-bold mb-1">Bonjour, {user?.prenom} !</h2>
                  <p className="text-blue-100/70 text-sm">Voici l'activité du jour en temps réel</p>

                  <div className="flex flex-wrap items-center gap-5 mt-5">
                    {[
                      { icon: Stethoscope, label: 'Consultations', value: data?.aujourdhui.consultations ?? 0 },
                      { icon: FolderOpen, label: 'Nv. Dossiers', value: data?.aujourdhui.nouveauxDossiers ?? 0 },
                      { icon: Pill, label: 'Prescriptions', value: data?.aujourdhui.prescriptions ?? 0 },
                    ].map(({ icon: Icon, label, value }, idx) => (
                      <div key={label} className="flex items-center gap-3">
                        {idx > 0 && <div className="w-px h-10 bg-white/20" />}
                        <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center shrink-0">
                          <Icon size={18} />
                        </div>
                        <div>
                          <p className="text-xl font-bold leading-none">{value}</p>
                          <p className="text-xs text-blue-200 mt-0.5">{label}</p>
                        </div>
                      </div>
                    ))}
                    {consultTrend !== null && (
                      <div className="flex items-center gap-1.5 ml-2 px-3 py-1.5 bg-white/10 rounded-full">
                        {consultTrend >= 0
                          ? <TrendingUp size={13} className="text-emerald-300" />
                          : <TrendingDown size={13} className="text-rose-300" />}
                        <span className={`text-xs font-semibold ${consultTrend >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                          {consultTrend >= 0 ? '+' : ''}{consultTrend}% vs hier
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="hidden lg:flex items-center justify-center w-28 h-28 rounded-3xl bg-white/10 backdrop-blur-sm shrink-0 animate-float">
                  <HeartPulse size={54} className="text-white/80" />
                </div>
              </div>
            </motion.div>

            {/* Stat cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard label="Dossiers médicaux" value={data?.totaux.dossiers ?? 0} todayValue={data?.aujourdhui.nouveauxDossiers} icon={FolderOpen} gradient="bg-gradient-to-br from-emerald-500 to-teal-600" href="/dossiers" i={0} />
              <StatCard label="Consultations" value={data?.totaux.consultations ?? 0} todayValue={data?.aujourdhui.consultations} icon={Activity} gradient="bg-gradient-to-br from-blue-500 to-cyan-600" href="/consultations" i={1} />
              <StatCard label="Prescriptions" value={data?.totaux.prescriptions ?? 0} todayValue={data?.aujourdhui.prescriptions} icon={Pill} gradient="bg-gradient-to-br from-violet-500 to-purple-600" href="/prescriptions" i={2} />
              <StatCard label="Patients locaux" value={data?.totaux.patients ?? 0} icon={Users} gradient="bg-gradient-to-br from-rose-500 to-pink-600" href="/patients" i={3} />
            </div>

            {/* 7-day activity chart */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.5 }}
              className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6"
            >
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-sm font-bold text-[var(--text)]">Activité — 7 derniers jours</h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">Consultations et nouveaux dossiers</p>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-1.5 rounded-full bg-blue-500" />
                    <span className="text-[var(--text-muted)]">Consultations</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-1.5 rounded-full bg-emerald-500" />
                    <span className="text-[var(--text-muted)]">Dossiers</span>
                  </div>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={act} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                  <defs>
                    <linearGradient id="gradBlue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradGreen" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="jour" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'var(--border)', strokeWidth: 1 }} />
                  <Area type="monotone" dataKey="consultations" name="Consultations" stroke="#3b82f6" strokeWidth={2} fill="url(#gradBlue)" dot={{ fill: '#3b82f6', r: 3, strokeWidth: 0 }} activeDot={{ r: 5, strokeWidth: 0 }} />
                  <Area type="monotone" dataKey="dossiers" name="Dossiers" stroke="#10b981" strokeWidth={2} fill="url(#gradGreen)" dot={{ fill: '#10b981', r: 3, strokeWidth: 0 }} activeDot={{ r: 5, strokeWidth: 0 }} />
                </AreaChart>
              </ResponsiveContainer>
            </motion.div>

            {/* Donut charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

              {/* Dossier types */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4, duration: 0.5 }}
                className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6"
              >
                <h3 className="text-sm font-bold text-[var(--text)] mb-0.5">Répartition des dossiers</h3>
                <p className="text-xs text-[var(--text-muted)] mb-5">Par type de patient</p>
                <div className="flex items-center gap-6">
                  <ResponsiveContainer width="50%" height={160}>
                    <PieChart>
                      <Pie data={pieDonut} cx="50%" cy="50%" innerRadius={45} outerRadius={72} paddingAngle={3} dataKey="value" stroke="none">
                        {pieDonut.map((entry, index) => (
                          <Cell key={index} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip content={<PieTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex-1 space-y-3">
                    {[
                      { icon: GraduationCap, label: 'Étudiants', value: data?.repartitionDossiers.etudiants ?? 0, color: '#8b5cf6', bg: 'bg-violet-500/10' },
                      { icon: Briefcase, label: 'Personnel', value: data?.repartitionDossiers.personnel ?? 0, color: '#10b981', bg: 'bg-emerald-500/10' },
                      { icon: Globe, label: 'Externe', value: data?.repartitionDossiers.externe ?? 0, color: '#f59e0b', bg: 'bg-amber-500/10' },
                    ].map(({ icon: Icon, label, value, color, bg }) => (
                      <div key={label} className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center shrink-0`}>
                          <Icon size={14} style={{ color }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-medium text-[var(--text)]">{label}</span>
                            <span className="text-xs font-bold text-[var(--text)]">{value}</span>
                          </div>
                          <div className="h-1.5 bg-[var(--border)] rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-700"
                              style={{ width: totalDossierTypes ? `${(value / totalDossierTypes) * 100}%` : '0%', backgroundColor: color }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                    <p className="text-xs text-[var(--text-muted)] pt-1">{totalDossierTypes} dossiers au total</p>
                  </div>
                </div>
              </motion.div>

              {/* Prescription statuses */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: 0.5 }}
                className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6"
              >
                <h3 className="text-sm font-bold text-[var(--text)] mb-0.5">Statuts des prescriptions</h3>
                <p className="text-xs text-[var(--text-muted)] mb-5">Distribution par état</p>
                <div className="flex items-center gap-6">
                  <ResponsiveContainer width="50%" height={160}>
                    <PieChart>
                      <Pie data={prescDonut} cx="50%" cy="50%" innerRadius={45} outerRadius={72} paddingAngle={3} dataKey="value" stroke="none">
                        {prescDonut.map((entry, index) => (
                          <Cell key={index} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip content={<PieTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex-1 space-y-3">
                    {[
                      { label: 'En attente', value: data?.repartitionPrescriptions.enAttente ?? 0, color: '#f59e0b' },
                      { label: 'Délivrées', value: data?.repartitionPrescriptions.delivrees ?? 0, color: '#10b981' },
                      { label: 'Annulées', value: data?.repartitionPrescriptions.annulees ?? 0, color: '#ef4444' },
                    ].map(({ label, value, color }) => (
                      <div key={label} className="flex items-center gap-3">
                        <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-medium text-[var(--text)]">{label}</span>
                            <span className="text-xs font-bold text-[var(--text)]">{value}</span>
                          </div>
                          <div className="h-1.5 bg-[var(--border)] rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-700"
                              style={{ width: totalPrescs ? `${(value / totalPrescs) * 100}%` : '0%', backgroundColor: color }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                    <p className="text-xs text-[var(--text-muted)] pt-1">{totalPrescs} prescriptions au total</p>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Alerts */}
            {canSeeAlerts && (data?.alertes.utilisateursEnAttente ?? 0) + (data?.alertes.prescriptionsEnAttente ?? 0) > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.55, duration: 0.4 }}
                className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6"
              >
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-1 h-4 rounded-full bg-amber-500" />
                  <h3 className="text-sm font-bold text-[var(--text)]">Alertes</h3>
                  <span className="ml-1 w-5 h-5 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center animate-pulse">
                    {(data?.alertes.utilisateursEnAttente ?? 0) + (data?.alertes.prescriptionsEnAttente ?? 0)}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(data?.alertes.utilisateursEnAttente ?? 0) > 0 && (
                    <Link href="/admin/utilisateurs">
                      <motion.div whileHover={{ x: 4 }} className="flex items-center gap-4 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 cursor-pointer">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shrink-0 shadow-lg shadow-amber-400/25">
                          <UserCheck size={18} className="text-white" />
                        </div>
                        <div>
                          <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{data?.alertes.utilisateursEnAttente}</p>
                          <p className="text-xs text-amber-700 dark:text-amber-500">Comptes en attente de validation</p>
                        </div>
                        <div className="ml-auto w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
                      </motion.div>
                    </Link>
                  )}
                  {(data?.alertes.prescriptionsEnAttente ?? 0) > 0 && (
                    <Link href="/prescriptions">
                      <motion.div whileHover={{ x: 4 }} className="flex items-center gap-4 p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 cursor-pointer">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-400 to-cyan-500 flex items-center justify-center shrink-0 shadow-lg shadow-blue-400/25">
                          <Clock size={18} className="text-white" />
                        </div>
                        <div>
                          <p className="text-lg font-bold text-blue-600 dark:text-blue-400">{data?.alertes.prescriptionsEnAttente}</p>
                          <p className="text-xs text-blue-700 dark:text-blue-500">Prescriptions en attente</p>
                        </div>
                        <div className="ml-auto w-2 h-2 rounded-full bg-blue-500 animate-pulse shrink-0" />
                      </motion.div>
                    </Link>
                  )}
                </div>
              </motion.div>
            )}
          </>
        )}
      </div>
    </>
  );
}
