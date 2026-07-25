
# Exploração histórica de MVP

> **Status em 2026-07-25:** documento histórico, superseded pelo
> [`PRD-medcortex-v1.md`](./PRD-medcortex-v1.md). O texto abaixo preserva a
> tese inicial de produto, mas não define módulos, ordem de implementação,
> Google Calendar, segurança ou go-live da versão 1.0.

Para o **ClinicCortex**, o MVP não precisa começar como SaaS. Ele pode começar como:

> **Agente operacional de IA para agendamento clínico, com RAG contextual e integração inicial com Google Calendar.**

Esse é um bom caminho porque ele tem **nexo causal direto**:

> Se o agente entende o contexto da clínica + conversa com o paciente + consulta a agenda + executa/remete o agendamento, então ele reduz carga operacional e melhora conversão de marcações.

Esse nexo é muito mais forte do que “dashboard com IA” ou “plataforma de gestão inteligente” sem uma ação concreta.

## Os fatores determinísticos desse caminho

Eu dividiria em 10 fatores. Eles determinam se esse caminho vira produto real ou vira apenas uma automação interessante.

---

## 1. Dor operacional repetitiva e cara

O agendamento precisa ser uma dor frequente, não ocasional.

O MVP faz sentido se a clínica sofre com coisas como:

* demora para responder pacientes;
* perda de leads por falta de atendimento rápido;
* recepcionista sobrecarregada;
* erros de horário;
* remarcações manuais;
* faltas;
* pacientes que perguntam preço, disponibilidade, convênio e preparo;
* dificuldade para encaixar novos pacientes.

O fator determinístico aqui é:

> **O agendamento precisa ser um gargalo de receita ou eficiência, não apenas uma tarefa chata.**

Se ele impacta dinheiro, o ticket pode crescer. Se só “economiza uns minutinhos”, vira ferramenta barata.

---

## 2. Unidade de valor clara

O agente precisa entregar uma unidade de valor mensurável.

Exemplos ruins:

> “Automatizamos o atendimento da clínica.”

Muito genérico.

Exemplos bons:

> “Agendamos pacientes automaticamente a partir de WhatsApp/site, respeitando regras da clínica e disponibilidade da agenda.”

Ou:

> “Reduzimos o tempo entre primeiro contato e consulta marcada.”

Ou:

> “Recuperamos pacientes que demonstraram interesse, mas não concluíram o agendamento.”

O fator determinístico:

> **O produto precisa ser medido por agendamentos concluídos, tempo economizado ou receita recuperada.**

Sem métrica de valor, fica difícil vender ticket maior.

---

## 3. Escopo inicial extremamente controlado

O maior risco de um agente de IA é tentar fazer tudo.

No começo, ele não deveria “gerenciar a clínica”. Ele deveria fazer uma função bem definida:

> **Triagem administrativa + agendamento + remarcação + confirmação.**

Não diagnóstico.
Não orientação médica complexa.
Não decisão clínica.
Não substituição de profissional de saúde.

Isso também reduz risco regulatório e aumenta confiança.

A LGPD trata dados pessoais em meios digitais e protege direitos de privacidade e liberdade; no contexto de saúde, isso exige cuidado especial com finalidade, necessidade, segurança e base legal para tratamento dos dados. ([Planalto][1])

O fator determinístico:

> **O agente deve começar como operador administrativo, não como agente médico.**

---

## 4. Base de conhecimento realmente útil

O RAG só faz sentido se ele consultar informações que mudam a resposta operacional.

Para uma clínica, a base inicial poderia conter:

* especialidades atendidas;
* profissionais;
* horários de cada profissional;
* duração de consulta por tipo;
* regras de encaixe;
* convênios aceitos;
* formas de pagamento;
* endereço;
* preparo para exames/procedimentos;
* política de cancelamento;
* regras de retorno;
* tom de voz da clínica;
* perguntas frequentes;
* restrições do que o agente não pode responder.

O fator determinístico:

> **A base de conhecimento precisa transformar contexto em decisão operacional.**

Se o RAG só busca “informações institucionais”, ele é fraco. Se ele decide corretamente **qual agenda olhar, qual slot sugerir, quando pedir confirmação e quando escalar para humano**, ele vira produto.

---

## 5. Capacidade de execução, não só conversa

Esse é o ponto mais importante.

Um chatbot comum responde.
Um agente operacional executa.

Para o ClinicCortex, o fluxo mínimo deveria ser:

1. entender intenção do paciente;
2. coletar dados necessários;
3. consultar contexto da clínica;
4. checar horários disponíveis;
5. sugerir opções;
6. confirmar escolha;
7. criar evento no Google Calendar;
8. enviar confirmação;
9. registrar histórico;
10. escalar para humano quando necessário.

O fator determinístico:

> **O agente precisa fechar o ciclo operacional.**

Se ele só conversa e manda “aguarde nossa equipe”, ele não substitui processo. Se ele agenda, remarca ou confirma, ele cria valor real.

---

## 6. Human-in-the-loop no começo

No MVP, eu não deixaria o agente 100% autônomo em tudo.

Eu faria por níveis:

**Nível 1:** agente responde e sugere, humano aprova.
**Nível 2:** agente agenda casos simples sozinho.
**Nível 3:** agente agenda, remarca e confirma automaticamente.
**Nível 4:** agente otimiza agenda com regras de negócio.

O fator determinístico:

> **A autonomia deve crescer conforme a previsibilidade do processo aumenta.**

Isso evita erro operacional, quebra de confiança e problemas com dados sensíveis.

---

## 7. Integração simples, mas com caminho para profundidade

Google Calendar é uma boa porta de entrada porque reduz complexidade.

