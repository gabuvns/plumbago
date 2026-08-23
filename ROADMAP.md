# Plumbago product roadmap

This roadmap keeps product work ordered around complete writer workflows instead of isolated controls. Versions are closed one major feature at a time so every milestone remains downloadable and recoverable.

## Release discipline

Every milestone must:

1. preserve ordinary Hugo, Markdown, image, and Git compatibility;
2. work in native Windows, Windows with WSL, Linux, and macOS where the provider supports it;
3. keep credentials out of the blog and store secrets through Electron `safeStorage`;
4. ship English and Brazilian Portuguese copy together;
5. add regression tests for service, IPC, and critical UI contracts;
6. pass `npm test`, `npm run check`, `npm audit --audit-level=high`, and a relevant package build;
7. move its notes from `Unreleased` into a dated changelog version;
8. finish with a release commit, tag, GitHub Release, green CI, and downloadable platform artifacts.

## Milestones

### 0.7.0 — GitHub Connect

Status: released on 2026-08-11 — [v0.7.1](https://github.com/gabuvns/plumbago/releases/tag/v0.7.1)

- [x] Make **Continue with GitHub** the primary authentication path without asking the writer to create a token.
- [x] Explain and recover from missing, expired, denied, or insufficient authorization.
- [x] Create a repository or choose an existing writable repository in the same guided flow.
- [x] Prefer HTTPS credentials for new writers while preserving SSH as an advanced option.
- [x] Push the first commit and show the connected account, repository, and next action.
- [x] Keep GitHub CLI and fine-grained tokens as explicit fallback methods.

Definition of done: a first-time user can authorize GitHub, connect a blog, and upload its source without copying a credential or opening a terminal.

### 0.8.0 — One-click deploy

Status: released on 2026-08-11 — [v0.8.0](https://github.com/gabuvns/plumbago/releases/tag/v0.8.0)

- [x] Add a provider-neutral deployment service and resumable provisioning state.
- [x] Provision GitHub Pages, install the Hugo workflow, deploy, and discover the live URL.
- [x] Provision Cloudflare Pages through Direct Upload, build locally, deploy, and discover the live URL.
- [x] Show progress, logs, retry, and actionable provider-specific errors.
- [x] Make repeated setup calls idempotent and never create duplicate projects silently.
- [x] Offer custom-domain setup after the first successful deployment.

Definition of done: after provider authorization and a few blog choices, one primary action takes a new Hugo blog from local folder to a verified public URL.

### 0.9.0 — History and recovery

Status: released on 2026-08-11 — [v0.9.0](https://github.com/gabuvns/plumbago/releases/tag/v0.9.0)

- [x] Browse post and site history without Git terminology.
- [x] Compare revisions and restore one post without reverting unrelated work.
- [x] Create automatic recovery points before imports, theme changes, and configuration changes.
- [x] Restore the last known-good site state after a failed operation.
- [x] Provide a recoverable trash flow for deleted posts and assets.

Definition of done: a writer can understand what changed and safely recover content without using the Git CLI.

### 0.10.0 — Media library

Status: released on 2026-08-11 — [v0.10.0](https://github.com/gabuvns/plumbago/releases/tag/v0.10.0)

- [x] Browse, search, preview, reuse, replace, and remove media across the blog.
- [x] Detect unused, missing, duplicate, and oversized assets.
- [x] Edit alternative text and captions where images are referenced.
- [x] Offer crop, resize, and optimized WebP/AVIF derivatives through Hugo image resources.
- [x] Preserve page-bundle ownership and multilingual image behavior.

Definition of done: images can be managed as a blog-wide library while their files remain portable Hugo resources.

### 0.11.0 — SEO and quality assistant

Status: released on 2026-08-11 — [v0.11.0](https://github.com/gabuvns/plumbago/releases/tag/v0.11.0)

- [x] Check title, description, slug, social image, canonical URL, and publish state.
- [x] Detect broken internal links, missing image alternatives, heading problems, and slug collisions.
- [x] Validate sitemap, RSS, robots directives, and the production Hugo build.
- [x] Separate errors from recommendations and explain every suggested fix.
- [x] Apply safe fixes individually; never rewrite prose without confirmation.

Definition of done: a deterministic pre-publish review catches common discoverability and accessibility mistakes with actionable fixes.

### 0.12.0 — Real editorial calendar

Status: released in [v0.12.0](https://github.com/gabuvns/plumbago/releases/tag/v0.12.0)

- [x] Display drafts, scheduled posts, and published posts on a timezone-aware calendar.
- [x] Schedule, reschedule, cancel, and immediately publish through direct manipulation.
- [x] Publish scheduled content even while Plumbago is closed.
- [x] Record scheduled run status and explain missed publications.
- [x] Prevent accidental early publication of future content.

Definition of done: scheduled publishing is reliable without requiring the desktop app to remain running.

### 0.12.1 — Editorial integrity hotfix

Status: released on 2026-08-13 — [v0.12.1](https://github.com/gabuvns/plumbago/releases/tag/v0.12.1)

- [x] Keep genuine external-edit protection without false conflicts caused by Plumbago's own saves or refresh loop.
- [x] Show scheduled content on the same blog-local calendar day selected in the editor.
- [x] Ensure schedule changes reach Git whenever background publication relies on the remote repository.
- [x] Explain and recover from a schedule that was saved locally but could not be pushed.

Definition of done: editing and scheduling cannot silently lose work, drift a calendar day, or leave background publication dependent on an unsynchronized local change.

### 0.12.2 — Editorial safeguards and accessibility

Status: released on 2026-08-13 — [v0.12.2](https://github.com/gabuvns/plumbago/releases/tag/v0.12.2)

- [x] Make published posts read-only by default and provide an explicit revise flow.
- [x] Match Markdown heading hierarchy in the live preview.
- [x] Add a persistent font-size slider with preview, keyboard operation, and screen-reader labels.

Definition of done: published content is protected from accidental edits and writers can comfortably read and operate the editor without losing Markdown semantics.

### 0.12.3 — Windows and WSL Hugo management

Status: released on 2026-08-13 — [v0.12.3](https://github.com/gabuvns/plumbago/releases/tag/v0.12.3)

- [x] Detect native Windows and WSL Hugo versions separately.
- [x] Let each blog choose its Hugo runtime and validate that choice with a real site build.
- [x] Update the selected installation in place through a guided, diagnosable flow.

Definition of done: a Windows writer can see, choose, test, and update the exact Hugo installation Plumbago will use.

### 0.13.0 — Taxonomy manager

Status: released on 2026-08-13 — [v0.13.0](https://github.com/gabuvns/plumbago/releases/tag/v0.13.0)

- [x] Browse tags, categories, and custom Hugo taxonomies with post counts.
- [x] Rename or merge terms across posts with a preview of affected files.
- [x] Find duplicates, spelling variants, empty terms, and unclassified posts.
- [x] Filter the post list by one or more terms.
- [x] Preserve unknown front matter and theme-specific taxonomy settings.

Definition of done: a writer can keep a large blog consistently organized without bulk-editing front matter.

### 0.14.0 — Route and page manager

Status: released on 2026-08-13 — [v0.14.0](https://github.com/gabuvns/plumbago/releases/tag/v0.14.0)

- [x] Browse and create standalone routes such as `/about` and `/gallery`.
- [x] Detect collisions, aliases, menus, multilingual routes, and theme-dependent layouts.
- [x] Rename or remove pages through an exact impact preview and recovery point.
- [x] Preserve unknown front matter and ordinary Hugo content portability.

Definition of done: a writer can manage the blog's main pages and routes without manually reorganizing the content tree.

### 1.0.0 — Visual theme configurator

Status: released on 2026-08-13 — [v1.0.0](https://github.com/gabuvns/plumbago/releases/tag/v1.0.0)

- [x] Discover supported theme parameters without assuming one universal schema.
- [x] Edit common branding, navigation, typography, social, and homepage options visually.
- [x] Preview changes before writing them to the blog.
- [x] Preserve unknown configuration and expose unsupported settings safely.
- [x] Save presets and restore the configuration that existed before a change.

Definition of done: a writer can install and meaningfully customize a supported theme without editing configuration files, while unsupported themes remain fully usable through their original configuration.

### 1.1.0 — Trusted first publish

Status: released on 2026-08-22 — [v1.1.0](https://github.com/gabuvns/plumbago/releases/tag/v1.1.0)

- [x] Combine blog health, design, first content, GitHub, preview, and deployment into one resumable launch guide.
- [x] Detect completed work automatically, recommend one next action, and let established custom sites skip optional guidance without hiding the underlying tools.
- [x] Return writers to the guide after each focused setup flow and keep the guide available after dismissal.
- [x] Export a privacy-conscious local diagnostic report without tokens, post content, full paths, or remote credentials.
- [x] Prepare Windows signing and macOS signing/notarization credentials in release CI while keeping unsigned builds available until project certificates exist.
- [x] Verify the journey in English and Brazilian Portuguese, with keyboard navigation, screen-reader status, and a real packaged-build gate.

Definition of done: a new writer can create or open a blog, understand the next safe step, preview it, connect publishing, and reach a verified public URL without assembling the workflow or opening a terminal.

### 1.2.0 — Writing studio

Status: released on 2026-08-22 — [v1.2.0](https://github.com/gabuvns/plumbago/releases/tag/v1.2.0)

- [x] Add an insert palette for tables, callouts, code, footnotes, summary breaks, figures, video embeds, galleries, and common built-in Hugo shortcodes, always showing the exact source first.
- [x] Review pasted browser or document-editor content as cleaned Markdown versus plain text before inserting it.
- [x] Add a navigable post outline and searchable Hugo-aware internal-link picker.
- [x] Discover project and theme archetypes for new posts and duplicate a post as a safe draft with collision-free page-bundle assets.
- [x] Add bounded, per-post undo/redo for body and metadata with keyboard shortcuts and no interference from autosave revisions.
- [x] Keep every generated result ordinary Markdown, standard Hugo constructs, or the blog's own archetype output.
- [x] Verify keyboard, screen-reader, responsive, EN-US, PT-BR, browser-demo, real-Hugo, and packaged-build behavior.

Definition of done: a writer can create a media-rich article without remembering Markdown syntax, while the file remains fully editable outside Plumbago.

### 1.3.0 — Migration and external writing

Status: planned

- [ ] Add dry-run importers for WordPress, Medium, Substack, Markdown folders, and recoverable RSS/Atom content.
- [ ] Map metadata, download images, detect duplicates, preserve originals, and generate reviewed redirects.
- [ ] Add an external-writing inbox for Obsidian and filesystem changes with source-aware comparison and conflict resolution.
- [ ] Add a translation matrix for missing counterparts, shared resources, localized slugs, and paired publishing.

Definition of done: a writer can migrate or continue writing elsewhere without duplicate posts, broken images, silent overwrites, or lost public addresses.

### 1.4.0 — Site operations and audience

Status: planned

- [ ] Guide custom domains, DNS, HTTPS, `www`/apex redirects, and provider-specific verification.
- [ ] Add preview deployments, production comparison, deployment history, and safe rollback.
- [ ] Integrate explicit privacy-aware analytics, comments, newsletter signup, social images, redirects, and 404 health.

Definition of done: a writer can operate and understand a live blog without switching among hosting dashboards for routine work.

### 1.5.0 — Collaboration

Status: planned

- [ ] Add author profiles, draft ownership, review requests, comments, approvals, and protected production publishing.
- [ ] Present branch-based drafts and Git conflicts as visual editorial choices without force pushes or hidden history loss.
- [ ] Support shareable provider preview URLs and safe recovery across multiple computers.

Definition of done: two writers can draft, review, resolve a conflict, and publish without using Git's command-line or code-review terminology.

### 2.0.0 — Plumbago ecosystem

Status: planned

- [ ] Define versioned, permission-aware adapters for themes, editor blocks, importers, hosting, analytics, and review checks.
- [ ] Publish tested starter blogs and compatibility metadata without allowing extensions arbitrary renderer or filesystem access.
- [ ] Keep every extension optional and every resulting Hugo project portable without Plumbago.

Definition of done: a third party can extend a supported product boundary without a core patch or access to unrestricted Electron capabilities.

## Current baseline

Version `1.0.3` provides GitHub connection, one-click deployment, external post refresh, human-readable history, local recovery points, recoverable deletion, a blog-wide media library, deterministic site review, a hardened editorial calendar, protected published posts, accurate Markdown heading hierarchy, persistent interface and editor reading preferences, per-blog native Windows or WSL Hugo selection, recoverable taxonomy management, a portable manager for Hugo pages and public routes, safe visual theme customization, and in-app update installation. The planned 1.0 roadmap is complete; 1.1 now focuses those capabilities into a trusted first-publish journey.
