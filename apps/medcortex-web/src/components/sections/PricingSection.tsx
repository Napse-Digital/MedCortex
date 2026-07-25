import { motion, useInView } from "framer-motion";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { useRef } from "react";

const plans = [
  {
    name: "Essencial",
    badge: "Ideal para começar",
    price: "397",
    description: "Para médicos autônomos e consultórios com 1 profissional.",
    features: [
      "WhatsApp com IA",
      "Agenda inteligente",
      "CRM médico (até 500 pacientes)",
      "Dashboard e relatórios",
      "Ideal para profissionais solo",
    ],
    cta: "Começar com Essencial",
    highlighted: false,
  },
  {
    name: "Profissional",
    badge: "Mais popular",
    price: "697",
    description: "Para clínicas em crescimento e equipes consolidadas.",
    features: [
      "Tudo do Essencial",
      "CRM médico avançado",
      "IA preditiva e automações",
      "Multiusuários e permissões",
      "Múltiplas unidades",
    ],
    cta: "Começar com Profissional",
    highlighted: true,
  },
];

function GrowthBars() {
  return (
    <div className="pricing-growth" aria-label="Gráfico de crescimento">
      {[28, 46, 68, 94].map((height, index) => (
        <motion.span
          key={height}
          initial={{ height: 0, opacity: 0 }}
          whileInView={{ height: `${height}%`, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 + index * 0.1, duration: 0.7 }}
        />
      ))}
    </div>
  );
}

export default function PricingSection() {
  const titleRef = useRef(null);
  const titleInView = useInView(titleRef, { once: true, margin: "-100px" });

  return (
    <section id="pricing" className="relative overflow-hidden py-24 lg:py-32">
      <div className="mc-site-container relative z-10">
        <div ref={titleRef} className="mb-12 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={titleInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6 }}
            className="mb-4 inline-flex"
          >
            <span className="cc-home-chip rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider">
              Planos
            </span>
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={titleInView ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: 0.1, duration: 0.6 }}
            className="mb-3 text-3xl font-extrabold tracking-tight text-[var(--cc-text-primary)] sm:text-4xl lg:text-5xl"
          >
            Escolha o plano{" "}
            <span className="cc-gradient-text">ideal para sua clínica</span>
          </motion.h2>
          <p className="text-sm font-medium text-[#667a72]">
            Comece grátis por 14 dias, sem taxas ocultas. Cancele quando quiser.
          </p>
        </div>

        <div className="grid items-stretch gap-5 md:grid-cols-2">
          {plans.map((plan, index) => (
            <motion.article
              key={plan.name}
              initial={{ opacity: 0, y: 36 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ delay: index * 0.12, duration: 0.65 }}
              className={`pricing-premium-card ${
                plan.highlighted ? "pricing-premium-card--highlighted" : ""
              }`}
            >
              <div className="relative z-10 flex h-full flex-col">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="pricing-badge">
                      {plan.highlighted && <Sparkles className="h-3 w-3" />}
                      {plan.badge}
                    </span>
                    <h3 className="mt-4 text-lg font-extrabold">{plan.name}</h3>
                  </div>
                  {plan.highlighted && <GrowthBars />}
                </div>

                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-lg font-extrabold">R$</span>
                  <span className="text-[44px] font-extrabold leading-none tracking-[-0.05em]">
                    {plan.price}
                  </span>
                  <span className="text-xs font-semibold opacity-65">/mês</span>
                </div>
                <p className="mt-3 text-[12px] font-medium leading-relaxed opacity-75">
                  {plan.description}
                </p>

                <ul className="my-6 grid gap-2.5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2.5 text-[12px] font-semibold">
                      <span className="pricing-check">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                      {feature}
                    </li>
                  ))}
                </ul>

                <button type="button" className="pricing-cta group mt-auto">
                  {plan.cta}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
