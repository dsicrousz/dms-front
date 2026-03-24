'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { api, getErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Mail, CheckCircle, XCircle, Loader2, ArrowLeft } from 'lucide-react';

type State = 'check-email' | 'verifying' | 'success' | 'error';

function VerificationContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get('token');

  const [state, setState] = useState<State>(token ? 'verifying' : 'check-email');
  const [errorMsg, setErrorMsg] = useState('');
  const [resendEmail, setResendEmail] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendDone, setResendDone] = useState(false);
  const [showResend, setShowResend] = useState(false);

  useEffect(() => {
    if (!token) return;
    api.get(`/auth/verifier-email?token=${token}`)
      .then(() => setState('success'))
      .catch((err) => {
        setErrorMsg(getErrorMessage(err));
        setState('error');
      });
  }, [token]);

  const handleResend = async () => {
    if (!resendEmail.trim()) return;
    setResendLoading(true);
    try {
      await api.post('/auth/renvoyer-verification', { email: resendEmail });
      setResendDone(true);
    } catch {
      setResendDone(true);
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
    >
      {/* Verifying */}
      {state === 'verifying' && (
        <div className="text-center py-6">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mx-auto mb-6">
            <Loader2 size={28} className="text-indigo-500 animate-spin" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-2">Vérification en cours…</h1>
          <p className="text-slate-500 text-sm">Validation de votre lien de confirmation.</p>
        </div>
      )}

      {/* Success */}
      {state === 'success' && (
        <div className="text-center py-4">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-emerald-500/25"
            style={{ background: 'linear-gradient(135deg, #10B981, #059669)' }}>
            <CheckCircle size={28} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-3">Email confirmé !</h1>
          <p className="text-slate-500 text-sm leading-relaxed mb-8 max-w-sm mx-auto">
            Votre adresse email a été vérifiée. Votre compte est en attente de validation par un administrateur. Vous recevrez un email dès que votre accès sera activé.
          </p>
          <Button onClick={() => router.push('/login')} size="lg" className="w-full">
            Retour à la connexion
          </Button>
        </div>
      )}

      {/* Error */}
      {state === 'error' && (
        <div className="text-center py-4">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-red-500/20"
            style={{ background: 'linear-gradient(135deg, #EF4444, #DC2626)' }}>
            <XCircle size={28} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-2">Lien invalide</h1>
          <p className="text-slate-500 text-sm mb-1">{errorMsg}</p>
          <p className="text-slate-500 text-sm mb-7">Saisissez votre email pour recevoir un nouveau lien.</p>

          {!resendDone ? (
            <div className="flex gap-2">
              <input
                type="email"
                placeholder="votre@email.com"
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleResend()}
                className="flex-1 px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 focus:bg-white transition-all"
              />
              <Button onClick={handleResend} loading={resendLoading} size="sm">Renvoyer</Button>
            </div>
          ) : (
            <p className="text-sm text-emerald-600 font-medium">✓ Si cet email existe, un nouveau lien a été envoyé.</p>
          )}
        </div>
      )}

      {/* Check email */}
      {state === 'check-email' && (
        <div>
          {/* Header */}
          <div className="mb-8">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-5"
              style={{ background: 'linear-gradient(135deg, #EFF6FF, #DBEAFE)', border: '1px solid #BFDBFE' }}>
              <Mail size={24} className="text-blue-600" />
            </div>
            <h1 className="text-[1.75rem] font-bold text-slate-900 leading-tight">Vérifiez votre email</h1>
            <p className="text-slate-500 mt-2 text-sm leading-relaxed">
              Un email de confirmation vous a été envoyé. Cliquez sur le lien qu&apos;il contient pour confirmer votre adresse.
            </p>
          </div>

          {/* Steps */}
          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5 mb-7">
            <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-3">Comment procéder</p>
            <ol className="space-y-2.5">
              {[
                'Ouvrez votre boîte email',
                'Cherchez un email de DME (vérifiez les spams)',
                'Cliquez sur "Confirmer mon adresse"',
              ].map((step, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-slate-600">
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-600 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>

          {/* Resend */}
          <div className="border-t border-slate-100 pt-5">
            {!resendDone ? (
              !showResend ? (
                <button
                  onClick={() => setShowResend(true)}
                  className="text-sm text-slate-400 hover:text-blue-600 transition-colors underline underline-offset-2"
                >
                  Je n&apos;ai pas reçu l&apos;email →
                </button>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-slate-500">Entrez votre adresse email pour recevoir un nouveau lien :</p>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      placeholder="votre@email.com"
                      value={resendEmail}
                      onChange={(e) => setResendEmail(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleResend()}
                      className="flex-1 px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 focus:bg-white transition-all"
                    />
                    <Button onClick={handleResend} loading={resendLoading} size="sm">Renvoyer</Button>
                  </div>
                </div>
              )
            ) : (
              <p className="text-sm text-emerald-600 font-medium">✓ Si cet email existe, un nouveau lien a été envoyé.</p>
            )}
          </div>
        </div>
      )}

      {/* Back link */}
      {state !== 'verifying' && (
        <p className="mt-7 text-center text-sm">
          <Link href="/login" className="inline-flex items-center gap-1.5 text-blue-600 hover:text-blue-700 font-medium transition-colors">
            <ArrowLeft size={14} />
            Retour à la connexion
          </Link>
        </p>
      )}
    </motion.div>
  );
}

export default function VerificationEmailPage() {
  return (
    <AuthLayout>
      <Suspense fallback={
        <div className="flex flex-col items-center justify-center py-12">
          <Loader2 size={32} className="text-blue-500 animate-spin mb-4" />
          <p className="text-slate-400 text-sm">Chargement…</p>
        </div>
      }>
        <VerificationContent />
      </Suspense>
    </AuthLayout>
  );
}
