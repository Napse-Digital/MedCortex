import { motion, useInView } from "framer-motion";
import { Quote } from "lucide-react";
import { useRef } from "react";

const testimonials = [
  {
    name: "Dr. André Souza",
    role: "Cardiologista",
    clinic: "Instituto Cardio Saúde",
    text: "O MedCortex reduziu nossos no-shows em 68% e aumentou nossa receita em 42% em apenas três meses. Transformou completamente nossa operação.",
    avatar: "AS",
  },
  {
    name: "Dra. Patrícia Alves",
    role: "Dermatologista",
    clinic: "Clínica Alves Saúde da Mulher",
    text: "A agenda inteligente e os lembretes automáticos nos deram mais controle e previsibilidade. Hoje atendemos 30% mais pacientes.",
    avatar: "PA",
  },
  {
    name: "Dr. Felipe Torres",
    role: "Ortopedista",
    clinic: "Clínica Torres Ortopedia",
    text: "Finalmente temos dados reais para tomar decisões estratégicas. O dashboard é incrível e muito intuitivo para toda a equipe.",
    avatar: "FT",
  },
];

export default function TestimonialsSection() {
  const titleRef = useRef(null);
  const titleInView = useInView(titleRef, { once: true, margin: "-100px" });

  return (
    <section id="testimonials" className="relative overflow-hidden py-24 lg:py-32">
      <div className="mc-site-container relative z-10">
        <div ref={titleRef} className="mb-12 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={titleInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6 }}
            className="mb-4 inline-flex items-center"
          >
            <span className="cc-home-chip rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider">
              Depoimentos
            </span>
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={titleInView ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: 0.1, duration: 0.6 }}
            className="mb-4 text-3xl font-extrabold tracking-tight text-[var(--cc-text-primary)] sm:text-4xl lg:text-5xl"
          >
            Clínicas que já transformaram{" "}
            <span className="cc-gradient-text">sua operação</span>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={titleInView ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="mx-auto max-w-xl text-base text-[var(--cc-text-muted)] sm:text-lg"
          >
            Resultados reais de profissionais que escolheram uma gestão mais inteligente.
          </motion.p>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {testimonials.map((testimonial, index) => (
            <motion.article
              key={testimonial.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ delay: index * 0.1, duration: 0.6 }}
              className="testimonial-premium-card"
            >
              <div className="flex items-start justify-between">
                <Quote className="h-7 w-7 text-[#00a878]/25" strokeWidth={1.5} />
                <div className="flex gap-0.5 text-[13px] text-[#00a878]" aria-label="5 estrelas">
                  {Array.from({ length: 5 }).map((_, star) => (
                    <span key={star}>★</span>
                  ))}
                </div>
              </div>
              <p className="my-5 flex-1 text-sm font-medium leading-[1.7] text-[#526961]">
                “{testimonial.text}”
              </p>
              <div className="flex items-center gap-3 border-t border-[#dfece7] pt-4">
                <div className="testimonial-avatar">{testimonial.avatar}</div>
                <div>
                  <h3 className="text-sm font-extrabold text-[#173b30]">
                    {testimonial.name}
                  </h3>
                  <p className="mt-0.5 text-[11px] font-medium text-[#71837c]">
                    {testimonial.role} · {testimonial.clinic}
                  </p>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
