'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, type Variants } from 'framer-motion';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { api, getErrorMessage } from '@/lib/api';
import { setTokens } from '@/lib/auth';
import { useAuth } from '@/contexts/AuthContext';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Mail, Lock, AlertTriangle, Clock, ArrowRight, HeartPulse } from 'lucide-react';

const schema = z.object({
  email: z.string().email('Email invalide'),
  motDePasse: z.string().min(1, 'Mot de passe requis'),
});
type FormData = z.infer<typeof schema>;

const INPUT_STYLE = [
  '[&_label]:text-slate-500 [&_label]:font-medium [&_label]:text-xs [&_label]:tracking-wide [&_label]:uppercase',
  '[&_input]:bg-white [&_input]:border-slate-200/80 [&_input]:text-slate-900 [&_input]:placeholder:text-slate-300',
  '[&_input]:rounded-xl [&_input]:shadow-sm',
  '[&_input:hover]:border-blue-300/70',
  '[&_input:focus]:border-blue-500 [&_input:focus]:ring-blue-500/10 [&_input:focus]:bg-white [&_input:focus]:shadow-md',
  '[&_input]:transition-all [&_input]:duration-200',
].join(' ');

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 16 },
  show:   { opacity: 1, y: 0,  transition: { duration: 0.5, ease: 'easeOut' } },
};
const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
};

export default function LoginPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [error, setError] = useState('');
  const [emailNonVerifie, setEmailNonVerifie] = useState(false);
  const [compteEnAttente, setCompteEnAttente] = useState(false);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', motDePasse: '' },
  });

  const onSubmit = async (data: FormData) => {
    setError(''); setEmailNonVerifie(false); setCompteEnAttente(false);
    try {
      const res = await api.post('/auth/login', data);
      const tokens = res.data.data ?? res.data;
      setTokens(tokens.accessToken, tokens.refreshToken);
      await refresh();
      router.push('/dashboard');
    } catch (err) {
      const msg = getErrorMessage(err);
      if (msg === 'EMAIL_NON_VERIFIE') setEmailNonVerifie(true);
      else if (msg === 'COMPTE_EN_ATTENTE') setCompteEnAttente(true);
      else setError(msg);
    }
  };

  return (
    <AuthLayout>
      <motion.div variants={stagger} initial="hidden" animate="show">

        {/* ── Header ── */}
        <motion.div variants={fadeUp} className="mb-8">
          {/* Mini logo visible only if we want it here — hidden, already in cover */}
          <div className="flex items-center gap-2.5 mb-5 lg:hidden">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg,#2563EB,#3B82F6)' }}>
              <HeartPulse size={16} className="text-white" />
            </div>
            <span className="text-slate-700 font-semibold text-sm">DME · CROUSZ</span>
          </div>
          <p className="text-xs font-semibold tracking-[0.12em] uppercase text-blue-500/80 mb-2">
            Espace sécurisé
          </p>
          <h1 className="text-[1.85rem] font-black text-slate-900 leading-tight tracking-tight">
            Bon retour 👋
          </h1>
          <p className="text-slate-400 mt-1.5 text-sm">
            Connectez-vous à votre espace médical
          </p>
        </motion.div>

        {/* ── Alerts ── */}
        {emailNonVerifie && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="mb-5 p-4 rounded-2xl"
            style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.3)' }}
          >
            <div className="flex items-center gap-2 mb-1.5">
              <div className="w-6 h-6 rounded-lg flex items-center justify-center"
                style={{ background: 'rgba(251,191,36,0.15)' }}>
                <AlertTriangle size={13} className="text-amber-500" />
              </div>
              <p className="text-amber-700 text-sm font-semibold">Email non confirmé</p>
            </div>
            <p className="text-amber-600/70 text-xs mb-2 ml-8">
              Confirmez votre adresse avant de vous connecter.
            </p>
            <Link href="/verification-email"
              className="ml-8 text-xs text-amber-600 underline hover:text-amber-700 font-medium">
              Renvoyer l&apos;email de confirmation →
            </Link>
          </motion.div>
        )}

        {compteEnAttente && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="mb-5 p-4 rounded-2xl"
            style={{ background: 'rgba(59,130,246,0.07)', border: '1px solid rgba(59,130,246,0.25)' }}
          >
            <div className="flex items-center gap-2 mb-1.5">
              <div className="w-6 h-6 rounded-lg flex items-center justify-center"
                style={{ background: 'rgba(59,130,246,0.15)' }}>
                <Clock size={13} className="text-blue-500" />
              </div>
              <p className="text-blue-700 text-sm font-semibold">Compte en attente de validation</p>
            </div>
            <p className="text-blue-600/70 text-xs ml-8 leading-relaxed">
              Votre adresse email a été confirmée. Votre compte est en cours d&apos;examen par un administrateur.
              Vous recevrez un email dès que votre accès sera activé.
            </p>
          </motion.div>
        )}

        {error && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="mb-5 flex items-start gap-3 p-4 rounded-2xl"
            style={{ background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.22)' }}
          >
            <div className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
              style={{ background: 'rgba(239,68,68,0.12)' }}>
              <span className="text-red-500 text-xs font-bold">!</span>
            </div>
            <p className="text-red-600 text-sm">{error}</p>
          </motion.div>
        )}

        {/* ── Form card ── */}
        <motion.div
          variants={fadeUp}
          className="rounded-3xl p-6 shadow-xl shadow-slate-200/80"
          style={{
            background: 'rgba(255,255,255,0.85)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(226,232,240,0.8)',
          }}
        >
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

            {/* Email */}
            <div className="relative">
              <Mail size={15} className="absolute left-3.5 top-[2.45rem] text-slate-300 z-10 pointer-events-none" />
              <div className={INPUT_STYLE}>
                <Input
                  label="Adresse email"
                  type="email"
                  placeholder="vous@exemple.com"
                  error={errors.email?.message}
                  className="pl-10"
                  {...register('email')}
                />
              </div>
            </div>

            {/* Password */}
            <div className="relative">
              <Lock size={15} className="absolute left-3.5 top-[2.45rem] text-slate-300 z-10 pointer-events-none" />
              <div className={INPUT_STYLE}>
                <Input
                  label="Mot de passe"
                  type="password"
                  placeholder="••••••••"
                  error={errors.motDePasse?.message}
                  className="pl-10"
                  {...register('motDePasse')}
                />
              </div>
            </div>

            {/* Forgot password */}
            <div className="flex justify-end">
              <Link href="/reinitialisation"
                className="text-xs text-blue-500 hover:text-blue-600 font-semibold transition-colors">
                Mot de passe oublié ?
              </Link>
            </div>

            {/* Submit */}
            <Button
              type="submit"
              loading={isSubmitting}
              size="lg"
              className="w-full mt-1 group"
            >
              <span className="flex items-center justify-center gap-2">
                Se connecter
                <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-1" />
              </span>
            </Button>
          </form>
        </motion.div>

        {/* ── Footer ── */}
        <motion.p variants={fadeUp} className="mt-6 text-center text-sm text-slate-400">
          Pas encore de compte ?{' '}
          <Link href="/inscription" className="text-blue-600 hover:text-blue-700 font-bold transition-colors">
            Créer un compte
          </Link>
        </motion.p>

        <motion.div variants={fadeUp} className="mt-6 pt-5 border-t border-slate-100">
          <p className="text-center text-[11px] text-slate-300 tracking-wide">
            Accès réservé au personnel autorisé du CROUSZ
          </p>
        </motion.div>

      </motion.div>
    </AuthLayout>
  );
}
