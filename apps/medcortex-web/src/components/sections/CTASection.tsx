import { motion, useInView } from "framer-motion";
import { ArrowRight, Check } from "lucide-react";
import { useRef } from "react";

export default function CTASection() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-100px" });

  return (
    <section id="cta" className="relative overflow-hidden py-16 lg:py-24">
      <motion.div
        ref={ref}
        initial={{ opacity: 0, y: 32 }}
        animate={inView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        className="cta-premium-panel mc-site-container relative"
      >
        <div className="cta-line cta-line--one" />
        <div className="cta-line cta-line--two" />

        <div className="relative z-10 flex min-h-[320px] items-center justify-center px-6 py-12 sm:px-10 lg:px-14">
          <div className="mx-auto w-full max-w-[820px] text-center">
            <motion.h2
              initial={{ opacity: 0, y: 18 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: 0.12, duration: 0.6 }}
              className="mx-auto max-w-[760px] text-3xl font-extrabold leading-[1.08] tracking-[-0.04em] text-white sm:text-4xl"
            >
              Transforme sua clínica em uma operação inteligente
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: 0.22, duration: 0.6 }}
              className="mx-auto mt-4 max-w-[680px] text-sm font-medium leading-[1.65] text-white/72"
            >
              Junte-se a clínicas que já automatizaram sua gestão, reduziram o
              no-show e escalaram seus resultados com o MedCortex.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: 0.32, duration: 0.6 }}
              className="mt-7 flex flex-col justify-center gap-3 sm:flex-row"
            >
              <button type="button" className="cta-primary-button group">
                Começar agora — Grátis por 14 dias
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>
              <button type="button" className="cta-secondary-button">
                Falar com especialista
              </button>
            </motion.div>

            <div className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[10px] font-semibold text-white/66">
              {["14 dias grátis", "Sem cartão de crédito", "Cancele quando quiser"].map(
                (item) => (
                  <span key={item} className="flex items-center gap-1.5">
                    <Check className="h-3 w-3 text-[#5af0be]" strokeWidth={3} />
                    {item}
                  </span>
                ),
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
