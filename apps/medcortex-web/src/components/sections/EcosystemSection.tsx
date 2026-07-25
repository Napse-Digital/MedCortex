import { motion, useInView } from "framer-motion";
import {
  Bot,
  CalendarDays,
  CreditCard,
  MessageCircle,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { useRef } from "react";

const integrations = [
  { name: "WhatsApp com IA", icon: MessageCircle },
  { name: "Google Calendar", icon: CalendarDays },
  { name: "CRM Médico", icon: Stethoscope },
  { name: "Inteligência Artificial", icon: Bot },
  { name: "LGPD Compliance", icon: ShieldCheck },
  { name: "Stripe Payments", icon: CreditCard },
];

export default function EcosystemSection() {
  const titleRef = useRef(null);
  const titleInView = useInView(titleRef, { once: true, margin: "-100px" });

  return (
    <section id="ecosystem" className="ecosystem-premium relative overflow-hidden py-24 lg:py-32">
      <div className="mc-site-container relative z-10">
        <div ref={titleRef} className="mb-12 text-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={titleInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6 }}
            className="mb-4 inline-flex"
          >
            <span className="cc-home-chip rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider">
              Ecossistema
            </span>
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 18 }}
            animate={titleInView ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: 0.1, duration: 0.6 }}
            className="mb-4 text-3xl font-extrabold tracking-tight text-[var(--cc-text-primary)] sm:text-4xl lg:text-5xl"
          >
            Um ecossistema{" "}
            <span className="cc-gradient-text">completo e integrado</span>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={titleInView ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="mx-auto max-w-2xl text-base leading-relaxed text-[var(--cc-text-muted)] sm:text-lg"
          >
            Todos os módulos se comunicam para criar uma operação mais fluida,
            segura e inteligente.
          </motion.p>
        </div>

        <div className="ecosystem-map relative">
          <div className="ecosystem-pills">
            {integrations.map(({ name, icon: Icon }, index) => (
              <motion.div
                key={name}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ delay: index * 0.07, duration: 0.5 }}
                className="ecosystem-pill"
              >
                <span>
                  <Icon className="h-4 w-4" strokeWidth={2} />
                </span>
                {name}
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
