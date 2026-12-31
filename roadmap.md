# Kuida branding
- [x] Add reusable exact nest logo and favicon, retaining app palette.
- [x] Replace product branding and metadata without changing pedagogical terminology or persistence.
- [x] Verify routes, desktop/mobile appearance, compilation signals and tests; report remaining old-name occurrences.

# Easier Kuida experience
- [x] Choose logo-derived pastel palette, welcoming typography and simpler layout.
- [x] Present three visual directions based on the selected preferences.
- [x] Implement selected direction, preserving data, permissions and confidentiality; verify central flows and mobile appearance.
# Role shortcuts and family form
- [x] Overview shortcuts per role (Direção, Coordenação, Professora, Psicóloga).
- [x] Ficha da família module: answers, template builder, family preview, student "Em casa", settings, confidentiality tests.
# Recurrence questions and audio round
- [x] Configurações → "Perguntas de recorrência" (cycle, per-student count, school questions, Kuida suggestions, validation, preview).
- [x] /rodada screen for the teacher's phone (pending list, recorder, text fallback, next student, done list, celebration).
- [x] Data layer, access log entries, restore demo data, rule tests.
# Family meetings
- [x] Data layer, seed with 3 meetings, rules and tests (consent, recording, copy, minutes, signature, visibility).
- [x] /reunioes list and scheduling dialog, /reunioes/$id step screen, /reunioes/$id/ata printable page, signature contract.
# Commute panel
- [x] Distance band on students, attendance marks seed, direction-only aggregate rules and tests.
- [x] /deslocamento screen with filters, band cards, weekday chart and attention points; menu item for Direção.
# Family testimonials
- [x] Data layer, 16 seeded testimonials, rules (visibility, masking, direction-only, concern alert, archive, marketing consent, Casa track, access log) and tests.
- [x] "Depoimentos da família" tab on the student page, in-person registration, overview shortcut for Coordenação and Direção.
# Daily note (Recado do dia)
- [x] Data layer, 16 seeded notes, rules (recipients, school-hours delivery, health highlight, Guardião routing, Ciente and reminder, validity, no auto-record, access log) and tests.
- [x] "Recados de hoje" card for Professora and Coordenação, envelope in Rodada and student list, "Recados da família" tab, "Ver como a família" preview.
# Child's family (Família da criança)
- [x] Data layer, 8 seeded families, rules (who fills, who sees, communications, no reports, court restriction, access log, no documents without family review) and tests.
- [x] "Família" section at the top of the student page, family preview, Direção editing, teacher correction suggestion, Turmas "Datas comemorativas".

# Inclusão e cuidados
- [x] Local types, migrated demo examples and pure rules for case study, versioned PEI/PAEE, supports, health and legal checklist.
- [x] Student tab, school panel, library, emergency cards, teacher record/round goals and released family PEI.
- [x] Rule tests (28 new), full suite (261 passing) and signed-in desktop/mobile central-flow verification.
- [x] Emergency cards on Rodada and the class student list; no dedicated Chamada screen exists in this prototype.
# Sidebar, settings submenus and permissions
- [x] Desktop sidebar: own scroll, collapse to icons with tooltips, remembered choice; phone unchanged.
- [x] Settings split into seven child screens; Permissões matrix with locks, restore default and history.
- [x] Menu, buttons and routes follow the matrix; access notice; 22 matrix/lock tests (312 passing); checked as Direção, Professora and Psicóloga on desktop and phone.

## Leva 1 — Áudio da turma
- [x] Regras, telas (/audio-turma, /casos-restritos), fila em Aprovações, alerta e recolhimento, caminho do registro, 31 testes, conferido no navegador

## Leva 4 — Pedagógico com prova de origem
- [x] Campos de experiência, mapa da turma, parecer com origem, mini-histórias, portfólio, autorização de imagem, "Simular sem internet", Central de ajuda, 22 testes, conferido no navegador

## Diário do dia e De olho hoje
- [x] Diário do dia (período, turma toda, selo e filtro, portal em destaque, seed e migração) e De olho hoje (rodízio de 5, cartão na tela inicial e na Rodada), 18 testes, conferido em 390 px

## Leva 2 — Ajuda e suporte
- [x] Botão Ajuda, base de artigos por perfil, assistente simulado, chamados, 18 testes
- [x] Conferido no navegador (celular e computador), memória salva

## Cadastro completo, turmas editáveis, convites em lote e trajetória
- [x] 1. Modelo de dados: aluno, pessoas ligadas ao aluno (ligações), seed com CPFs fictícios, migração do estado salvo
- [x] 2. Configurações → Turmas e alunos: editar turma, lista com responsáveis, busca, mudar de turma
- [x] 3. Ficha de cadastro e aba "Cadastro" (máscaras, CPF, pessoas, "Alterado na escola")
- [x] 4. Importar planilha (.xlsx/.csv no navegador), sistema da escola simulado, histórico
- [x] 5. Convites em lote em Pessoas
- [x] 6. Trajetória: portal da família (prévia, PDF, .json, código), receber na escola nova, "Trajetória anterior"
- [x] 496 testes passaram; typecheck sem erros; cadastro, planilha CSV/XLSX, lote, PDF/JSON/código e privacidade conferidos em 390 px e 1280 px
