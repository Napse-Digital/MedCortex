## 0. Repositório novo e baseline P0

- [x] 0.1 Inventariar arquivos, hashes, licenças, `.env*`, certificados, dumps e bundle existente; executar scan de segredos sem registrar valores.
- [x] 0.2 Inicializar um repositório Git privado novo, criar `main`, primeiro commit auditado e tag `baseline-v1-audit`.
- [x] 0.3 Criar remote privado, `homolog`, CODEOWNERS, template de PR e proteção de branches com CI obrigatório e force-push desabilitado.
  - Exceção aceita pelo owner em 2026-07-25: o remote privado permanece no plano gratuito da organização; as regras estão configuradas, mas o GitHub as marca como `Not enforced` até upgrade para Team/Enterprise. PRs e ausência de force-push serão disciplina operacional, não enforcement técnico.
- [x] 0.4 Documentar convenção `feature/<dominio>-<objetivo>` e criar worktree por módulo apenas depois do gate do baseline.
- [x] 0.5 Corrigir Dockerfiles/compose para copiar `pnpm-workspace.yaml`, `packages/*` e `apps/*` antes de instalar/buildar.
- [x] 0.6 Fixar Node/pnpm de modo reproduzível e restaurar execução normal de `pnpm install --frozen-lockfile`.
- [x] 0.7 Fazer CI executar typecheck web/API/contracts, testes API/contracts, migrations, seed, build web/API e build de imagens.

## 1. Segurança, dados e release

- [x] 1.1 Adicionar FKs compostas de clínica em agendamentos para paciente, serviço e profissional; normalizar dados antes de habilitar constraints.
  - Evidência: migration `0005_appointments_tenant_integrity.sql` normaliza referências cruzadas sem apagar agendamentos, aplica três FKs compostas validadas e preserva `clinic_id` em `ON DELETE SET NULL`; o teste PostgreSQL 16 `test:tenant-migration` cobre backfill, isolamento negativo e exclusão.
- [x] 1.2 Validar schemas de create/update de serviço, paciente, consulta e equipe; impedir status, intervalos, preços e áreas inválidos.
  - Evidência: schemas Zod compartilhados cobrem create/update, removem campos não confiáveis e rejeitam modos, durações, preços, contatos, datas, status, intervalos, áreas, especialidades duplicadas e combinações incompatíveis com o papel; 13 testes negativos/positivos foram adicionados.
- [x] 1.3 Adicionar rate limiting por conta/IP em login, recuperação, convite, bootstrap e endpoints de agente/provider, com trusted proxy explícito.
  - Evidência: buckets atômicos no PostgreSQL limitam conta/IP com identificadores protegidos por HMAC; login, recuperação, convite, bootstrap, agente e webhooks de provider aplicam políticas próprias, `Retry-After` e falha fechada. `TRUST_PROXY_HOPS` governa explicitamente o Express. Migrações `0001`–`0006`, seed e o teste transacional `test:rate-limit` passaram em PostgreSQL 16; a suíte API passou com 27 testes.
- [x] 1.4 Aplicar Helmet/CSP/HSTS/frame/referrer/permissions policies em API, Nginx e Vercel de homologação.
  - Evidência: Helmet 8.3.0 é registrado antes de CORS/rotas; API usa CSP `default-src 'none'` e HSTS somente fora de local. Nginx e Vercel separam CSP de API e web, preservam HSTS/frame/referrer/permissions/nosniff e o inicializador de tema deixou de exigir script inline. Typechecks, 29 testes API, builds, schema oficial da Vercel, `nginx -t` TLS e respostas Nginx reais `200`/`404`/`502` passaram.
- [x] 1.5 Redigir logs, esconder detalhes internos do health público e criar diagnóstico autenticado.
- [ ] 1.6 Criar audit log imutável para autenticação, equipe, integrações, agenda, agente e financeiro.
- [ ] 1.7 Remover da UI afirmações de 2FA, auto-logout, sync e conformidade que não tenham implementação/evidência.
- [ ] 1.8 Corrigir confiança SSH no CI/CD com host key fixada e promover artefato imutável; produção não deve ser buildada novamente.
- [ ] 1.9 Executar testes de isolamento multi-clínica, CSRF, sessão, reset, convites, webhooks e idempotência.
- [ ] 1.10 Executar backup/restore de PostgreSQL em homologação e registrar RPO/RTO e rollback.

## 2. Feature flags e shell de UI

- [ ] 2.1 Substituir `ATIVAR_MODULOS_CONGELADOS`/`VITE_ATIVAR_MODULOS_CONGELADOS` por capacidades independentes e server-authoritative.
- [ ] 2.2 Criar `AppContainer`, tokens de tipografia/espaçamento, estados padrão de botão/card e critérios responsivos.
- [ ] 2.3 Tornar sidebar recolhível, adicionar navegação móvel, usar a logo existente e remover “Clinical Precision Framework”.
- [ ] 2.4 Incluir Financeiro abaixo de Serviços e ocultar somente capacidades realmente indisponíveis.
- [ ] 2.5 Remover tema esmeralda e manter claro, escuro e verde floresta em storage, contexto, HTML e CSS.
- [ ] 2.6 Cobrir shell e temas com testes visuais/responsivos e acessibilidade por teclado.

## 3. Configurações e equipe

