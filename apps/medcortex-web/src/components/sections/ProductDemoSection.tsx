import { motion, useInView } from "framer-motion";
import {
  Activity,
  BarChart3,
  BrainCircuit,
  CalendarDays,
  CircleDollarSign,
  Clock3,
  Eye,
  FileText,
  Gauge,
  LayoutDashboard,
  MousePointer2,
  Settings,
  Sparkles,
  TrendingDown,
  Users,
  UserPlus,
} from "lucide-react";
import { useRef } from "react";
import medcortexLogo from "@/assets/medcortex-logo-v2.png";

const metrics = [
  {
    icon: CircleDollarSign,
    label: "Receita do mês",
    value: "R$ 124.780",
    change: "+18,2%",
  },
  {
    icon: CalendarDays,
    label: "Consultas realizadas",
    value: "342",
    change: "+12,4%",
  },
  {
    icon: TrendingDown,
    label: "Taxa de no-show",
    value: "5,2%",
    change: "-72%",
  },
  {
    icon: UserPlus,
    label: "Novos pacientes",
    value: "87",
    change: "+24,1%",
  },
];

const sidebarItems = [
  { icon: LayoutDashboard, label: "Dashboard", active: true },
  { icon: CalendarDays, label: "Agenda" },
  { icon: Users, label: "Pacientes" },
  { icon: CircleDollarSign, label: "Financeiro" },
  { icon: BarChart3, label: "Analytics" },
  { icon: Sparkles, label: "Automações" },
  { icon: FileText, label: "Relatórios" },
  { icon: Settings, label: "Configurações" },
];

const patients = [
  { initials: "AM", name: "Ana Martins", time: "09:30", type: "Consulta", status: "Confirmado" },
  { initials: "RC", name: "Rafael Costa", time: "10:15", type: "Retorno", status: "Confirmado" },
  { initials: "LS", name: "Laura Souza", time: "11:00", type: "Avaliação", status: "Pendente" },
];

const highlights = [
  {
    icon: Gauge,
    title: "Métricas em tempo real",
    description: "Acompanhe a performance 24/7 com dados atualizados.",
  },
  {
    icon: Eye,
    title: "Visão 360° completa",
    description: "Tenha uma visão unificada de toda a sua operação.",
  },
  {
    icon: BrainCircuit,
    title: "Decisões inteligentes",
    description: "Dados que se transformam em vantagem competitiva.",
  },
  {
    icon: MousePointer2,
    title: "Interface intuitiva",
    description: "Design pensado para facilitar o dia a dia.",
  },
];

function EvolutionChart() {
  return (
    <div className="dashboard-chart">
      <div className="dashboard-chart-grid" />
      <svg
        viewBox="0 0 520 170"
        role="img"
        aria-label="Evolução de consultas nos últimos seis meses"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="consultasArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00a878" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#00a878" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 132 C35 126 48 104 78 112 C110 120 126 66 160 76 C194 86 205 114 238 97 C270 81 284 46 316 57 C350 69 360 103 393 82 C426 62 444 26 478 41 C497 49 509 43 520 35 L520 170 L0 170 Z"
          fill="url(#consultasArea)"
        />
        <path
          d="M0 132 C35 126 48 104 78 112 C110 120 126 66 160 76 C194 86 205 114 238 97 C270 81 284 46 316 57 C350 69 360 103 393 82 C426 62 444 26 478 41 C497 49 509 43 520 35"
          fill="none"
          stroke="#009b70"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {[78, 160, 238, 316, 393, 478].map((cx, index) => {
          const cy = [112, 76, 97, 57, 82, 41][index];
          return <circle key={cx} cx={cx} cy={cy} r="4" fill="#ffffff" stroke="#009b70" strokeWidth="2" />;
        })}
      </svg>
      <div className="dashboard-chart-labels">
        {["Jan", "Fev", "Mar", "Abr", "Mai", "Jun"].map((month) => (
          <span key={month}>{month}</span>
        ))}
      </div>
    </div>
  );
}

function DistributionDonut() {
  return (
    <div className="dashboard-distribution">
      <div className="dashboard-donut">
        <div>
          <strong>342</strong>
          <span>Total</span>
        </div>
      </div>
      <div className="dashboard-legend">
        <span><i className="bg-[#009b70]" />Consultas <strong>72%</strong></span>
        <span><i className="bg-[#70d9b5]" />Retornos <strong>18%</strong></span>
        <span><i className="bg-[#c5eee0]" />Procedimentos <strong>10%</strong></span>
      </div>
    </div>
  );
}

