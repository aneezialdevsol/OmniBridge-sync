import { motion } from 'motion/react';
import { useEffect } from 'react';
import { BrandLogo } from '../../components/BrandLogo.jsx';

export function SplashScreen({ isReady, onFinish }) {
  useEffect(() => {
    if (!isReady) return;
    const timer = window.setTimeout(onFinish, 1300);
    return () => window.clearTimeout(timer);
  }, [isReady, onFinish]);

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#4F46E5] via-[#6366F1] to-[#8B5CF6] text-white flex flex-col items-center justify-between px-6 py-12 select-none">
      <div className="h-6" />

      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center text-center max-w-md"
      >
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="mb-6"
        >
          <BrandLogo size={84} variant="light" />
        </motion.div>

        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
          OmniBridge Sync
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-indigo-100 leading-relaxed text-balance">
          Better Conversations. Clearer Requirements.
        </p>
      </motion.div>

      <div className="flex flex-col items-center gap-4">
        <div className="flex items-center gap-2" aria-label="Loading OmniBridge Sync">
          <span className="w-2 h-2 rounded-full bg-white/85 animate-bounce [animation-delay:-0.25s]" />
          <span className="w-2 h-2 rounded-full bg-white/85 animate-bounce [animation-delay:-0.12s]" />
          <span className="w-2 h-2 rounded-full bg-white/85 animate-bounce" />
        </div>
        <button
          type="button"
          onClick={onFinish}
          className="min-h-[44px] px-4 text-xs font-medium text-indigo-100/90 hover:text-white transition-colors"
        >
          Tap to continue
        </button>
      </div>
    </div>
  );
}
