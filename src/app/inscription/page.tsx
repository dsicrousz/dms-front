'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { api, getErrorMessage } from '@/lib/api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { User, Mail, Lock } from 'lucide-react';

const schema = z.object({
  nom: z.string().min(2, 'Nom requis'),
  prenom: z.string().min(2, 'Prénom requis'),
  email: z.string().email('Email invalide'),
  motDePasse: z.string()
    .min(8, 'Au moins 8 caractères')
    .regex(/[A-Z]/, 'Au moins une lettre majuscule')
    .regex(/[a-z]/, 'Au moins une lettre minuscule')
    .regex(/\d/, 'Au moins un chiffre'),
  confirmation: z.string(),
}).refine((d) => d.motDePasse === d.confirmation, {
  message: 'Les mots de passe ne correspondent pas',
  path: ['confirmation'],
});
type FormData = z.infer<typeof schema>;

const LIGHT_INPUT = '[&_label]:text-slate-600 [&_label]:font-medium [&_input]:bg-slate-50 [&_input]:border-slate-200 [&_input]:text-slate-900 [&_input]:placeholder:text-slate-400 [&_input:hover]:border-slate-300 [&_input:focus]:border-blue-500 [&_input:focus]:ring-blue-500/10 [&_input:focus]:bg-white';
const LIGHT_INPUT_HINT = LIGHT_INPUT + ' [&_p]:text-slate-400';

export default function InscriptionPage() {
  const router = useRouter();
  const [error, setError] = useState('');

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setError('');
    try {
      const res = await api.post('/auth/inscription', {
        nom: data.nom,
        prenom: data.prenom,
        email: data.email,
        motDePasse: data.motDePasse,
      });
      const body = res.data?.data ?? res.data;
      if (body?.premierUtilisateur) {
        router.push('/login');
      } else {
        router.push('/verification-email');
      }
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <AuthLayout>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      >
        {/* Header */}
        <div className="mb-7">
          <h1 className="text-[1.75rem] font-bold text-slate-900 leading-tight">Créer un compte</h1>
          <p className="text-slate-500 mt-1.5 text-sm">Rejoignez le système de gestion médicale</p>
        </div>

        {/* Error */}
        {error && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
            className="mb-5 flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-2xl"
          >
            <span className="text-red-500 shrink-0 text-sm">⚠</span>
            <p className="text-red-600 text-sm">{error}</p>
          </motion.div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Prénom + Nom */}
          <div className="grid grid-cols-2 gap-3">
            <div className="relative">
              <User size={14} className="absolute left-3.5 top-[2.35rem] text-slate-400 z-10 pointer-events-none" />
              <div className={LIGHT_INPUT}>
                <Input label="Prénom" placeholder="Jean"
                  error={errors.prenom?.message} className="pl-10" {...register('prenom')} />
              </div>
            </div>
            <div className={LIGHT_INPUT}>
              <Input label="Nom" placeholder="Dupont"
                error={errors.nom?.message} {...register('nom')} />
            </div>
          </div>

          {/* Email */}
          <div className="relative">
            <Mail size={14} className="absolute left-3.5 top-[2.35rem] text-slate-400 z-10 pointer-events-none" />
            <div className={LIGHT_INPUT}>
              <Input label="Email" type="email" placeholder="vous@exemple.com"
                error={errors.email?.message} className="pl-10" {...register('email')} />
            </div>
          </div>

          {/* Mot de passe */}
          <div className="relative">
            <Lock size={14} className="absolute left-3.5 top-[2.35rem] text-slate-400 z-10 pointer-events-none" />
            <div className={LIGHT_INPUT_HINT}>
              <Input label="Mot de passe" type="password" placeholder="••••••••"
                error={errors.motDePasse?.message}
                hint="8 car. min · 1 majuscule · 1 minuscule · 1 chiffre"
                className="pl-10" {...register('motDePasse')} />
            </div>
          </div>

          {/* Confirmation */}
          <div className="relative">
            <Lock size={14} className="absolute left-3.5 top-[2.35rem] text-slate-400 z-10 pointer-events-none" />
            <div className={LIGHT_INPUT}>
              <Input label="Confirmer le mot de passe" type="password" placeholder="••••••••"
                error={errors.confirmation?.message} className="pl-10" {...register('confirmation')} />
            </div>
          </div>

          <Button type="submit" loading={isSubmitting} size="lg" className="w-full mt-1">
            Créer mon compte
          </Button>
        </form>

        <p className="mt-7 text-center text-sm text-slate-500">
          Déjà inscrit ?{' '}
          <Link href="/login" className="text-blue-600 hover:text-blue-700 font-semibold transition-colors">
            Se connecter
          </Link>
        </p>

        <div className="mt-8 pt-6 border-t border-slate-100">
          <p className="text-center text-xs text-slate-400">
            Votre compte sera activé par un administrateur après validation
          </p>
        </div>
      </motion.div>
    </AuthLayout>
  );
}