export default function ProductDemoSection() {
  const titleRef = useRef(null);
  const titleInView = useInView(titleRef, { once: true, margin: "-100px" });

  return (
    <section id="demo" className="demo-premium-section relative overflow-hidden py-24 lg:py-32">
      <div className="mc-site-container relative z-10">
        <div ref={titleRef} className="mb-12 text-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={titleInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.5 }}
            className="mb-4 inline-flex"
          >
            <span className="cc-home-chip rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider">
              Demonstração
            </span>
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 16 }}
            animate={titleInView ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: 0.08, duration: 0.55 }}
            className="mb-3 text-3xl font-extrabold tracking-tight text-[var(--cc-text-primary)] sm:text-4xl lg:text-5xl"
          >
            Veja o MedCortex <span className="cc-gradient-text">em ação</span>
          </motion.h2>
          <p className="text-sm font-medium text-[var(--cc-text-muted)]">
            Dashboard operacional completo com inteligência integrada.
          </p>
        </div>

        <div className="demo-showcase-grid">
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.65 }}
            className="dashboard-window"
          >
            <aside className="dashboard-sidebar">
              <div className="dashboard-brand">
                <img src={medcortexLogo} alt="MedCortex" />
              </div>
              <nav aria-label="Menu do dashboard">
                {sidebarItems.map(({ icon: Icon, label, active }) => (
                  <div key={label} className={active ? "active" : ""}>
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
                    <span>{label}</span>
                  </div>
                ))}
              </nav>
              <div className="dashboard-user">
                <span>MC</span>
                <div>
                  <strong>Marina Costa</strong>
                  <small>Administradora</small>
                </div>
              </div>
            </aside>

            <main className="dashboard-main">
              <header className="dashboard-main-header">
                <div>
                  <span>Visão geral</span>
                  <h3>Performance da clínica</h3>
                </div>
                <div className="dashboard-period">
                  <Activity className="h-3.5 w-3.5" />
                  Atualizado agora
                </div>
              </header>

              <div className="dashboard-metrics">
                {metrics.map(({ icon: Icon, label, value, change }) => (
                  <article key={label}>
                    <div>
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
                      <span>{change}</span>
                    </div>
                    <strong>{value}</strong>
                    <p>{label}</p>
                  </article>
                ))}
              </div>

              <div className="dashboard-analytics-grid">
                <article className="dashboard-panel dashboard-panel--chart">
                  <div className="dashboard-panel-title">
                    <div>
                      <h4>Evolução de Consultas</h4>
                      <p>Últimos 6 meses</p>
                    </div>
                    <span><i />Consultas</span>
                  </div>
                  <EvolutionChart />
                </article>

                <article className="dashboard-panel">
                  <div className="dashboard-panel-title">
                    <div>
                      <h4>Distribuição de Consultas</h4>
                      <p>Por tipo de atendimento</p>
                    </div>
                  </div>
                  <DistributionDonut />
                </article>
              </div>

              <article className="dashboard-panel dashboard-appointments">
                <div className="dashboard-panel-title">
                  <div>
                    <h4>Próximos pacientes</h4>
                    <p>Agenda de hoje</p>
                  </div>
                  <button type="button">Ver agenda</button>
                </div>
                <div className="dashboard-patient-list">
                  {patients.map((patient) => (
                    <div key={patient.name}>
                      <span className="dashboard-patient-avatar">{patient.initials}</span>
                      <div>
                        <strong>{patient.name}</strong>
                        <small>{patient.type}</small>
                      </div>
                      <span className="dashboard-patient-time">
                        <Clock3 className="h-3 w-3" />
                        {patient.time}
                      </span>
                      <span className={`dashboard-status ${patient.status === "Pendente" ? "pending" : ""}`}>
                        {patient.status}
                      </span>
                    </div>
                  ))}
                </div>
              </article>
            </main>
          </motion.div>

          <aside className="dashboard-highlights" aria-label="Destaques do produto">
            {highlights.map(({ icon: Icon, title, description }, index) => (
              <motion.article
                key={title}
                initial={{ opacity: 0, x: 22 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ delay: index * 0.08, duration: 0.5 }}
              >
                <span>
                  <Icon className="h-5 w-5" strokeWidth={2} />
                </span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </motion.article>
            ))}
          </aside>
        </div>
      </div>
    </section>
  );
}
