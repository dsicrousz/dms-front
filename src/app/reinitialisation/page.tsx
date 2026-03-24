'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { api } from '@/lib/api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Mail, CheckCircle, ArrowLeft } from 'lucide-react';

const schema = z.object({ email: z.string().email('Email invalide') });
type FormData = z.infer<typeof schema>;

const LIGHT_INPUT = '[&_label]:text-slate-600 [&_label]:font-medium [&_input]:bg-slate-50 [&_input]:border-slate-200 [&_input]:text-slate-900 [&_input]:placeholder:text-slate-400 [&_input:hover]:border-slate-300 [&_input:focus]:border-blue-500 [&_input:focus]:ring-blue-500/10 [&_input:focus]:bg-white';

export default function ReinitialiserPage() {
  const [sent, setSent] = useState(false);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    await api.post('/auth/mot-de-passe-oublie', data).catch(() => {});
    setSent(true);
  };

  return (
    <AuthLayout>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      >
        {sent ? (
          /* Success state */
          <div className="text-center py-4">
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-emerald-500/25"
              style={{ background: 'linear-gradient(135deg, #10B981, #059669)' }}
            >
              <CheckCircle size={28} className="text-white" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mb-3">Email envoyé !</h1>
            <p className="text-slate-500 text-sm leading-relaxed mb-8 max-w-sm mx-auto">
              Si un compte existe pour cet email, vous recevrez un lien de réinitialisation dans quelques minutes. Vérifiez vos spams si besoin.
            </p>
            <Link href="/login">
              <Button className="w-full" size="lg">Retour à la connexion</Button>
            </Link>
          </div>
        ) : (
          /* Form state */
          <>
            {/* Icon + Header */}
            <div className="mb-8">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center mb-5"
                style={{ background: 'linear-gradient(135deg, #EFF6FF, #DBEAFE)', border: '1px solid #BFDBFE' }}
              >
                <Mail size={22} className="text-blue-600" />
              </div>
              <h1 className="text-[1.75rem] font-bold text-slate-900 leading-tight">Mot de passe oublié</h1>
              <p className="text-slate-500 mt-1.5 text-sm leading-relaxed">
                Entrez votre email pour recevoir un lien de réinitialisation.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className={LIGHT_INPUT}>
                <Input label="Adresse email" type="email" placeholder="vous@exemple.com"
                  error={errors.email?.message} {...register('email')} />
              </div>
              <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
                Envoyer le lien
              </Button>
            </form>

            <p className="mt-7 text-center text-sm">
              <Link href="/login" className="inline-flex items-center gap-1.5 text-blue-600 hover:text-blue-700 font-medium transition-colors">
                <ArrowLeft size={14} />
                Retour à la connexion
              </Link>
            </p>
          </>
        )}
      </motion.div>
    </AuthLayout>
  );
}
