import { Check, Landmark, Globe } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function LoginScreen() {
  const { t, lang, setLang, signInWithGoogle } = useApp();

  return (
    <div className="min-h-screen bg-[#f6f7f8] flex flex-col lg:flex-row">
      {/* Left / Start structural brand panel */}
      <div className="lg:w-[48%] bg-[#0f2330] text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0e6b5e] flex items-center justify-center shrink-0">
              <Landmark className="w-5 h-5 text-white" />
            </div>
            <span className="text-base font-bold tracking-tight whitespace-nowrap">
              {t.appName}
            </span>
          </div>
          <div className="inline-flex items-center gap-1 p-0.5 bg-white/10 rounded-lg">
            <button
              type="button"
              onClick={() => setLang('fr')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                lang === 'fr' ? 'bg-white text-[#0f2330]' : 'text-slate-200 hover:text-white'
              }`}
            >
              FR
            </button>
            <button
              type="button"
              onClick={() => setLang('ar')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                lang === 'ar' ? 'bg-white text-[#0f2330]' : 'text-slate-200 hover:text-white'
              }`}
            >
              العربية
            </button>
          </div>
        </div>

        <div className="py-12 lg:py-0 max-w-lg">
          <p className="text-xs font-semibold text-emerald-300 tracking-wide mb-4">
            {t.appSubtitle}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold leading-tight text-balance mb-5">
            {t.loginHeadline}
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed mb-8">
            {t.loginDesc}
          </p>

          <ul className="space-y-3 text-sm text-slate-200">
            {[t.loginFeature1, t.loginFeature2, t.loginFeature3, t.loginFeature4].map((feat) => (
              <li key={feat} className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="text-xs text-slate-400 flex items-center gap-2">
          <Globe className="w-3.5 h-3.5" />
          <span>{lang === 'ar' ? 'الجزائر — الدينار الجزائري (د.ج)' : 'Algérie — Dinar algérien (DA)'}</span>
        </div>
      </div>

      {/* Right / End sign-in action panel */}
      <div className="flex-1 flex items-center justify-center p-8 sm:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8">
          <h2 className="text-xl font-bold text-slate-900 mb-2">
            {lang === 'ar' ? 'تسجيل الدخول إلى المكتب' : 'Accès à l\'espace cabinet'}
          </h2>
          <p className="text-sm text-slate-500 mb-7">
            {lang === 'ar'
              ? 'استخدم حساب Google المهني للوصول الآمن إلى ملفات العملاء والأشغال.'
              : 'Connectez-vous avec votre compte Google professionnel pour accéder aux dossiers et travaux.'}
          </p>

          <button
            type="button"
            onClick={signInWithGoogle}
            className="w-full inline-flex items-center justify-center gap-3 px-4 py-3 text-sm font-semibold text-white bg-[#0e6b5e] rounded-lg hover:bg-[#0a544a] transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>{t.loginBtn}</span>
          </button>

          <div className="mt-7 pt-5 border-t border-slate-100 grid grid-cols-3 gap-3 text-center">
            <div>
              <div className="text-base font-bold font-mono tabular-nums text-slate-900">15</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {lang === 'ar' ? 'وحدة' : 'Modules'}
              </div>
            </div>
            <div>
              <div className="text-base font-bold font-mono tabular-nums text-slate-900">58</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {lang === 'ar' ? 'ولاية' : 'Wilayas'}
              </div>
            </div>
            <div>
              <div className="text-base font-bold font-mono tabular-nums text-slate-900">FR/AR</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {lang === 'ar' ? 'ثنائي اللغة' : 'Bilingue'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
