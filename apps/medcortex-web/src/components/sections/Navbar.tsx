import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { navigateToAppPath } from "@/lib/appOrigin";
import medcortexLogo from "@/assets/medcortex-logo-v2.png";

const navLinks = [
  { label: "Para quem é", href: "#audience" },
  { label: "Funcionalidades", href: "#features" },
  { label: "Demonstração", href: "#demo" },
  { label: "Ecossistema", href: "#ecosystem" },
  { label: "Planos", href: "#pricing" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navigateTo = (href: string) => {
    setMobileOpen(false);
    document.querySelector(href)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <motion.nav
      initial={{ opacity: 0, y: -24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-x-0 top-3 z-50 sm:top-4"
      aria-label="Navegação principal"
    >
      <div
        className={`cc-premium-nav mc-site-container transition-all duration-500 ${
          scrolled ? "cc-premium-nav--scrolled" : ""
        }`}
      >
        <div className="flex h-[62px] items-center justify-between px-3.5 sm:px-5 lg:px-6">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="flex shrink-0 items-center"
            aria-label="Voltar ao início"
          >
            <img
              src={medcortexLogo}
              alt="MedCortex"
              className="h-[38px] w-auto object-contain sm:h-[42px]"
            />
          </button>

          <div className="hidden items-center gap-0.5 lg:flex">
            {navLinks.map((link) => (
              <button
                key={link.href}
                type="button"
                onClick={() => navigateTo(link.href)}
                className="cc-nav-link rounded-full px-4 py-2 text-[13px] font-semibold"
              >
                {link.label}
              </button>
            ))}
          </div>

          <div className="hidden items-center gap-2.5 lg:flex">
            <button
              type="button"
              onClick={() => navigateToAppPath("/login")}
              className="rounded-full px-4 py-2 text-[13px] font-semibold text-[#24483c] transition-colors hover:text-[#006b4f]"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => navigateToAppPath("/signup")}
              className="cc-nav-cta group flex items-center gap-2 rounded-xl px-5 py-3 text-[13px] font-bold text-white"
            >
              Começar agora
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            className="cc-mobile-menu grid h-10 w-10 place-items-center rounded-xl lg:hidden"
            aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden border-t border-[#dcebe5]"
            >
              <div className="flex flex-col gap-1 px-4 py-4">
                {navLinks.map((link) => (
                  <button
                    key={link.href}
                    type="button"
                    onClick={() => navigateTo(link.href)}
                    className="rounded-xl px-3 py-3 text-left text-sm font-semibold text-[#24483c] hover:bg-[#edf8f3]"
                  >
                    {link.label}
                  </button>
                ))}
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => navigateToAppPath("/login")}
                    className="rounded-xl border border-[#d7e8e1] px-4 py-3 text-sm font-bold text-[#006b4f]"
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToAppPath("/signup")}
                    className="cc-nav-cta rounded-xl px-4 py-3 text-sm font-bold text-white"
                  >
                    Começar agora
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.nav>
  );
}
