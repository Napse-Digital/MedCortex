import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  CalendarCheck2,
  Clock3,
  Play,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UsersRound,
} from "lucide-react";
import heroBrain from "@/assets/medcortex-hero-brain.png";

const fadeUp = {
  hidden: { opacity: 1, y: 0 },
  visible: (index: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: 0.08 + index * 0.1,
      duration: 0.72,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  }),
};

const stats = [
  { icon: TrendingDown, value: "98%", label: "Redução de no-show" },
  { icon: UsersRound, value: "3x", label: "Mais pacientes retornando" },
  { icon: Clock3, value: "40h", label: "Economizadas por mês" },
  { icon: BarChart3, value: "127", label: "Clínicas ativas este mês" },
];

const floatingCards = [
  {
    className: "hero-float-card hero-float-card--agenda",
    icon: CalendarCheck2,
    title: "Agenda Inteligente",
    description: "Otimize horários e reduza cancelamentos",
  },
  {
    className: "hero-float-card hero-float-card--ai",
    icon: TrendingUp,
    title: "IA Ativa",
    description: "Prevê no-shows e sugere ações",
  },
  {
    className: "hero-float-card hero-float-card--noshow",
    icon: TrendingDown,
    title: "No-shows -72%",
    description: "Mais eficiência operacional",
  },
];

export default function HeroSection() {
  const scrollToDemo = () =>
    document.querySelector("#demo")?.scrollIntoView({ behavior: "smooth" });

  const scrollToCta = () =>
    document.querySelector("#cta")?.scrollIntoView({ behavior: "smooth" });

  return (
    <section className="hero-premium relative min-h-[880px] overflow-hidden pt-24 lg:min-h-[860px]">
      <div className="hero-ambient" aria-hidden="true">
        <span className="hero-orbit hero-orbit--one" />
        <span className="hero-orbit hero-orbit--two" />
        <span className="hero-light-trail hero-light-trail--one" />
        <span className="hero-light-trail hero-light-trail--two" />
        {Array.from({ length: 10 }).map((_, index) => (
          <span key={index} className={`hero-particle hero-particle--${index + 1}`} />
        ))}
      </div>

      <div className="mc-site-container relative z-10 flex flex-col pb-12 pt-14 lg:pb-10 lg:pt-16">
        <div className="grid items-center gap-8 lg:grid-cols-[0.88fr_1.12fr] lg:gap-2">
          <div className="hero-copy relative z-20 max-w-[610px] py-6 lg:py-10">
            <motion.div
              custom={0}
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              className="hero-eyebrow mb-5 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em]"
            >
              <span className="grid h-4 w-4 place-items-center rounded-full bg-white/70">
                <Sparkles className="h-2.5 w-2.5" />
              </span>
              Sistema operacional para clínicas
            </motion.div>

            <motion.h1
              custom={1}
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              className="hero-title mb-6 text-[44px] font-bold leading-[0.98] tracking-[-0.055em] text-[#103429] sm:text-[58px] lg:text-[66px] xl:text-[72px]"
            >
              <span className="block">O cérebro</span>
              <span className="block text-[#008d67]">operacional</span>
              <span className="block">
                e <span className="text-[#00a878]">inteligente</span>
              </span>
              <span className="block">da sua clínica</span>
            </motion.h1>

            <motion.p
              custom={2}
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              className="mb-8 max-w-[555px] text-[15px] font-medium leading-[1.65] text-[#60746c] sm:text-[16px]"
            >
              Automação, inteligência e controle total da sua clínica em uma única
              plataforma. CRM médico, agenda inteligente, analytics avançado e
              gestão operacional integrados.
            </motion.p>

            <motion.div
              custom={3}
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              className="flex flex-col gap-3 sm:flex-row"
            >
              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={scrollToCta}
                className="hero-primary-cta group flex min-h-12 items-center justify-center gap-2 rounded-2xl px-7 text-sm font-extrabold text-white"
              >
                Começar agora
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={scrollToDemo}
                className="hero-secondary-cta flex min-h-12 items-center justify-center gap-3 rounded-2xl px-6 text-sm font-extrabold text-[#17493a]"
              >
                <span className="grid h-7 w-7 place-items-center rounded-full bg-[#d9f8eb] text-[#008d67]">
                  <Play className="ml-0.5 h-3 w-3 fill-current" />
                </span>
                Ver demonstração
              </motion.button>
            </motion.div>

            <motion.div
              custom={4}
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              className="hero-stats mt-9 grid grid-cols-2 gap-3 sm:grid-cols-4"
            >
              {stats.map(({ icon: Icon, value, label }) => (
                <div key={value} className="hero-stat-card">
                  <div className="hero-stat-topline">
                    <Icon className="h-3.5 w-3.5 text-[#00a878]" strokeWidth={2.2} />
                    <span className="text-lg font-extrabold tracking-[-0.03em] text-[#173d32]">
                      {value}
                    </span>
                  </div>
                  <span className="mt-1.5 block text-[9px] font-semibold leading-[1.35] text-[#667b73]">
                    {label}
                  </span>
                </div>
              ))}
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 1, scale: 1, y: 0 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 1, ease: [0.22, 1, 0.36, 1] }}
            className="hero-visual relative mx-auto min-h-[530px] w-full max-w-[720px] sm:min-h-[650px] lg:-ml-8 lg:min-h-[690px] lg:max-w-[760px]"
          >
            <div className="hero-visual-halo" />
            <div className="hero-image-wrap">
              <img
                src={heroBrain}
                alt="Duas mãos humanas segurando um cérebro anatômico"
                className="hero-brain-image"
                loading="eager"
              />
            </div>
            <div className="hero-base-ring hero-base-ring--back" />
            <div className="hero-base-ring hero-base-ring--front" />

            {floatingCards.map(({ className, icon: Icon, title, description }, index) => (
              <motion.div
                key={title}
                initial={{ opacity: 1, y: 0 }}
                animate={{ opacity: 1, y: [0, index % 2 === 0 ? -7 : 7, 0] }}
                transition={{
                  opacity: { delay: 0.65 + index * 0.12, duration: 0.5 },
                  y: {
                    delay: 0.9 + index * 0.2,
                    duration: 4.8 + index * 0.55,
                    repeat: Infinity,
                    ease: "easeInOut",
                  },
                }}
                className={className}
              >
                <div className="hero-float-icon">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={2.1} />
                </div>
                <div>
                  <p className="text-[11px] font-extrabold leading-tight text-[#183c31]">
                    {title}
                  </p>
                  <p className="mt-1 max-w-[132px] text-[9px] font-medium leading-[1.35] text-[#61766e]">
                    {description}
                  </p>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
