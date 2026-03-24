'use client';
import { useEffect, useMemo } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useSidebar, SidebarProvider } from '@/contexts/SidebarContext';
import { Sidebar } from './Sidebar';
import { PageSpinner } from '@/components/ui/Spinner';
import { MedicalBackground } from '@/components/ui/MedicalBackground';
import { motion } from 'framer-motion';
import { ShieldOff } from 'lucide-react';
import { FeedbackButton } from '@/components/feedback/FeedbackButton';

// ── Route permission map ─────────────────────────────────────────────────────

const ALL = ['SUPER_ADMIN', 'ADMIN', 'USER', 'PHARMACIEN', 'VENDEUR', 'CAISSIER'];
const MEDICAL = ['SUPER_ADMIN', 'ADMIN', 'USER', 'PHARMACIEN'];
const PHARMA_FULL = ['SUPER_ADMIN', 'ADMIN', 'PHARMACIEN'];
const PHARMA_VENTES = ['SUPER_ADMIN', 'ADMIN', 'PHARMACIEN', 'VENDEUR', 'CAISSIER'];
const PHARMA_STOCK = ['SUPER_ADMIN', 'ADMIN', 'PHARMACIEN', 'VENDEUR'];
const PHARMA_CATALOGUE = ['SUPER_ADMIN', 'ADMIN', 'PHARMACIEN', 'VENDEUR'];
const PRESCRIPTIONS_ACCESS = ['SUPER_ADMIN', 'ADMIN', 'USER', 'PHARMACIEN', 'VENDEUR'];
const ADMIN_ONLY = ['SUPER_ADMIN', 'ADMIN'];

const ROUTE_PERMISSIONS: [RegExp, string[]][] = [
  [/^\/admin/, ADMIN_ONLY],
  [/^\/stock\/receptions/, PHARMA_FULL],
  [/^\/stock\/inventaires/, PHARMA_FULL],
  [/^\/stock\/sorties/, PHARMA_FULL],
  [/^\/stock\/mouvements/, PHARMA_FULL],
  [/^\/stock\/ventes/, PHARMA_VENTES],
  [/^\/stock/, PHARMA_STOCK],
  [/^\/medicaments/, PHARMA_CATALOGUE],
  [/^\/fournisseurs/, PHARMA_FULL],
  [/^\/prescriptions/, PRESCRIPTIONS_ACCESS],
  [/^\/patients/, MEDICAL],
  [/^\/dossiers/, MEDICAL],
  [/^\/consultations/, MEDICAL],
  [/^\/dashboard/, ALL],
];

function hasRouteAccess(pathname: string, role: string | null | undefined): boolean {
  const r = role ?? '';
  for (const [pattern, roles] of ROUTE_PERMISSIONS) {
    if (pattern.test(pathname)) return roles.includes(r);
  }
  return true;
}

// ── Access Denied screen ─────────────────────────────────────────────────────

function AccessDenied() {
  const router = useRouter();
  return (
    <div className="flex-1 flex flex-col items-center justify-center min-h-screen px-6">
      <div className="text-center max-w-sm">
        <div className="w-20 h-20 rounded-2xl bg-red-100 dark:bg-red-950/30 flex items-center justify-center mx-auto mb-6">
          <ShieldOff size={36} className="text-red-500" />
        </div>
        <h1 className="text-xl font-bold text-[var(--text)] mb-2">Accès refusé</h1>
        <p className="text-sm text-[var(--text-muted)] mb-6">
          Vous n'avez pas les droits nécessaires pour accéder à cette page.
        </p>
        <button
          onClick={() => router.push('/dashboard')}
          className="px-6 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-semibold hover:opacity-90 transition-opacity"
        >
          Retour au tableau de bord
        </button>
      </div>
    </div>
  );
}

// ── Layout ───────────────────────────────────────────────────────────────────

function Layout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { collapsed } = useSidebar();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    if (!user) { router.push('/login'); return; }
    if (user.statut === 'EN_ATTENTE') { router.push('/en-attente'); return; }
    if (user.statut === 'INVALIDE') { router.push('/login'); return; }
  }, [user, loading, router]);

  const canAccess = useMemo(
    () => user ? hasRouteAccess(pathname, user.role) : true,
    [pathname, user]
  );

  if (loading || !user || user.statut !== 'ACTIF') {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center gradient-mesh">
        <PageSpinner />
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] flex relative overflow-hidden">
      <MedicalBackground intensity={0.7} ecg />
      <Sidebar />
      <motion.main
        animate={{ marginLeft: collapsed ? 'var(--sidebar-collapsed)' : 'var(--sidebar-width)' }}
        transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
        initial={false}
        className="relative z-10 flex-1 flex flex-col min-h-[100dvh] main-content"
      >
        {canAccess ? children : <AccessDenied />}
        <FeedbackButton />
      </motion.main>
    </div>
  );
}

export function ProtectedLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <Layout>{children}</Layout>
    </SidebarProvider>
  );
}
