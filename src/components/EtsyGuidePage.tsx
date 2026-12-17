import { HelpCircle, KeyRound, Mail, Tv } from 'lucide-react';
import type { AppRoute } from './Header';

interface EtsyGuidePageProps {
  onNavigate: (route: AppRoute) => void;
}

export function EtsyGuidePage({ onNavigate }: EtsyGuidePageProps) {
  return (
    <div className="min-h-screen bg-[#0B0718] text-slate-50 py-16 px-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-12">
          <p className="text-sm font-medium text-amber-400 mb-2">
            Etsy Customer Setup Guide
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-white text-balance mb-4">
            Welcome to PartyPlay
          </h1>
          <p className="text-lg text-slate-300 leading-relaxed">
            Follow these simple steps to activate your digital purchase and start hosting family
            and friends game nights on your television.
          </p>
        </div>

        <div className="space-y-6 mb-14">
          <div className="bg-[#140E29] border border-white/10 rounded-3xl p-8 flex flex-col sm:flex-row gap-6">
            <div className="w-12 h-12 rounded-2xl bg-violet-600/20 border border-violet-400/30 flex items-center justify-center shrink-0">
              <KeyRound className="w-6 h-6 text-violet-300" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white mb-2">
                01. Locate Your Etsy Activation Code
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                After purchasing on Etsy, open your Etsy account under Purchases and Reviews to
                download your welcome PDF, or check your Etsy messages for your unique key
                formatted like <span className="font-mono text-white">PPLAY-XXXX-XXXX-XXXX</span>.
              </p>
            </div>
          </div>

          <div className="bg-[#140E29] border border-white/10 rounded-3xl p-8 flex flex-col sm:flex-row gap-6">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center shrink-0">
              <Tv className="w-6 h-6 text-sky-300" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white mb-2">
                02. Activate on Your Living Room Display
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Open PartyPlay on your Smart TV web browser or a laptop connected to your TV via
                HDMI or AirPlay/Chromecast. Go to Activate Code, enter your license key, and save
                the Recovery Code displayed after activation.
              </p>
            </div>
          </div>

          <div className="bg-[#140E29] border border-white/10 rounded-3xl p-8 flex flex-col sm:flex-row gap-6">
            <div className="w-12 h-12 rounded-2xl bg-orange-500/20 border border-orange-400/30 flex items-center justify-center shrink-0">
              <Tv className="w-6 h-6 text-orange-300" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white mb-2">
                03. Watch on TV &amp; Write Answers on Paper
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Click Start TV Mode, pick a game, and hand everyone pen and paper. Questions,
                countdowns, and answer reveals run automatically on the TV so players never need
                phones or clicks.
              </p>
            </div>
          </div>
        </div>

        <div className="bg-[#16102E] border border-white/10 rounded-3xl p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <HelpCircle className="w-6 h-6 text-pink-400 shrink-0 mt-1" />
            <div>
              <h3 className="font-display text-xl font-bold text-white mb-1">
                Need Help With Your Order or Key?
              </h3>
              <p className="text-sm text-slate-300">
                Message our shop directly on Etsy with your order number or email{' '}
                <a
                  href="mailto:support@partyplay.studio"
                  className="text-violet-300 underline underline-offset-2"
                >
                  support@partyplay.studio
                </a>
                .
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="mailto:support@partyplay.studio"
              className="inline-flex items-center gap-2 px-5 py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-white text-sm font-semibold rounded-xl transition-colors"
            >
              <Mail className="w-4 h-4" />
              Contact Support
            </a>
            <button
              type="button"
              onClick={() => onNavigate('activate')}
              className="px-5 py-3 bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Activate Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
