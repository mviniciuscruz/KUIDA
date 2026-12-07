<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Render product logos through the reusable KuidaLogo component with theme-aware default and explicit background variants; keep brand tokens isolated from the app palette.
- Preserve existing demo storage keys during branding changes so saved prototype data is not reset.
- Use the shared NewReportDialog for quick-entry shortcuts and the records page so confirmation and save behavior stay identical.
- Keep mobile secondary pages in an accessible menu using the same permission-filtered navigation as desktop so no page is stranded.
- Family form (Ficha da família) logic and seed live in src/data/family-form.ts as pure functions; each response snapshots its questions so template edits never rewrite past months.
- Every route declares staticData.sitemap; detail pages with $id stay out of the sitemap because they show individual student data.
- Round (Rodada) and recurrence-question rules live in src/data/rounds.ts as pure functions taking the DB and a date; store.ts only wraps them (getRoundStudents, getQuestionsForStudent) and each documents its future SQL equivalent, so the swap to Postgres does not touch the UI.
- New DB fields get defaults through a `with…Defaults` migration on load instead of bumping the storage key, so saved demo data survives.
- Recorded audio stays as an in-memory blob URL inside AudioRecorder; only the AudioSubmission metadata is persisted.
- Family-meeting (Reuniões com a família) rules live in src/data/meetings.ts as pure functions taking the DB, an Actor and a date, and throw a Portuguese Error when a rule refuses; store.ts only wraps them with the logged-in actor and the access log, so the rules map one-to-one to SQL functions later.
- Meeting timestamps are local ISO strings without timezone and are formatted by string slicing, so server and browser render the same text.
- src/integrations/ holds only contracts for outside services; calls that need a provider key run in n8n, never in the site.
- Commute (Deslocamento até a escola) rules live in src/data/commute.ts as pure functions that take an actor role and return only per-band aggregates (no student id, name or address); the minimum-group rule is applied there, never in the UI, so no screen can leak a small group.
- Family-testimonial (Depoimentos da família) rules live in src/data/depoimentos.ts as pure functions taking the DB, an Actor and a date, throwing a Portuguese Error on refusal; masking of other children's names and the direction-only filter happen there (TestimonialView), never in the UI, so no screen can leak the original text.
- Testimonial seed picks students by class and position, not by id or name, and uses texts without gendered pronouns, because buildSeed() draws different names on each call.
- Testimonial timestamps use the demo clock (DEMO_TODAY via demoNow) so the business-day alert rule stays meaningful against the July–October 2026 fictitious history.
- Daily-note (Recado do dia) rules live in src/data/recados.ts as pure functions taking the DB, an Actor and a date; redaction of direction-routed notes, name masking and the delivery window are applied there (DailyNoteView), never in the UI, and all daily-note UI lives in src/components/notes/DailyNotes.tsx so every screen shows a note the same way.
- Daily notes use a fixed demo clock (noteDemoNow: DEMO_TODAY at NOTE_DEMO_TIME) so what is delivered, overdue or expired does not depend on when the demo is opened.
- Alerts meant for one profile carry Alert_.onlyFor and screens read them through visibleAlerts(state), never db.alerts directly, so a direction-only alert cannot show to other roles.
- Child's-family (Família da criança) rules live in src/data/familia.ts as pure functions taking the DB, an Actor and a date, throwing a Portuguese Error on refusal; per-role redaction happens there (FamilyCircleView), and only that file, seed.ts and the FamilyCircleSection component touch db.familyCircles, because no report or statistic may read family composition (a test scans src for it).
- Grades-and-absences (Notas e faltas) rules live in src/data/academico.ts as pure functions taking the DB and an actor; only that file, seed.ts and store.ts touch db.academicResults, and it exports no function that changes a result or returns students ordered by grade or absence (a test scans for both), because the school's academic system owns the data.
- Login, profile-in-use and people/invite rules live in src/data/pessoas.ts as pure functions taking the DB, a PeopleActor and a date, throwing a Portuguese Error on refusal; the route gate (gateFor) is decided there and only applied by Gate in __root.tsx, so screens never re-implement who may open what.
- AppState.session is optional and role/currentTeacherId are derived from it in store.ts (withSession), so rule tests can still build a state from just db, role and currentTeacherId.
- A Person who works at the school reuses the id of her db.teachers entry (new ones get an entry on invite acceptance), because the other rule modules resolve the actor's name and classes through db.teachers and Klass.teacherId/assistantTeacherId.
- Family-portal (Portal da Família) rules live in src/data/portal.ts as pure functions; Responsável screens read only familyChildren/familyPanel and the familySend… wrappers, never state.db, mirroring the real `familia_meus_filhos`, `familia_painel` and `familia_enviar_recado`.
- A record reaches the family only through Record_.familyRelease, re-checked on every read (isVisibleToFamily); portal access state lives in db.familyAccess, not Person.children, so profile edits never reset it.
- Inclusion rules live in inclusao.ts as pure DB/Actor/date functions; store wraps them so confidentiality, versions and medication checks survive SQL migration.
- Inclusion extends existing support plans; upgraded students use only the inclusion tab, records use RecordTrack without changing the five summary tracks, and the portal receives only familyPeiView after ownChild validates access.
- Demo medical files persist metadata only; views hide attachments outside management. EmergencyCardView shares physician-copied instructions.
- New-report (Novo relato) rules live in src/data/relatos.ts as pure functions taking the DB, an Actor and a date; store.saveRecords only wraps writeReports, so who may write, the author stamp (authorId/authorRole) and the audio-metadata-only rule map to one SQL function later.
- A report's audio is kept as Record_.audio metadata, never pushed to db.audioSubmissions, because those drive the Rodada rotation and counting.
- NewReportDialog takes an optional `student` to open already bound to one child; every "Gravar relato" entry point reuses it instead of a second dialog.