Mas o SaaS maior provavelmente vai exigir integrações futuras com:

* WhatsApp Business;
* site/formulário;
* CRM;
* prontuário ou sistema de gestão clínica;
* pagamentos;
* lembretes;
* ferramentas de BI;
* agenda multi-profissional;
* regras de convênio;
* histórico de pacientes.

O fator determinístico:

> **O Google Calendar valida o fluxo, mas não pode ser a arquitetura final do valor.**

Ele serve para provar a tese: “consigo transformar conversa em agenda”. Depois, o valor sobe quando o ClinicCortex começa a operar dados mais ricos da clínica.

---

## 8. Confiança e auditabilidade

Em clínica, não basta funcionar. Precisa ser rastreável.

Você precisa saber:

* o que o paciente pediu;
* o que o agente entendeu;
* qual informação ele consultou;
* por que sugeriu determinado horário;
* quando escalou para humano;
* o que foi registrado;
* quem alterou o agendamento;
* qual mensagem foi enviada.

O fator determinístico:

> **Todo ato do agente precisa deixar rastro.**

Isso vira diferencial competitivo. Clínicas não querem “uma IA mágica”; elas querem uma operação confiável.

---

## 9. Segurança, privacidade e delimitação de responsabilidade

Como o produto toca dados de saúde, isso é central desde o começo.

A LGPD define regras para tratamento de dados pessoais e inclui dados ligados à saúde como categoria sensível; portanto, o ClinicCortex precisa nascer com minimização de dados, controle de acesso, logs, finalidade clara, consentimento/base legal adequada e contratos bem definidos com as clínicas. ([Planalto][1])

Além disso, se houver comunicação pública, captação de pacientes ou conteúdo promocional, a publicidade médica no Brasil é regulada pela Resolução CFM nº 2.336/2023, que entrou em vigor em 11 de março de 2024. ([CFM Sistemas][2])

O fator determinístico:

> **O produto precisa ser juridicamente e operacionalmente confiável antes de ser “inteligente”.**

Para o MVP, isso significa limitar o agente a tarefas administrativas e usar linguagem segura, por exemplo:

> “Posso ajudar com horários, informações da clínica e agendamento. Para orientações médicas, vou encaminhar sua mensagem à equipe.”

---

## 10. Caminho claro de expansão para SaaS

O MVP precisa ser pequeno, mas não pode ser um beco sem saída.

A expansão natural do ClinicCortex poderia ser:

### Fase 1 — Agente de agendamento

Resolve atendimento inicial, disponibilidade, marcação, remarcação e confirmação.

### Fase 2 — Agente de recepção

Passa a lidar com dúvidas frequentes, pré-cadastro, lembretes, preparo, retornos e no-show.

### Fase 3 — Camada operacional

Começa a gerar métricas:

* taxa de conversão de contatos em consultas;
* tempo médio de resposta;
* horários mais procurados;
* motivos de perda;
* faltas;
* taxa de remarcação;
* produtividade por profissional;
* ociosidade da agenda.

### Fase 4 — SaaS de gestão inteligente

A clínica acessa painel, configura regras, acompanha operação, cria automações e gerencia múltiplos fluxos.

### Fase 5 — Sistema operacional da clínica

O ClinicCortex deixa de ser “agente de agenda” e vira uma camada de inteligência operacional:

> atendimento, agenda, receita, pacientes, equipe, produtividade, retenção e previsibilidade.

O fator determinístico:

> **O MVP precisa capturar dados que serão a fundação do SaaS.**

Agendamento é uma ótima entrada porque gera dados sobre demanda, conversão, capacidade e operação.

---

# A tese central

Eu formularia assim:

> O ClinicCortex não deve começar como um SaaS completo de gestão clínica. Ele deve começar como um agente operacional de IA focado em agendamento, porque o agendamento é uma tarefa repetitiva, mensurável, conectada à receita e rica em dados operacionais. A partir desse fluxo, o produto aprende o contexto da clínica, captura padrões e evolui para uma plataforma SaaS de inteligência operacional.

Essa é uma boa tese.

## O que precisa ser verdade para dar certo

Os determinantes reais são estes:

| Fator      | Pergunta crítica                                             |
| ---------- | ------------------------------------------------------------ |
| Dor        | Clínicas perdem dinheiro ou tempo relevante com agendamento? |
| Urgência   | O problema é forte o suficiente para pagar agora?            |
| Repetição  | O fluxo é parecido entre várias clínicas?                    |
| Dados      | A clínica consegue fornecer contexto suficiente?             |
| Execução   | O agente consegue concluir tarefas, não só conversar?        |
| Confiança  | A clínica aceita delegar parte da recepção para IA?          |
| Segurança  | O sistema trata dados com cuidado e rastreabilidade?         |
| Integração | O Google Calendar é suficiente para o primeiro caso de uso?  |
| Métrica    | O valor pode ser provado com números?                        |
| Expansão   | O fluxo inicial gera base para um SaaS maior?                |

## Minha leitura estratégica

O caminho é bom se você resistir à tentação de vender “IA para clínicas”.

O melhor posicionamento inicial seria algo mais direto:

> **ClinicCortex agenda pacientes automaticamente, respeitando as regras da sua clínica.**

Depois você expande:

> **Da primeira mensagem ao paciente atendido, o ClinicCortex automatiza a operação da clínica com IA.**

A primeira frase vende o MVP.
A segunda frase vende a visão de SaaS.

[1]: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm?utm_source=chatgpt.com "L13709 - Planalto"
[2]: https://sistemas.cfm.org.br/normas/arquivos/resolucoes/BR/2023/2336_2023.pdf?utm_source=chatgpt.com "RESOLUÇÃO CFM Nº 2.336/2023"
