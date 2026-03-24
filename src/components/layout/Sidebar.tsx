'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Users, Stethoscope, Pill,
  ShieldCheck, ClipboardList, HeartPulse,
  ChevronLeft, ChevronRight, FlaskConical, Truck,
  Package, PackagePlus, ShoppingCart, TrendingDown, Activity, Layers, BarChart3, MessageSquare, X, MessageSquarePlus,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useSidebar } from '@/contexts/SidebarContext';
import { SidebarBackground } from '@/components/ui/MedicalBackground';
import { cn } from '@/lib/utils';

// ── Nav items ────────────────────────────────────────────────────────────────

const NAV = {
  dashboard:      { label: 'Tableau de bord',   href: '/dashboard',                 icon: LayoutDashboard },
  patients:       { label: 'Patients',            href: '/patients',                  icon: Users },
  consultations:  { label: 'Consultations',       href: '/consultations',             icon: Stethoscope },
  prescriptions:  { label: 'Prescriptions',       href: '/prescriptions',             icon: Pill },
  statistiques:   { label: 'Statistiques',        href: '/statistiques',              icon: BarChart3 },
  messages:       { label: 'Messages',            href: '/messages',                  icon: MessageSquare },
  feedback:       { label: 'Feedback',            href: '/feedback',                  icon: MessageSquarePlus },
  medicaments:    { label: 'Médicaments',         href: '/medicaments',               icon: FlaskConical },
  fournisseurs:   { label: 'Fournisseurs',        href: '/fournisseurs',              icon: Truck },
  stock:          { label: 'Stock',               href: '/stock',                     icon: Package },
  receptions:     { label: 'Réceptions',          href: '/stock/receptions',          icon: PackagePlus },
  inventaires:    { label: 'Inventaires',         href: '/stock/inventaires',         icon: Layers },
  sorties:        { label: 'Sorties directes',    href: '/stock/sorties',             icon: TrendingDown },
  ventes:         { label: 'Ventes',              href: '/stock/ventes',              icon: ShoppingCart },
  mouvements:     { label: 'Mouvements',          href: '/stock/mouvements',          icon: Activity },
  utilisateurs:   { label: 'Utilisateurs',        href: '/admin/utilisateurs',        icon: ShieldCheck },
  audit:          { label: "Journal d'audit",     href: '/admin/audit',               icon: ClipboardList },
};

const NAV_PERMISSION: Record<keyof typeof NAV, string> = {
  dashboard:     '*',
  patients:      'patients.lire',
  consultations: 'consultations.lire',
  prescriptions: 'prescriptions.lire',
  statistiques:  'stats.tableau_bord',
  messages:      '*',
  feedback:      '*',
  medicaments:   'medicaments.lire',
  fournisseurs:  'receptions.lire',
  stock:         'mouvements.lire',
  receptions:    'receptions.lire',
  inventaires:   'inventaires.lire',
  sorties:       'sorties.lire',
  ventes:        'ventes.lire',
  mouvements:    'mouvements.lire',
  utilisateurs:  'admin.utilisateurs.lire',
  audit:         'admin.audit.lire',
};

type NavKey = keyof typeof NAV;
type NavItem = { label: string; href: string; icon: React.ElementType };
type NavGroup = { label: string | null; items: NavItem[] };

function buildNavGroups(can: (p: string) => boolean): NavGroup[] {
  const visible = (key: NavKey) => {
    const perm = NAV_PERMISSION[key];
    return perm === '*' || can(perm);
  };

  const medical: NavItem[]  = ([
    'dashboard', 'patients', 'consultations', 'prescriptions', 'statistiques', 'messages', 'feedback',
  ] as NavKey[]).filter(visible).map((k) => NAV[k]);

  const pharma: NavItem[] = ([
    'medicaments', 'fournisseurs', 'stock', 'receptions', 'inventaires', 'sorties', 'ventes', 'mouvements',
  ] as NavKey[]).filter(visible).map((k) => NAV[k]);

  const admin: NavItem[] = ([
    'utilisateurs', 'audit',
  ] as NavKey[]).filter(visible).map((k) => NAV[k]);

  const groups: NavGroup[] = [];
  if (medical.length)  groups.push({ label: medical.length > 1 ? 'Médical' : null, items: medical });
  if (pharma.length)   groups.push({ label: 'Pharmacie', items: pharma });
  if (admin.length)    groups.push({ label: 'Administration', items: admin });
  if (!groups.length)  groups.push({ label: null, items: [NAV.dashboard] });

  return groups;
}

// ── Component ────────────────────────────────────────────────────────────────