- [ ] 3.1 Reconstruir Configurações em fluxo vertical: nome, endereço e telefone da clínica; depois assinatura, integrações, equipe, aparência e segurança.
- [ ] 3.2 Corrigir “Gerenciar assinatura” com rota/capacidade real e separar billing SaaS do Financeiro.
- [ ] 3.3 Renderizar WhatsApp e Google a partir de status reais, com conectar, tentar novamente e desconectar.
- [ ] 3.4 Aplicar entitlements do plano ao convite/edição de equipe no backend e frontend.
- [ ] 3.5 Normalizar `area_id` legado e especialidades, criar enum/compatibilidade na API e corrigir o estado “Selecione primeiro”.
- [ ] 3.6 Remover texto de tela de exemplo e placeholders de segurança não funcionais.

## 4. Dashboard e Serviços

- [ ] 4.1 Remover Exportar do Dashboard.
- [ ] 4.2 Fazer “Nova consulta” abrir o mesmo formulário/caso de uso da Agenda e atualizar os dados após sucesso.
- [ ] 4.3 Substituir métricas simuladas por estados reais, loading, vazio e erro.
- [ ] 4.4 Verificar criar, editar e excluir Serviços com testes API/E2E, confirmação e tratamento de vínculo com consultas.
- [ ] 4.5 Padronizar os dois módulos com o shell e componentes compartilhados.

## 5. Onboarding e WhatsApp

- [ ] 5.1 Versionar a máquina de estados do onboarding e unificar os números/estados usados por API, schema e frontend.
- [ ] 5.2 Tornar transições idempotentes e atômicas; navegar apenas depois da confirmação persistida.
- [ ] 5.3 Adicionar timeout, abort, retry e tela de recuperação ao bootstrap “Retomando seu onboarding”.
- [ ] 5.4 Resetar corretamente locks/refs após falha e cobrir retomada após Serviços com E2E.
- [ ] 5.5 Reativar conexão WhatsApp como etapa independente, selecionando Evolution por QR na configuração inicial.
- [ ] 5.6 Manter Meta Cloud API em flag separada e testar assinatura HMAC/token de webhook por provider.
- [ ] 5.7 Corrigir o envio autenticado que hoje reutiliza indevidamente o drain token interno.

## 6. Agenda e ferramentas do agente

- [ ] 6.1 Tornar profissional obrigatório conforme regra do plano e persistir `professional_member_id`.
- [ ] 6.2 Validar disponibilidade, horário de operação, duração, sobreposição, status e timezone no backend.
- [ ] 6.3 Criar casos de uso idempotentes: consultar disponibilidade, agendar, confirmar, remarcar e cancelar.
- [ ] 6.4 Expor ferramentas estreitas do agente sobre os casos de uso, sem SQL/repository/provider direto.
- [ ] 6.5 Registrar ator, canal, intenção, argumentos, resultado e idempotency key no audit log.
- [ ] 6.6 Implementar confirmação/handoff e impedir diagnóstico ou orientação clínica.
- [ ] 6.7 Testar concorrência, retry de provider, replay e duplicidade ponta a ponta.

## 7. Chat

- [ ] 7.1 Criar o módulo Chat; não reutilizar a tela atual de configuração de prompt como chat.
- [ ] 7.2 Compartilhar o núcleo do agente e as mesmas ferramentas autorizadas do WhatsApp.
- [ ] 7.3 Permitir dúvidas operacionais e assistência ao usuário médico, com limites explícitos para conteúdo clínico.
- [ ] 7.4 Implementar histórico, estados de envio/erro, handoff, feedback e retenção.
- [ ] 7.5 Cobrir autorização, isolamento, redaction e ações de agenda originadas no Chat.

## 8. Financeiro

- [ ] 8.1 Definir schema de ledger operacional separado de `subscriptions`/`billing_invoices`.
- [ ] 8.2 Implementar receitas, despesas, categorias, competência, vencimento, pagamento e vínculo opcional com serviço/consulta.
- [ ] 8.3 Criar resumo, filtros e CRUD com autorização por função e plano.
- [ ] 8.4 Definir cancelamento/estorno e trilha de auditoria sem apagar lançamentos liquidados.
- [ ] 8.5 Cobrir precisão monetária, timezone, exportação futura e isolamento multi-clínica.

## 9. Google OAuth e Calendar futuro

- [ ] 9.1 Implementar Authorization Code com PKCE/state de uso único, redirect URI exata e escopos mínimos.
- [ ] 9.2 Criar armazenamento cifrado server-side para tokens, metadata, expiração, rotação e revogação.
- [ ] 9.3 Garantir que tokens Google nunca sejam enviados ao browser, JWT, `localStorage`, `sessionStorage` ou logs.
- [ ] 9.4 Implementar conectar/desconectar e status real em Configurações.
- [ ] 9.5 Manter `google_calendar_sync=false`; remover “Sincronizado” e não chamar os métodos `501`.
- [ ] 9.6 Especificar sincronização e resolução de conflitos em mudança posterior antes de habilitar eventos.

## 10. Landing, cookies e garantia de release

- [ ] 10.1 Criar banner/card de consentimento com categorias necessárias e opcionais, preferência persistida, reabertura e bloqueio pré-consentimento.
- [ ] 10.2 Revisar claims da landing e alinhar cada um a uma capacidade entregue/evidenciada.
- [ ] 10.3 Auto-hospedar fontes e reduzir bundle/hero; implementar code splitting com orçamento de performance.
- [ ] 10.4 Adicionar E2E dos fluxos críticos, acessibilidade, responsividade e teste visual.
- [ ] 10.5 Adicionar dependency/secret scanning, SBOM e pin de actions por SHA ao CI.
- [ ] 10.6 Manter Vercel apenas para homologação e documentar promoção imutável para produção.
- [ ] 10.7 Concluir revisão jurídica de termos, privacidade, cookies, Evolution API e tratamento de dados sensíveis.
- [ ] 10.8 Executar checklist final de go-live e rollback; nenhuma feature com estado falso pode ser promovida.
