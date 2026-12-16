# Interview

Goal: by the end, the brain holds what an agent needs to work on any of the user's entities without asking again: what it is, who is involved, where its files live, which accounts it uses (refs only), its state and pending items.

One question at a time. Offer what you inferred as the first option. Accept pasted text ("ficha", spreadsheet rows, notes) as an answer to several questions at once, then ask only for the gaps. Skip a phase when the user says it does not apply.

## Phase 1: who and what

1. Conversation language, and node language (folder and node names: `es` gives `proyectos/`, `Equipo`; `en` gives `projects/`, `Team`).
2. Name of the business or brain root (a company, "Freelance", their own name).
3. Owner's name and role. Ask for name variants they appear as in tools (first name, nickname): they become `ownerAliases`.
4. What they do, in one sentence. Use it with the table below to propose the entity vocabulary.
5. Main unit of work they juggle: propose plural and singular ("Clients / Client", "Cases / Case"). This becomes `entity`.
6. Which accounts or resources each entity usually has. Propose from the table. These become `resources` (one node per resource in every entity).
7. Which facts every entity needs at the top. Default `Client`, `Status`, `Local path`; propose others from the table. Keep `Local path` if they have folders per entity.

## Business adaptation

| Business | Entity | Typical resources | Typical extra fields |
|----------|--------|-------------------|----------------------|
| Software agency / freelance dev | Projects | GitHub, hosting (Vercel, Railway), database (Supabase), app stores | Repo, Production URL, Stack |
| Design / marketing studio | Clients | Drive or Figma, ad accounts, social accounts, CMS | Brand guide, Plan, Renewal date |
| Consultancy / accounting | Clients | Shared drive, accounting system, tax portal | Fiscal ID, Engagement, Fees |
| Law firm | Cases | Court file system, document storage | Court, Case number, Counterpart, Deadlines |
| Real estate | Properties | Listing portals, document storage | Address, Owner, Price, Status |
| SaaS / product team | Products or Services | Repos, cloud, monitoring, analytics | Owner, SLO, On-call |
| Education / coaching | Students or Programs | LMS, calendar, payment provider | Cohort, Plan, Next session |
| Anything else | Ask: "what do you call each thing you work on?" | Ask which logins each one has | Ask what they check first about one |

## Phase 2: people

1. Team members: name, role, optional contact. Only collect contact details the user wants stored.
2. Former members who still appear in old records (calls, chats, commits): name and one line.
3. How to tell internal people from external ones in shared spaces (groups, calls). Write it in the people node.

## Phase 3: where things live

1. Root folders where entity files or code live (`codeRoots`), for automatic context when a session opens inside them. Check that they exist.
2. Whether one client can have several folders under one root folder (then `groupByTopFolder` stays true).
3. Shared services used across entities (email, password manager, hosting providers, CRM, meeting recorder). One node each in services. Ask which logins are shared and which are per entity: shared ones go in the service node, per-entity ones in the entity's resource nodes.
4. Secret store (see the gate in SKILL.md). Explain: values stay in the OS store, the brain keeps refs like `keychain:clinic/supabase/token`.

## Phase 4: guidelines (optional, can be filled later)

Tools, working style, conventions, and the default stack when the business has one.

## Phase 5: entities, one by one

Ask which entities to load now (all active ones, some, or none yet). For each one:

1. Discover, without reading secret values:
   - folder: README, package or project manifests, git remote (`git -C <dir> remote -v`), recent commits and authors;
   - deploy and service configs (vercel.json, supabase/config.toml, Dockerfile, CI files);
   - `.env*` files: variable NAMES only, to learn which services it uses;
   - for non-code entities: document names in the folder.
2. Propose the main node filled from discovery, marking each inferred fact. Ask only for the gaps (client or counterpart, status, pending items, confidentiality).
3. Create it with `bin/new-entity.mjs`, then edit the nodes. Delete resource nodes that do not apply, and add others.
4. For each credential it needs: write the ref in the node and list the `bin/secret set <path>` command for the user.
5. If the entity is confidential, say so on its first lines and keep sensitive data out of the brain.

## Phase 6: integrations and wiring

Ask which tools they want synced (see `integrations.md`), then confirm the session install, scheduling, Obsidian and git. Each one needs a separate yes.