export function Sidebar() {
  const pathname = usePathname();
  const { user, can } = useAuth();
  const { collapsed, setCollapsed, mobileOpen, setMobileOpen, isMobile } = useSidebar();

  const navGroups = buildNavGroups(can);
  // On mobile: always full width; on desktop: animate between full/collapsed
  const isCollapsed = !isMobile && collapsed;
  const sidebarWidth = isCollapsed ? 'var(--sidebar-collapsed)' : 'var(--sidebar-width)';

  const { data: conversations = [] } = useQuery<Array<{ nonLus: number }>>({
    queryKey: ['conversations'],
    queryFn: async () => {
      const res = await api.get('/messages/conversations');
      return res.data?.data ?? res.data ?? [];
    },
    refetchInterval: 15000,
    retry: false,
  });
  const totalNonLus = conversations.reduce((acc, c) => acc + (c.nonLus ?? 0), 0);

  const NavItem = ({ label, href, icon: Icon }: NavItem) => {
    const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href + '/'));
    const badge = href === '/messages' && totalNonLus > 0 ? totalNonLus : 0;
    return (
      <Link href={href} onClick={() => { if (isMobile) setMobileOpen(false); }}>
        <motion.div
          whileTap={{ scale: 0.97 }}
          className={cn(
            'relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 cursor-pointer group',
            isCollapsed && 'justify-center px-0',
            active
              ? 'bg-[var(--sidebar-active-bg)] text-[var(--sidebar-text-active)]'
              : 'text-[var(--sidebar-text)] hover:text-white hover:bg-[var(--sidebar-hover-bg)]'
          )}
        >
          {active && (
            <motion.div
              layoutId="sidebar-active"
              className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-[var(--primary)]"
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            />
          )}
          <div className={cn(
            'relative flex items-center justify-center shrink-0 w-8 h-8 rounded-lg transition-all duration-200',
            active
              ? 'bg-[var(--primary)] text-white shadow-md shadow-[var(--primary)]/25'
              : 'text-[var(--sidebar-text)] group-hover:text-white'
          )}>
            <Icon size={16} />
            {badge > 0 && isCollapsed && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                {badge > 9 ? '9+' : badge}
              </span>
            )}
          </div>
          <AnimatePresence>
            {!isCollapsed && (
              <motion.span
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.2 }}
                className="truncate whitespace-nowrap overflow-hidden flex-1"
              >
                {label}
              </motion.span>
            )}
          </AnimatePresence>
          {!isCollapsed && badge > 0 && (
            <span className="ml-auto shrink-0 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
              {badge > 9 ? '9+' : badge}
            </span>
          )}
          {active && !isCollapsed && badge === 0 && (
            <div className="ml-auto w-1.5 h-1.5 rounded-full bg-[var(--primary)] shadow-sm shadow-[var(--primary)]/60" />
          )}
        </motion.div>
      </Link>
    );
  };

  return (
    <>
      {/* Mobile backdrop */}
      <AnimatePresence>
        {isMobile && mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        animate={
          isMobile
            ? { x: mobileOpen ? 0 : '-100%', width: 'var(--sidebar-width)' }
            : { x: 0, width: sidebarWidth }
        }
        transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
        initial={false}
        className={cn(
          'fixed left-0 top-0 h-full flex flex-col bg-[var(--sidebar-bg)] border-r border-[var(--sidebar-border)] overflow-hidden',
          isMobile ? 'z-50' : 'z-40'
        )}
        style={{ width: isMobile ? 'var(--sidebar-width)' : sidebarWidth }}
      >
        <SidebarBackground />

        {/* Logo */}
        <div className={cn(
          'relative z-10 flex items-center gap-3 px-5 h-16 shrink-0 border-b border-[var(--sidebar-border)]',
          isCollapsed && 'justify-center px-0'
        )}>
          <div className="relative w-9 h-9 rounded-xl gradient-primary flex items-center justify-center shadow-lg shadow-blue-500/25 shrink-0">
            <HeartPulse size={18} className="text-white" />
            <div className="absolute inset-0 rounded-xl animate-glow" />
          </div>
          <AnimatePresence>
            {!isCollapsed && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2 }}
                className="flex-1 min-w-0"
              >
                <p className="text-white/90 font-bold text-sm tracking-tight">DME</p>
                <p className="text-blue-300/40 text-[10px] font-medium">CROUSZ Medical</p>
              </motion.div>
            )}
          </AnimatePresence>
          {/* Mobile close button */}
          {isMobile && (
            <button
              onClick={() => setMobileOpen(false)}
              className="ml-auto p-1.5 rounded-xl text-slate-500 hover:text-white hover:bg-[var(--sidebar-hover-bg)] transition-colors"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Desktop collapse toggle */}
        {!isMobile && (
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="absolute top-[18px] -right-3.5 z-50 w-7 h-7 rounded-full flex items-center justify-center transition-all duration-200 hover:scale-110 group"
            style={{
              background: 'linear-gradient(135deg, #0A1830, #0F2045)',
              border: '1.5px solid rgba(96,165,250,0.35)',
              boxShadow: '0 2px 10px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.04)',
              color: 'rgba(148,163,184,0.8)',
            }}
          >
            <span style={{ transition: 'color 0.2s' }} className="group-hover:text-blue-400">
              {isCollapsed ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
            </span>
          </button>
        )}

        {/* Nav */}
        <nav className="relative z-10 flex-1 px-3 overflow-y-auto py-4 space-y-0.5">
          {navGroups.map((group, gi) => (
            <div key={gi} className={gi > 0 ? 'pt-2' : ''}>
              {gi > 0 && !isCollapsed && (
                <div className="pt-2 pb-2">
                  <div className="separator-gradient" />
                </div>
              )}
              {group.label && !isCollapsed && (
                <AnimatePresence>
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="text-[10px] font-semibold text-slate-600 uppercase tracking-widest px-3 pb-2 pt-1"
                  >
                    {group.label}
                  </motion.p>
                </AnimatePresence>
              )}
              {group.items.map((item) => (
                <NavItem key={item.href} {...item} />
              ))}
            </div>
          ))}
        </nav>

      </motion.aside>
    </>
  );
}
