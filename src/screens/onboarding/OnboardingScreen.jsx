import { ArrowRight, Cpu, Mic, Video } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { BrandLogo } from '../../components/BrandLogo.jsx';

const SLIDES = [
  {
    id: 'connect',
    title: 'Connect Without Boundaries',
    description: 'Connect with clients and developers through live online meetings.',
    image: '/src/assets/images/onboarding_connect_1796223298146.jpg',
    fallbackLabel: 'Live online meetings across teams',
    icon: Video,
  },
  {
    id: 'conversations',
    title: 'Real-Time Conversations',
    description:
      'Discuss software requirements through live video meetings and instant conversation transcription.',
    image: '/src/assets/images/onboarding_clarity_1796223297848.jpg',
    fallbackLabel: 'Instant live meeting transcription',
    icon: Mic,
  },
  {
    id: 'requirements',
    title: 'Turn Conversations into Requirements',
    description:
      'Transform spoken discussions into structured software requirements with intelligent analysis.',
    image: '/src/assets/images/onboarding_projects_1796223298991.jpg',
    fallbackLabel: 'AI-powered requirement intelligence',
    icon: Cpu,
  },
];

export function OnboardingScreen({ onComplete }) {
  const [step, setStep] = useState(0);
  const [failedImages, setFailedImages] = useState({});
  const slide = SLIDES[step];
  const isLast = step === SLIDES.length - 1;
  const FallbackIcon = slide.icon;

  const handleNext = () => {
    if (isLast) {
      onComplete();
    } else {
      setStep((s) => Math.min(SLIDES.length - 1, s + 1));
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] flex flex-col justify-between">
      <header className="w-full max-w-5xl mx-auto px-5 sm:px-8 pt-6 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <BrandLogo size={36} />
          <span className="font-display font-bold text-lg text-[#172033] tracking-tight">
            OmniBridge Sync
          </span>
        </div>

        <button
          type="button"
          onClick={onComplete}
          className="min-h-[44px] px-4 text-sm font-medium text-[#64748B] hover:text-[#172033] transition-colors whitespace-nowrap shrink-0"
        >
          Skip
        </button>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 py-6 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          <motion.div
            key={slide.id}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="w-full aspect-[4/3] rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden flex items-center justify-center"
          >
            {!failedImages[slide.id] ? (
              <img
                src={slide.image}
                alt={slide.title}
                referrerPolicy="no-referrer"
                onError={() => setFailedImages((prev) => ({ ...prev, [slide.id]: true }))}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-indigo-50 to-slate-100 flex flex-col items-center justify-center p-8 text-center">
                <FallbackIcon className="w-14 h-14 text-[#4F46E5] mb-3" />
                <p className="text-sm font-medium text-[#64748B]">{slide.fallbackLabel}</p>
              </div>
            )}
          </motion.div>

          <motion.div
            key={`${slide.id}-copy`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center text-center lg:items-start lg:text-left"
          >
            <p className="text-xs font-medium text-[#4F46E5] mb-3 tabular-nums">
              Step {step + 1} of {SLIDES.length}
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#172033] tracking-tight leading-tight text-balance">
              {slide.title}
            </h1>
            <p className="mt-4 text-base text-[#64748B] leading-relaxed max-w-md">
              {slide.description}
            </p>

            <div className="mt-8 flex items-center gap-2.5" role="tablist" aria-label="Onboarding steps">
              {SLIDES.map((item, idx) => {
                const active = idx === step;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => setStep(idx)}
                    className="min-h-[44px] flex items-center justify-center px-1"
                  >
                    <span
                      className={`h-2 rounded-full transition-all duration-200 ${
                        active ? 'w-7 bg-[#4F46E5]' : 'w-2 bg-slate-300 hover:bg-slate-400'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="mt-6 w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={handleNext}
                className="min-h-[48px] px-7 py-3 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white font-medium text-sm flex items-center justify-center gap-2 shadow-sm shadow-[#4F46E5]/20 transition-all whitespace-nowrap shrink-0"
              >
                <span>{isLast ? 'Get Started' : 'Next'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {step > 0 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  className="min-h-[48px] px-5 py-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-[#172033] font-medium text-sm transition-colors whitespace-nowrap shrink-0"
                >
                  Previous
                </button>
              )}
            </div>
          </motion.div>
        </div>
      </main>

      <footer className="w-full max-w-5xl mx-auto px-5 sm:px-8 py-5 text-center lg:text-left">
        <p className="text-xs text-[#64748B]">
          OmniBridge Sync · Live Meeting &amp; Requirement Intelligence Platform
        </p>
      </footer>
    </div>
  );
}
