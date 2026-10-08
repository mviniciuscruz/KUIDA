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
