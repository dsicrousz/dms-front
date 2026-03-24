'use client';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useSidebar } from '@/contexts/SidebarContext';
import { Search, Sun, Moon, Home, ChevronRight, Menu, LogOut } from 'lucide-react';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { motion, AnimatePresence } from 'framer-motion';
import { useState, useRef, useEffect } from 'react';

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Administrateur',
  USER: 'Utilisateur',
  PHARMACIEN: 'Pharmacien',
  VENDEUR: 'Vendeur',
  CAISSIER: 'Caissier',
};

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Bonjour';
  if (h < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

interface HeaderProps { title: string; subtitle?: string; breadcrumbs?: { label: string; href?: string }[]; actions?: React.ReactNode; }

export function Header({ title, subtitle, breadcrumbs, actions }: HeaderProps) {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { setMobileOpen } = useSidebar();
  const [searchFocused, setSearchFocused] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <header className="sticky top-0 z-30 glass border-b border-[var(--border)] px-4 lg:px-8">
      <div className="flex items-center justify-between h-14 lg:h-16 gap-3">
        {/* Left: Hamburger (mobile) + Breadcrumbs + Title */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {/* Hamburger — mobile only */}
          <button
            onClick={() => setMobileOpen(true)}
            className="lg:hidden shrink-0 w-9 h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--primary)] hover:border-[var(--primary)]/40 active:scale-95 transition-all duration-200"
            aria-label="Ouvrir le menu"
          >
            <Menu size={18} />
          </button>

          <div className="flex flex-col justify-center min-w-0">
            {breadcrumbs && breadcrumbs.length > 0 && (
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-[var(--text-muted)] mb-0.5">
                <Home size={12} className="text-[var(--text-faint)]" />
                <ChevronRight size={10} className="text-[var(--text-faint)]" />
                {breadcrumbs.map((b, i) => (
                  <span key={i} className="flex items-center gap-1.5">
                    <span className={i === breadcrumbs.length - 1 ? 'text-[var(--primary)] font-medium' : ''}>{b.label}</span>
                    {i < breadcrumbs.length - 1 && <ChevronRight size={10} className="text-[var(--text-faint)]" />}
                  </span>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2 lg:gap-3">
              <h1 className="text-base lg:text-lg font-bold text-[var(--text)] truncate">{title}</h1>
              {subtitle && (
                <span className="hidden sm:inline-flex text-xs text-[var(--text-faint)] bg-[var(--primary-bg)] px-2.5 py-1 rounded-full font-medium border border-[var(--primary-border)]">
                  {subtitle}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Search + Actions */}
        <div className="flex items-center gap-2 lg:gap-3 shrink-0">
          {actions && <div className="flex items-center gap-2">{actions}</div>}

          {/* Search bar — tablet+ only */}
          <motion.div
            animate={{ width: searchFocused ? 280 : 200 }}
            transition={{ duration: 0.3 }}
            className="relative hidden md:block"
          >
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-faint)] pointer-events-none" />
            <input
              type="text"
              placeholder="Rechercher…"
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              className="w-full pl-9 pr-3 py-2 text-sm bg-[var(--surface)] border border-[var(--border)] rounded-xl text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/40 transition-all duration-200"
            />
            <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[var(--text-faint)] bg-[var(--bg)] border border-[var(--border)] px-1.5 py-0.5 rounded font-mono">⌘K</kbd>
          </motion.div>

          {/* Theme toggle */}
          <motion.button
            whileTap={{ scale: 0.9, rotate: 180 }}
            transition={{ duration: 0.3 }}
            onClick={toggle}
            className="w-9 h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--primary)] hover:border-[var(--primary)]/40 transition-all duration-200"
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </motion.button>

          {/* Notifications */}
          <NotificationBell />

          {/* Divider */}
          <div className="hidden lg:block w-px h-8 bg-[var(--border)]" />

          {/* User avatar + dropdown */}
          <div ref={menuRef} className="relative">
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-2.5 hover:opacity-80 transition-opacity"
            >
              <div className="hidden lg:block text-right">
                <p className="text-xs font-semibold text-[var(--text)]">{greeting()}, {user?.prenom}</p>
                <p className="text-[10px] text-[var(--text-faint)] capitalize">{date}</p>
              </div>
              <div className="w-9 h-9 rounded-full gradient-primary flex items-center justify-center text-white text-xs font-bold shadow-md shadow-blue-500/20 ring-2 ring-[var(--surface)]">
                {user ? `${user.prenom[0]}${user.nom[0]}`.toUpperCase() : '?'}
              </div>
            </button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 top-full mt-2 w-56 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-xl shadow-black/10 overflow-hidden z-50"
                >
                  {/* User card */}
                  <div className="px-4 py-3 border-b border-[var(--border)] flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full gradient-primary flex items-center justify-center text-white text-xs font-bold shrink-0">
                      {user ? `${user.prenom[0]}${user.nom[0]}`.toUpperCase() : '?'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--text)] truncate">{user?.prenom} {user?.nom}</p>
                      <p className="text-[10px] text-[var(--text-faint)] truncate">{ROLE_LABELS[user?.role ?? ''] ?? user?.role}</p>
                    </div>
                  </div>
                  {/* Actions */}
                  <div className="p-1.5">
                    <button
                      onClick={() => { toggle(); setMenuOpen(false); }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)] transition-colors"
                    >
                      {theme === 'dark'
                        ? <Sun size={15} className="text-amber-400 shrink-0" />
                        : <Moon size={15} className="text-blue-500 shrink-0" />}
                      <span>{theme === 'dark' ? 'Mode clair' : 'Mode sombre'}</span>
                    </button>
                    <button
                      onClick={() => { logout(); setMenuOpen(false); }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] transition-colors"
                    >
                      <LogOut size={15} className="shrink-0" />
                      <span>Déconnexion</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
}
