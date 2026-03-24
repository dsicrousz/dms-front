'use client';

import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/Button';
import { Clock, HeartPulse } from 'lucide-react';

export default function EnAttentePage() {
  const { logout } = useAuth();
  return (
    <div className="min-h-screen relative overflow-hidden bg-[#060B18] flex items-center justify-center p-4">
      {/* Blobs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="animate-blob absolute top-[-20%] left-[-10%] w-[500px] h-[500px] bg-amber-600/15 rounded-full blur-3xl" />
        <div className="animate-blob-delay absolute bottom-[-10%] right-[-5%] w-[400px] h-[400px] bg-blue-600/15 rounded-full blur-3xl" />
        <div className="absolute inset-0 pattern-grid opacity-40" />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, type: 'spring', damping: 20 }}
        className="relative z-10 w-full max-w-md"
      >
        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="relative w-12 h-12 rounded-2xl gradient-primary flex items-center justify-center shadow-2xl shadow-blue-500/40">
            <div className="absolute inset-0 rounded-2xl animate-glow" />
            <HeartPulse size={24} className="text-white" />
          </div>
          <div>
            <p className="text-white font-bold text-lg">DME</p>
            <p className="text-white/40 text-xs">Dossier Médical Électronique</p>
          </div>
        </div>

        <div className="bg-white/[0.06] backdrop-blur-2xl border border-white/[0.1] rounded-3xl p-8 shadow-2xl shadow-black/40 text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-amber-400 to-orange-500 rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-lg shadow-amber-500/40">
            <Clock size={28} className="text-white" />
          </div>
          <h2 className="text-xl font-bold text-white mb-3">Compte en attente</h2>
          <p className="text-white/50 text-sm mb-6 leading-relaxed">
            Votre compte est en cours de validation par un administrateur. Vous serez notifié par email lorsque votre accès sera accordé.
          </p>
          <Button variant="outline" className="w-full border-white/10 text-white/70 hover:text-white hover:bg-white/5" onClick={logout}>
            Se déconnecter
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
