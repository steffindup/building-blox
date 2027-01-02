# Bloppit: notes for Claude

Read this first. Every session starts with no memory of earlier ones; this file is the project's memory. Keep it
current: when you learn something a future session would need (a decision, a gotcha, a new workflow), add it here in
the same commit as the work. README.md is the detailed reference; this file is how to work on the project.

## What Bloppit is

**Bloppit: World of Bricks** is Steff's online brick-building game (website and iOS/Android app). Players build brick
models step by step from a booklet; every finished build grows **Bloppitopia**, a world of islands, each with a
character friend. Bloppit the otter (always holding the red 2-stud brick) is the hero; the player raises an otter pup.
Target: kids 8–13 and their families, US-weighted, online-only. Steff is a solo founder (an actuary by day, in
Bermuda), so time is short and decisions are his.

- Website and game: https://bloppit.com (game at `/game/`). Hosted on Netlify (site `bloppit`), deployed from `main`.
- iOS app: App Store "Bloppit: World of Bricks" (id 6821449219, bundle `com.bloppit.app`). **1.1.20 was sent for review on 31 Dec 2026, 1:21 pm Bermuda** as build 295 through the release file (Steff approved the What's New: Bloppitmania 2027 is coming, the Crews changes of 24 Dec, the new launch screen; it also carries the Dev login with the arena and previews, and the `ball` special piece); TestFlight builds are 1.1.21 from then on. Its App Review notes need the new Bloppitmania paragraph (`mobile/store/listing.md`), added in App Store Connect while it waits; if Apple asks for the Dev login key, Steff types it into App Store Connect's private notes himself, never into this public repo. It was sent with the full browser run red on one test, with Steff's yes: "Bloppitmania: a preview plays in its week's style" compared the size of the home page's island picture (`bloppit-island-v1`), which is redrawn and varies; the test now checks only that it is there, as the arena test does (30 Dec). Live on the App Store: **1.1.19** (approved and live 20 Dec 2026, 11:40 UTC, after about 3.4 days in review); before it **1.1.18** (live 17 Dec 2026, 08:12 UTC); **1.1.19 was sent for review on 17 Dec 2026** through the release file (Steff approved the What's New: "Look out for Bloppit's events on the App Store: tap Open to go straight to the Weekly or Bloppitopia."; it carries the `bloppit://` app links for the In-App Events); TestFlight builds are 1.1.20 from then on. Before it **1.1.17** (approved 15 Dec 2026, 00:16 UTC, after about 2.5 days in review); **1.1.18 was sent for review on 15 Dec 2026** (Steff approved the What's New: "White bricks are now easier to see when you build."; it also carries the 14 Dec Weekly board fix and re-builds earning Galaxy Blocks); TestFlight builds are 1.1.19 from then on and Android's `VERSION_NAME` still says 1.1.17. Before it **1.1.16** (approved 12 Dec 2026, after a 2.3.4 rejection of its film-based previews and a resubmission with gameplay previews); **1.1.17 was sent for review on 12 Dec 2026** (Steff approved the What's New: Winter Wonderland, the pup's Christmas hat, the picture and finished build before every build); TestFlight builds are 1.1.18 from then on and Android's `VERSION_NAME` says 1.1.17. Before it **1.1.15** (approved by 10 Dec 2026: "New Weeklies added!", the pom-pom, marshmallow and lamp pieces of the 28 Dec, 4 Jan and 11 Jan Weeklies); **1.1.16 was sent for review on 10 Dec 2026** (What's New, Steff's words: "Minor improvements"; Bloppit's "Copy Pippa" for two rounds, no Moonstone set in Decorate, the parts box shut on Swoop's turn, back to Bloppitopia after a mid-island film); TestFlight builds are 1.1.17 from then on and Android's `VERSION_NAME` says 1.1.16. Before it **1.1.14** (approved 9 Dec 2026, released automatically: a smoother Bloppitopia). Before it **1.1.13** (approved 7 Dec 2026, 9:46 am Eastern, released automatically: the end of Chapter 1); **1.1.14 was sent for review on 7 Dec 2026** as build 266 (Steff approved the What's New: the camera stays over each new piece, the light past the mist waits for Back); TestFlight builds are 1.1.15 from then on and Android's `VERSION_NAME` says 1.1.14. Before it **1.1.12** (1 Dec 2026); before it **1.1.11** (25 Nov 2026; the islands glow, Play now on island pages, special pieces on finished models); **1.1.13 was sent for review on 6 Dec 2026** (Steff approved the What's New: Chapter 1 complete on the home page, one Sail button in lufu's world, grown-ups can send a comment from the last card); TestFlight builds are 1.1.14 from then on; **1.1.12 was sent for review on 30 Nov 2026** (Steff approved the What's New: the new launch screen voice and handwriting, Done after the Weekly goes home, crew names fit; Elmar is not named in App Store text, only on the launch screen); TestFlight builds are 1.1.13 from then on and Android's `VERSION_NAME` says 1.1.13 (6 Dec 2026, for the end-of-Chapter-1 release). Before it **1.1.10** (24 Nov 2026, 6:30 pm Bermuda; the Weekly's slim bar on a phone), **1.1.9** (23 Nov 2026, 11:21 am Bermuda; the Back button, a half-built Weekly waits on its page, no cut-off text, island names clear of the buttons), **1.1.8** (22 Nov 2026, 1:57 pm Bermuda), **1.1.7** (21 Nov 2026, 7:15 pm Bermuda) and **1.1.6** (approved 20 Nov 2026, evening, released automatically; it carries every game change up to 20 Nov morning; 1.1.5 was build 233, approved 20 Nov 2026, 2:35 am Bermuda; 1.1.4 was build 224, 18 Nov; 1.1.3 was build 222, 15 Nov; 1.1.2 was build 218, 12 Nov; 1.1.1 was withdrawn for the phone overlay bug). 1.1.5 went to review as build 233 (18 Nov 2026, 12:28 pm Bermuda; it replaced build 230, sent that morning, at Steff's request, so that it carries the new-player landing fix #232) through the release file (see "Releasing a version without App Store Connect"): the four new special pieces, Remove player, the new-player start. The release file still says `replace_waiting: true`; set it back to false with the next version unless Steff asks to replace again. TestFlight builds are 1.1.6 from then on, set at build time; the project file still says 1.1.5. **1.1.7 is in TestFlight from 20 Nov 2026** (Steff: "Send to test flight now"): both iOS workflows build with Xcode 27.2 (the iOS 27 SDK, so the app fills the whole open iPhone Duo screen instead of being letterboxed; Apple requires it from April 2027), and the project and Android say 1.1.7. **1.1.7 was sent for review through the release file on 21 Nov 2026, 9:15 am Bermuda** (Steff approved the What's New: the Play with Friends fixes and the full Duo screen) and **went live the same day at 7:15 pm Bermuda**. **1.1.8 was sent for review on 21 Nov 2026, evening** (Steff approved the What's New: crew Pass the Puzzle with picked builders and several at once, the crew bar, Pass the Puzzle with a friend picks steps, no Team Build name box, tap a folded message); TestFlight builds are 1.1.9 from then on, and Android's `VERSION_NAME` says 1.1.8. **The repo was on 1.1.5 until 20 Nov 2026, now 1.1.7** (1.1.5 bumped 16 Nov 2026, with 1.1.4 not yet submitted: Steff said the Remove player change "will be 1.1.5"; its list is `mobile/store/submission-1.1.5.md`). 1.1.4 (bumped 15 Nov 2026) carries everything of 15 Nov (the guides, the Blitz and Pippa changes, the linking fixes, names with a link code, the turn row under the build). On 16 Nov 2026 version 1.1.4 was set up in App Store Connect with build 224 (What's New, review notes, automatic release) through Steff's Chrome, signed in by him; pressing Add for Review is his. The checklist is `mobile/store/submission-1.1.4.md`. He decided to leave the App Privacy answers as they are (a profile name in a use-once code is not contact information). When a version is approved, update the press page's version line and bump the repo to the next one. Build numbers can't be guessed (the first 1.1.3 build was 221): read them in TestFlight. Once a version is approved Apple takes no more builds for it (the TestFlight upload fails), so bump the version straight after a release. A push to `public/game/` or `mobile/` makes a new TestFlight build but never touches a build in review. Launch: 13 Nov (Bloppit and Bloppitopia), 16 Nov (the Weeklies), 21 Nov (before Thanksgiving).
- Android/Google Play: in progress (Wyoming company Bloppit LLC being set up to own the IP and the Play account). **Closed test plan (Steff, 20 Nov 2026):** a personal Play account for now and a paid BetaTesting.com test (20 Android parents, 14 days, a daily task with a screenshot); the brief is the Claude Doc "Bloppit Android closed test: BetaTesting brief". The usage counts send `p:'android'` from the Android app (`evAndroid`), and the stats page shows iPhone app, Android app and Website separately; older apps still send `app`.
- **App Store In-App Events (15 Dec 2026):** "Winter Wonderland" (17 Dec to 6 Jan) and "Bibi's Weekly Bloppit" (21 Dec to
  20 Jan) are drafts in App Store Connect; text, pictures and how they were made in `marketing/in-app-events-2026-12/`. Apple
  wants a deep link per event, so the app opens `bloppit://weekly` (Weekly page) and `bloppit://bloppitopia` (or `winter`)
  (`appLink`, test hook `bloppitAppLink`; iOS `CFBundleURLTypes`, Android an intent filter; never during a build, a card or
  a film, and a player who hasn't sailed stays on the menu). That needs 1.1.19 (approved 20 Dec 2026, 11:40 UTC). **Events go through the API, never a browser** (Steff, 20 Dec 2026): `mobile/store/events/submit.json` committed alone starts Codemagic's "App Store events to review" workflow (`ios-app-events`, linux, `mobile/scripts/app-events.mjs`): it sets each event's deep link, moves a publish or start time earlier than `earliest` up to it, and sends the events in one review submission. Sent 20 Dec 2026 with earliest 21 Dec 05:00 UTC; Apple approved them 21 Dec 2026, 10:21 UTC. Renew the Weekly event before 20 Jan with the next four Weekly pictures. An event lasts at most 31 days and can be published up to 14 days before it starts.
- **Bloppitmania (idea, Steff, 17 Dec 2026):** a US schools competition inside Bloppit (teams of 10 per school, a
  2-month qualifier, top 5 teams per state to a 2-month final). Not planned or built yet. Bloppit had about 12
  downloads at the time. **Prize decisions (Steff, 17 Dec 2026):** prizes are fixed and announced before entry opens,
  never tied to the number of teams or the fees (a prize that grows with entries looks like a bet); it runs only if a
  minimum number of teams enter. No sponsors for now, no Bermuda or Disney trip (both about $20-35k for 20 people).
  Each state winner: one plush for the class, a shirt for each child (posted to the school, one box per team), a state
  champion banner on their pups, a certificate. The overall winners: Champions' Isle (their chosen model as a landmark
  in Bloppitopia for at least 3 years, the school named, never the children), a Weekly featuring the school, a
  champion's outfit for their pups, helping design and name a Chapter 2 character (Steff draws it and decides), the
  school in Chapter 2's credits, a Galaxy Block trophy, a $5,000 award paid to the school or district, and for each
  child a plush, a medal and a signed certificate. Prizes at most $12,485 (51 state titles); cash outlay roughly
  $13-17k with costs (plush makers want about 100 at least), paid from Bloppit's own funds as marketing.
  **Entry is free (Steff, 17 Dec 2026, after an outside review of the rules):** no purchase of any kind to enter or
  win, nothing competition-linked is sold. Registered teams get 10 free single-use player codes, which unlock only the
  competition for its length (website and app; most schools use Chromebooks). This avoids the gambling question, Paddle's
  ban on selling contest entries, Google Play's rule against paying to compete for real prizes, and a budget that had
  to work at zero new sales. **Plan, no pilot season, full national run:** teacher outreach in January
  (computer/STEM teachers, librarians, club leaders; a bought teacher email list, a free classroom pack); free
  provisional sign-up (school official authorises; no student data) 5 Jan to 15 Feb; it runs only with 400 teams
  signed up, confirmed or cancelled on 17 Feb; codes and parent permissions 17-26 Feb; regionals 1 Mar to 15 Apr
  (state title = top regional team; top 5 per state and DC to the final, at most 255); final 26 Apr to 14 May, scores
  reset; winners confirmed by 28 May. Scoring: a point per brick right first time without help, no time, two counted
  attempts per model, team score summed over all 10 players, checked by the server; ties (rules reviewed 18 Dec 2026) by perfect builds,
  then first-attempt score, then players reaching 90%, then lower total building time measured by the server (Steff, 18
  Dec 2026: time only as the last tie-breaker, never in the score), then a supervised tie-break; teams still tied share
  the place (a tied $5,000 is split). Parent permission slips are kept at school; a competition privacy notice
  replaces "no personal information" (player IDs and server logs still count). Sponsor: Bloppit LLC; the app should
  move from Steff's personal Apple account to the LLC first (needs the D-U-N-S number). Drafts (Claude Docs, 17 Dec
  2026): "Bloppitmania 2027: Official rules (draft for the lawyer)", "Bloppitmania: question to Apple App Review",
  "Bloppitmania: parent permission slip", "Bloppitmania: school contact plan".
  **bloppit.com/mania (built 18 Dec 2026, from Steff's comment in the contact plan):** the page (`public/mania/`, with
  the permission slip PDF) and its sign-up (`netlify/functions/mania`, `/api/mania`, tests `tests/mania.test.mjs`).
  Before 5 Jan it takes "tell me when it opens" notes; 5 Jan to 15 Feb (US Eastern) team sign-ups (lead's name, school
  email, school, city, state, 1-10 teams, two ticks; no student data); after that it says sign-up is closed. A sign-up
  from the same email and school replaces the earlier one. The page shows teams so far, against 400, and the states.
  Each one is also posted to the Netlify form `mania` (an email to Steff if form notifications are on). The full list:
  `GET /api/mania?list=1` with header `x-admin` = the Netlify env var `MANIA_KEY` (set 18 Dec 2026, secret, production, functions scope; a new key needs a new deploy). **Confirmation emails (18 Dec 2026):** each new sign-up or interest note gets one (`mania/email.mjs`: the words, a signed SES v2 call with no SDK); a change to an entry gets one at most once an hour (`mailed` in the record, `MAIL_GAP`), a bot none; a failed send is only logged. Needs Netlify env vars `SES_ACCESS_KEY_ID` and `SES_SECRET_ACCESS_KEY` (an IAM user that can only send from bloppit.com); without them nothing is sent. From `Bloppitmania <hello@bloppit.com>`, replies to hello@. It opens with `public/mania/email-header.png` (Bloppit with his medal, made from an HTML card in the sandbox with the Lilita One and Nunito fonts from npm) and ends with a signature: Bloppit with his red brick in the blue circle (`/art/bloppit-avatar.png`, the website and game header picture), Steffin du Preez, Bloppit: World of Bricks, bloppit.com, hello@. The permission slip PDF is made by `python3 tests/mania-slip.py`. **Wording (Steff, 18 Dec 2026): Bloppitmania is "the free online brick-building competition"** (online, so no one expects real bricks), on the page, the emails, the slip and the contact plan's messages; the confirmation email spells out "Thank you", "We will", "does not". **School sign-off and deletion (18 Dec 2026, after an AI-drafted legal review of children's data and outreach that Steff accepted):** a team sign-up also gives the kind of school and a school official (name, role, school email). The official gets an email link (`/mania/approve/#t=`) to approve the entry and accept the school agreement (`AGREEMENT_VERSION`); then the team lead gets a link (`/mania/certify/#t=`) to confirm parent permission for every player. Status `official` → `state` (public and charter schools in IL, NY, CA wait for the district's own agreement, a charter's from its own board; on approval `hello@bloppit.com` gets a "District agreement needed" email at once; Steff marks it done on `bloppit.com/mania/admin/` (type MANIA_KEY; kept in the tab's sessionStorage only) or with the admin action `district-ok`, and the team lead gets a "the student data agreement is done" email with the confirm link; built 18 Dec 2026; draft addenda for the lawyer: Claude Doc "Bloppitmania 2027: State addenda for Illinois, New York and California (draft for the lawyer)") → `approved` → `ready` (codes may switch on; codes themselves are not built yet). Admin actions (header x-admin): `district-ok`, `cancel`, `prizes-done`, `cleanup`. The daily `room-cleanup` runs `mania/logic.mjs` `cleanup`: interest notes 30 days after sign-up closes, team entries 90 days after `prizes-done` (30 after `cancel`), approval records kept in `mania/approvals` until 28 May 2030. Player data (IDs, scores, build records) must get its own deletion when it is built: 30 days after disputes for build records and times, 90 days after results for IDs and scores (the privacy notice's table). Docs (Claude Docs, 18 Dec 2026): "Bloppitmania 2027: Competition privacy notice (draft)" (with the student version) and "Bloppitmania 2027: School participation and student data agreement (draft)"; published 18 Dec 2026 as `/mania/privacy/` and `/mania/agreement/` (Steff approved; source text in `design/mania-docs/*.md`, pages made with the markdown module; a change means a new version in both, `AGREEMENT_VERSION`/`NOTICE_VERSION`). The permission slip doc and PDF are version 2 (US hosting, run from Bermuda, deletion dates, rights). Still to do before students play: serve fonts and three.js from bloppit.com (no Google Fonts or CDNs), a separate competition player ID, the player-data deletion, a written security programme, a Bermuda privacy lawyer's view on school-held consent for under-14s (PIPA), Northwest answered 18 Dec 2026 (see Bloppit LLC). Outreach: no unrestricted scraping; hold California and Kansas harvested addresses; check each directory's terms; keep a source register and a permanent unsubscribe list. **Email service (18 Dec 2026):** AWS account for Bloppit LLC (root hello@bloppit.com, paid
  plan, Basic support); Amazon SES in us-east-1, bloppit.com verified (Easy DKIM, 3 CNAMEs; MAIL FROM mail.bloppit.com with
  its MX and SPF; `_dmarc` p=none; all in Netlify DNS, ImprovMX records untouched). Production access requested
  (transactional, bloppit.com/mania) the same day; until approved it can only send to verified addresses. Locally `MANIA_NOW=2027-01-10T12:00:00Z` on the devserver shows the sign-up phase. Still open: the lawyer's review (state list, Arizona, Wyoming, COPPA/FERPA,
  tax forms for the award), Apple's answer (the question was sent 18 Dec 2026 through Apple Developer Support's general email form, asking them to pass it to App Review: the App Review contact form has no topic for a question before building; replies go to steffindup@gmail.com). **Security programme:** version 1 adopted 18 Dec 2026, the Claude Doc "Bloppit: Security programme and incident response plan" (kept out of the repo, which is public; no secrets were found in it or its history on 18 Dec 2026; private would block GitHub Actions, see Testing); its open actions are Steff's, before 17 Feb 2027.
  **Format (Steff, 23 Dec 2026):** one build a week, open for its own week only (no catch-up). Regionals: six builds from 1 Mar in this order: Bloppit (plain), Tiny, Nora (maths), Pippa (mirror), Swoop (a Blitz race with about a 75% chance of winning; winning or losing never changes the score), Bibi; each with a video and in that friend's own style. Final: three larger builds from 26 Apr: two scenes the whole cast is helping to build, then Bloppit alone. The score in every style is only bricks right the first time; time stays the last tie-breaker. On the page (`public/mania/`), in the rules draft (sections 4.4 and 5.2A) and the contact plan from 23 Dec 2026. Not built. Proposed, not yet confirmed by Steff: every build out of 100 per player, maths answers scoring in Nora's week, the grade set by the team lead (for Nora's maths and Swoop's speed), builds growing in size, best five of six for spring break (Easter is 28 Mar 2027). Details: Project doc `claude/bloppitmania-format-2026-12-23.md`.
  **Scoring (Steff, 24 Dec 2026):** each regional build is out of 100 per player and each final build out of 200, whatever
  its size (the maximum times the share of the player's own bricks right first time; a special piece is not a brick); in
  Nora's week maths only opens the pages and a wrong answer costs nothing; the team lead sets each player's grade when
  codes are issued (it sets the maths level and Swoop's speed); all six regional weeks count, a missed week is zero. In
  the rules draft (5.2, 5.2A) and on the page. **The nine builds were approved by Steff one at a time on 23 and 24 Dec 2026.**
  **Their names and drawings are never in this repo or the game's files** (the repo is public; a build must not be
  known before its week): they are in the Project doc
  `claude/bloppitmania-builds-2026-12-23.md` and on the server in Blobs (`mania/builds`), read with
  `GET /api/mania?builds=1` and written with the admin action `builds-put`, both needing MANIA_KEY. Steff uploads the
  builds file on `bloppit.com/mania/admin/` ("The competition's builds"). Only the new special piece is in the game's
  code: `brush` (10x2, Bibi's paint brush lying in its cradle; its print is drawn on a clear background to the piece's
  own outline, because a print is laid on as a rectangle). What the drawings taught: add one empty stud all round a sky
  background (the game takes the commonest border colour as the background), a closed gap is built as bricks, and loose
  parts are joined with stray bricks at the back, so give them one base. **A new set of builds (Steff, 29 Dec 2026):** he
  asked for builds that "scream USA", approved eight one at a time and said yes to them replacing the first set; the last
  final build is kept. The names and drawings are in the same Project doc, never here. One week now needs the special
  piece `ball` (5x4, a round white baseball with red stitches; no `clear` and `back:'around'`, so the colour above it shows
  behind it and there is no hole to see through: with `clear` the whole depth came away and the sky showed at the round
  ball's corners). It is in the game's code from 29 Dec 2026 and must reach the app before 5 April 2027. The `brush` stays
  in the code but the competition no longer uses it. A model's own name must be unique while drawing: a second draft with
  the same name rendered the first one. **The arena (Steff, 29 Dec 2026: "a stage like Bloppitopia for Bloppitmania",
  then "start building it into the game for real"):** a full-screen 3D place (`#arena`, `arenaOpen`, `arenaBuild`, `ARENA`),
  for now only behind the dev login ("Open the arena" in the dev list). It is drawn from the builds the server sent, so
  nothing about a build is in the game's files. Bloppitopia's own pieces make it: `islandBody3`, `tree3`, `cloud3`, `m3`,
  the 3D friends (`ch3Make`) and ten pups (`pup0`; the first is the player's own). A red brick stage where this week's
  build stands 60% built, a row of plinths (a finished week shows its build, this week's says so, a week to come is a
  closed crate; next week's crate shows the build's `riddle`, a new optional line the server keeps with a build, at most
  90 characters), six blocks of seats in the friends' colours that close into a full stadium for the final, an entrance
  arch with a jetty, two team platforms and a scoreboard that says scores open with the competition. The screen has a
  card with the week and nine segments, five views (`AR_VIEWS`), Scoreboard, Play (this week's preview) and a dev control
  to change the week shown. A tap on a plinth, a crate or the stage opens a card (`arenaTip`): a crate never shows its
  build's name or picture. The camera turns most of the way round but not behind the seats; an upright phone stands
  further back. Nothing is saved (a browser test compares the device's storage). Design notes and what is undecided
  (who may enter, what the boards show, live or frozen scores, "Build it for fun" for a missed week): Project doc
  `claude/bloppitmania-arena-2026-12-29.md`. Not built: real scores and teams, a missed week, the pups' real outfits for
  the other nine, sound, and a way in for players. The text check treats the open arena like a dialog (`tests/clipscan.js`).
  **Bloppitopia across the water (Steff, 29 Dec 2026: "zoom option to Bloppitopia, where it shows Bloppitmania as one of the
  islands, and then show Bloppitopia either as locked or connected"; he approved the mock and the buoys):** the arena has
  a sixth view, "Bloppitopia" (`AR_WORLD`), also reached by zooming out past the widest view (wheel or pinch; zooming in
  from there comes back). `arenaWorldAdd` draws the player's own Bloppitopia in front of the jetty from Bloppitopia's own
  makers (`homeBuild`, `isleBase`, `PIECES`, `bridge3`) with no friends, models, decorations or labels, and touches nothing
  of `ISL3`; Moonstone Isle always keeps its mist there. **Connected:** full colour, a lane of red, yellow, blue and white
  brick buoys with a boat (`arenaLane`), and "Sail to Bloppitopia" (`arenaSail`: the boat runs down the lane, then the
  island map opens). **Locked** (a competition code only): grey under mist, no lane or boat, and a plain line,
  "Bloppitopia is not part of the competition", with "Grown-ups: find out more" behind the grown-ups gate on the website
  too. **No price and no Buy button in the arena, ever** (nothing competition-linked is sold; these are students playing
  through school). The unlock is not built, so a dev control on the arena's card switches connected and locked
  (`ARENA.locked`). On Bloppitopia's map the arena is a small island (`arenaMini3`, shown only when the dev login has
  loaded the builds: `MANIA_ISLE`) with buoys from Home Island and a red label, "Bloppitmania · Sail to the arena"
  (`arenaFromIsle`); Back in the arena then returns to the map. A flight is free of the view's zoom limits (`arenaLimits`
  puts them back when it lands), the haze stands back with the camera, and the two name tags are placed after the
  controls have turned the camera (placed before, the first frame put them where the last view looked). An upright phone
  sees the two places from above, one over the other.
  **Sizes and boats (Steff, 30 Dec 2026: from the arena "Bloppitopia feels too small", on the map "Bloppitmania feels
  squeezed in but the size is better", and the boat belongs "on the side of the current play"):** from the arena,
  Bloppitopia is drawn larger and further off (`AR_WS` 4.6, `AR_WZ` 305) and the view's camera stands on Bloppitopia's
  side, so it is the nearer, bigger place. On the map the arena island keeps its size but stands out in open water past
  the gap between Blitz Bay and Brickyard Cove, with a longer lane of buoys, and the whole-map view makes room for it
  (`isl3Fit` moves `CAM_T3` and stands further back while `MANIA_ISLE` is on; "Bloppitmania" is also one of the map's
  views). The boat waits at the end of the lane you are on: the arena's jetty in the arena (`AR_MOOR`), Home Island's end
  on the map, and it runs down the lane both ways before the other place opens (`arenaSail`, `arenaFromIsle`). The arena
  island's label is a small caption on the water in front of it (`slim`, `.is3-slim`; below it on screen), so the
  small island shows whole: a full-size label, centred on it like the other islands', covered most of it on a phone. **A text check that passes here can fail on GitHub**
  (30 Dec 2026): with the real fonts the arena's card was taller, and an open tip card covered its dev rows on a small
  phone; they are hidden while a tip is open (`.arena:has(.ar-tip:not([hidden])) .ar-dev`).
  **The film on the page (31 Dec 2026):** bloppit.com/mania shows a 56-second film under the heading
  (`public/mania/bloppitmania-2027.mp4`, 1280x720, about 11 MB, with its poster `.jpg`; `preload="none"`, so it loads only
  on play). It is one unbroken 60-second take made by ChatGPT with Runway (Seedance 2.6, pup's-eye view: the arena, the
  walk to the gate, Bloppit cuts the ribbon and hands over his red brick), cut to 56 s, with the launch music and three
  sets of words Steff approved: "The arena is ready.", "Now it's your turn.", and an end card "Bloppitmania 2027 / The
  free online brick-building competition for schools / bloppit.com/mania". The full-HD original, the longer cut with the
  friends' close-ups and how they were made: Project doc `claude/bloppitmania-film-brief-2026-12-30.md`. The film shows
  no build (the stage is under a cloth, crates closed).
  **Unsubscribe (2 Jan 2027, for the January outreach):** `bloppit.com/mania/unsubscribe/` (noindex) takes an email
  address and adds it to a permanent "do not email" list on the server (`mania/unsub`, action `unsub`, no key needed: all
  it can do is stop email). An email's link can carry the address after the `#` (`#e=name%40school.org`), which fills the
  box and is never sent to a server; a mail program's own Unsubscribe button can post to `/api/mania?u=address`. Steff
  reads the list on the admin page ("Do not email", a CSV download; `GET /api/mania?unsub=1` with the key) and takes those
  addresses out of any list before every send. The daily clean-up never deletes it, and it never blocks a person's own
  sign-up or its confirmation emails. The privacy policy says so. **Who sends what:** Amazon SES and Resend both forbid
  cold email, so SES sends only the sign-up's own emails; the invitations to teachers who have not asked (if Steff sends
  them) go through a cold-email service on a separate domain, which Steff buys, loads and sends himself. Claude does not
  send that bulk email or collect or prepare its address list. The association route (one note each to CSTA, state school
  library associations, education press and parent-teacher outlets, asking them to share it) is Gmail drafts for Steff
  to send: 15 drafted on 2 Jan 2027, each link tagged `?src=` (csta, lib-xx, press-xx, pto-today, pta). The blank source
  register for any teacher list is the Claude Sheet "Bloppitmania outreach: source register".
  **Coming soon in the game (24 Dec 2026):** the
  home page has a "Bloppitmania 2027 · Coming soon" tile (`#hmMania`) that opens a card (`maniaOpen`): what it is, the
  dates, "Grown-ups: find out more" (bloppit.com/mania) and a small **Dev login** behind the grown-ups gate. The key is
  MANIA_KEY (kept in the tab's sessionStorage only); it fetches the builds and lists them, and a tap plays one as a
  preview that saves and counts nothing (`maniaLoad` makes each a hidden model for the visit, `maniaPlay` uses the Weekly
  preview path; a model marked `mania` is not shrunk to the Weekly's 48 bricks). The card names the prize, "The winning team wins a $5,000 award for its school.", and its paragraphs stand apart (Steff, 28 Dec 2026). The tile is in the colours of the USA (Steff, 28 Dec 2026; it was a plain white card): a red block with the medal, a white one with the words, a blue one with three white stars, and red, white and blue studs (`.hm-mania`; fixed colours and fixed dark words, so it reads the same in dark mode). **A preview plays in its week's style (24 Dec 2026):**
  `maniaPlay` reads the build's `style`: Nora's goes through `startLevel` on the Brain Trail with maths on the pages,
  Pippa's the same on her trail as a mirror build (a one-level list of its own, `maniaLevel`, `game.preview`,
  `game.levels`), Swoop's is a race against Swoop at the "Steady" speed (`cpu.preview`; about 75% for a child). The others
  use the Weekly preview path. `previewOn()` is the one test for "save and count nothing": `buildFinished`, `saveNow`,
  `gameStoreSet`, `track`, `buildStarted` and the Blitz pace all stop on it, and a browser test compares the device's
  storage before and after. The preview shows the Trail's own bar (a star count, "Level map") and Swoop's usual end card.
  Not built: the weekly release to players, the grade on a code (the preview uses the player's own age and pace) and the
  scaled score. Tell App Review about the Dev login in the review notes of the release that carries it.
  **Paywall (separate from Bloppitmania):** Bloppit becomes 7 days free, then $4.99 once to unlock Chapter 1;
  Bibi's Weekly stays free; existing players keep everything; the unlock gives no advantage in Bloppitmania. Unlock in
  the app (Apple purchase) or on the website with Paddle, sold by Bloppit LLC (a Paddle account of its own, not Steff's
  personal one from I Do, My Love). The unlock sits with the anonymous player ID, so linked devices and the app get it.
  No team discount. **What stays free after the 7 days (Steff, 18 Dec 2026):** all of Bibi (the Weekly and Build
  Anything) and one puzzle in Play with Friends; Quick Play, Crews, the rest of Play with Friends and the rest of the
  game (Bloppitopia, Chapter 1) are locked until the unlock. The free Play with Friends puzzle is one fixed puzzle that never
  changes: the library model "Rocket" (Space theme; Steff, 18 Dec 2026; not the Moon rocket Weekly, whose special piece is untested in games with friends); when one friend has unlocked, they can pick any puzzle and a friend who hasn't
  joins free. Bloppitmania codes open only the competition.
  **Stage 1 built, switched off (2 Jan 2027; Steff: "Weeklies also remain unlocked", and he wants it in before teachers
  are mailed):** the game side is in the game's code under "The unlock". `payCfg().start` is the switch-on time and is
  `null`, so players see nothing (`payState()` is `off`). Settings live in the function `payCfg()`, not constants: the
  home page can draw before that line runs (a constant there broke start-up). States: `off`, `keep` (played before the
  switch-on: keeps everything), `trial` (7 days from the device's first play, `bloppit-t0`, stamped from now on and kept
  when players are removed, so a new player is no new week; or from the server's `created` for a linked player, `t0s`),
  `locked`, `unlocked` (`ent` on the player, set only by the server: `grantUnlock` in `pup/logic.mjs`, which no action
  from a device reaches). Locked after the week: Bloppitopia, the three Trails, Blitz (Swoop and Race a Friend), Quick
  Play, Your Crews, and every Team Build puzzle but the Rocket (`payGuard` in `setTab`, `playAsk`, `quickRandom`;
  `mpModelOptions` and `mpMake` keep a locked player's room to the Rocket). Free for good: the Weekly page, Build
  Anything with its Library (past Weeklies are there), Join a Game. A game with friends under way is never interrupted.
  A locked part shows a card with no price ("Bloppitopia is locked ... A grown-up can unlock the whole game"); the price
  ("$4.99, once. No subscription and no ads.") is only behind the grown-ups gate, on the website too. The home page shows
  a small strip in the free week and after it, and a padlock on locked tiles. **Nothing can be bought yet:** the Buy
  button is disabled ("Buying opens soon"). Try it with `?paywall=trial|last|locked|unlocked|keep|off` (kept for the tab)
  or `window.bloppitPay.set(...)`; the grown-ups card then has "Dev: unlock this player". Tests: a browser test ("the
  unlock: ..."), a server test, and steps in the cut-off text walk. **Not done:** Apple's purchase in the app and its
  server check, Paddle on the website, Restore purchase, the website's lock waiting for Paddle, a half-built locked game
  resumed from "Continue building", share links and challenge codes that open a locked game, crew news dots for a locked
  player, and the store listing's price wording and privacy answers. Steff's first: create the $4.99 purchase in App
  Store Connect; Paddle for Bloppit LLC.
  **Buying on the website, built and not set up (2 Jan 2027; Steff: start with his existing, personal Paddle account; the
  LLC's own comes later and players are not affected, because the unlock is on our server):** the grown-ups card's Buy
  button opens Paddle's overlay checkout (Paddle Billing, Paddle.js v2, fetched only when Buy is pressed, never in the
  app). The checkout is given a purchase reference (`payref`, 16 characters, made by the `pup` server, deleted after 30
  days), never the Player Unique ID and nothing about the child. Paddle's signed message to `/api/pay/paddle`
  (`netlify/functions/pay`: `Paddle-Signature: ts=..;h1=..`, HMAC-SHA256 of `ts:raw body`) unlocks the player on
  `transaction.completed` for our price, and an approved full refund or chargeback locks again (`pay/txn/<id>` remembers
  which player; `pay/lost/<id>` keeps a paid purchase whose player was not found, for Steff). The page only waits for the
  server (`payWait`); the browser saying "completed" unlocks nothing. A player with a paid unlock is not deleted by the
  one-year clean-up. **To set up:** Netlify env vars `PADDLE_WEBHOOK_SECRET` and `PADDLE_PRICE_ID` (Steff types them;
  never in chat or the repo), a Paddle notification destination to `https://bloppit.com/api/pay/paddle` for
  `transaction.completed`, `adjustment.created` and `adjustment.updated`, bloppit.com approved under Paddle's website
  approval, and the public client-side token and price ID in `payCfg().paddle` (`env` `sandbox` or `live`). Until then
  the button says "Buying opens soon". Sandbox on the live site before that:
  `bloppitPay.paddle({env:'sandbox',token:'test_...',price:'pri_...'})` in the browser console, with the sandbox secret
  and price in Netlify. Not tried against Paddle itself yet: the tests use a stand-in for Paddle's script and sign their
  own messages. **Pages drafted, waiting for Steff's yes:** `/terms/` and `/refunds/` (14 days, any reason; his call),
  links in every footer, a "Buying the unlock" section in the privacy policy. They name Bloppit LLC as the maker while
  the Paddle seller is Steff personally: his decision, and his lawyer's. Not done: Apple's purchase, Restore, a receipt
  lookup for a player whose saved progress was deleted.
  **Chapter 2 will be its own app** (its own price); the pup should carry over through the player
  ID, and Chapter 1's last card will link to it.
- **Bloppit LLC:** Wyoming, formed 7 Nov 2026 through Northwest Registered Agent (mailing address "30 N Gould St #71088, Sheridan, WY 82801", written "#71088" with no space, as Northwest asked; Full Identity mail service: mail is scanned, 15 pieces included then $3 each, no PS Form 1583 needed; whether it meets CAN-SPAM is for the lawyer; confirmed 18 Dec 2026); operating agreement signed by Stephanus du Preez, sole member, 8 Nov 2026. EIN applied for
  by fax (Form SS-4, 17 Dec 2026, from a Fax.Plus Basic monthly number +1 686 210 2442) and **received by fax on 30 Dec
  2026** (3 pages on Fax.Plus; Steff confirmed 31 Dec; the number is never written in this repo or in chat). Cancel
  Fax.Plus before 17 Jan 2027, once the pages are saved. Next: a bank account, Paddle for the LLC, D-U-N-S, the IP assignment.
- Contact: hello@bloppit.com. Socials: @playbloppit (TikTok, Instagram, X), @bloppit (YouTube), facebook.com/playbloppit.

## Working with Steff

- **Write to him in plain words.** Outcome first, then what he needs to know or decide. No jargon or internal names
  (file paths, function names) unless he asks. Short answers; lists only when it helps scanning.
- **Pushing:** a push to `main` is live on bloppit.com within a minute (and may start a TestFlight build). Test
  first, then ask Steff before pushing unless he has said to go ahead in the current conversation. Tell him what went
  live and whether it reaches the app.
- **Don't hold work back.** If a request looks big, say what it would take (a rough estimate, and a smaller version if
  there is one), then try it and show him before it goes live. Don't declare "it won't be ready" (feedback, 9 Nov 2026).
  He often simplifies a design when he sees the trade-off; offer the simpler option.
- **Show, don't describe.** For anything visual, render it in the headless browser and send him the picture (a phone-
  sized screenshot; note that the test browser lacks the game fonts).
- **Website vs app:** always say whether a change reaches the app. The app carries its own copy of the game (see below).
- **"Don't change anything yet" / "brainstorm"** means propose only: no code changes.
- **Website and app stay in step:** every change applies to both unless he says otherwise.
- **One inconsistency means check everywhere:** when he points out one, find and fix every instance (browser and app).
  He wants zero findings. Approved exceptions are listed in the consistency decisions (see the end); don't invent new ones.
- **Never touch a build that's in App Store review.**
- **He does the testing himself**, and the aim is to finish the whole game end to end before showing it widely.

## How changes reach players

| Push to `main` changes… | What happens |
|---|---|
| anything | Netlify deploys bloppit.com in about a minute (check with the Netlify connector: project `bloppit`). |
| `public/game/` or `mobile/` | Codemagic also builds the iOS app and uploads it to **TestFlight** automatically, started from GitHub (see below). |
| | The **App Store** only gets it when Steff submits a new version himself (manual release). |

**Releasing a version without App Store Connect (set up 18 Nov 2026, Steff: he wants the app to follow the website
with fewer manual steps; first used for 1.1.5 on 18 Nov 2026: the workflow built build 230, uploaded it and finished
green in about 10 minutes, and Apple showed 1.1.5 as Waiting for Review with the review notes of 1.1.4 carried over. The notes and the promotional text can still be edited while a version waits: Steff corrected both that day, and `mobile/store/listing.md` holds the same text):** a release is the file `mobile/store/release.json`,
`{"version":"1.1.5","whats_new":"…","replace_waiting":false}`. A push whose last commit changes that file starts
Codemagic's "iOS to App Store review" workflow: it builds that version, submits it for review with the What's New
text, and Apple releases it on approval. To make one when Steff says "release it": (1) check no "iOS to TestFlight"
build is running (two builds at once ask for the same build number); (2) write the What's New and get his yes on the
wording; (3) commit the file alone and push. `replace_waiting:true` lets it take the place of a version still waiting
for review: only when he asks, since it pulls that version out of review. Once a version is in the release file,
TestFlight builds move to the next version by themselves (`mobile/scripts/release.mjs`, tested by
`tests/release.test.mjs`), so the manual bump after a release is no longer needed for iOS (Android's `VERSION_NAME`
in `codemagic.yaml` and `build.gradle` still is). The first real run must be watched: whether the new version keeps
the review notes of the last one, and that the key "Bloppit ASC" has the App Manager role. Promotional text and
screenshots are still changed in App Store Connect.

**Codemagic builds are started from GitHub, only the ones a push needs (Steff, 11 Dec 2026).** `codemagic.yaml` has no
push triggers any more: every push used to queue all three iOS recipes on the account's one Mac (shared with Stian's
games), and the two with nothing to do still waited their turn for the machine (2 to 18 minutes each), holding up
everything behind. Now `.github/workflows/codemagic.yml` runs `.github/codemagic-start.mjs` on each push to `main`: an app
change starts "iOS to TestFlight" (cancelling one still waiting or running), `release.json` in the last commit starts "iOS
to App Store review" (never TestFlight in the same push), `previews/resubmit.json` starts "iOS previews and resubmit". It
uses the repository secret `CODEMAGIC_API_TOKEN` (Steff's Codemagic API token, added 11 Dec 2026) and checks it on every
push. `node .github/codemagic-start.mjs --dry` prints the plan; GitHub's "Run workflow" on it starts any recipe by hand.
If builds stop appearing, read that job's log on GitHub first.

So a game fix is live on the website at once but reaches App Store players only with the next app release. Exception:
the **Weekly** (see below) is fetched from the site by app 1.1.1 and later (not 1.1), so a new Weekly needs no app release.

## Repo map

- `public/game/index.html`: **the whole game**, one ~12,700-line file (HTML, CSS, JS). See the map below.
- `public/index.html`, `public/{about,faq,how-it-works,privacy}/`: the website. `public/site.css` styles them.
- `public/art/`, `public/3d/`, `public/sound/`, `public/video/`: drawings, GLB character models, sounds, island films.
- `public/weekly/`: the Weekly plan as data for the app (generated, see "Weekly"). `public/stats/`: usage stats page.
- `netlify/functions/`: the server, Netlify Functions + Blobs. `challenge` (Blitz challenges and the Weekly counts and
  top-100 board), `pup` (the Player Unique ID and saved progress), `group` (Crews), `room` (live rooms), `event`
  (anonymous usage counts), `room-cleanup` (daily). Each has a `logic.mjs` (pure, unit-tested) and a `.mts` handler.
- `mobile/`: the Capacitor wrapper (iOS + Android). `mobile/scripts/build-www.mjs` packages `public/game` into
  `mobile/www` and sets `window.BLOPPIT_APP=true`. `mobile/store/`: listing text, privacy answers, screenshots.
- `tests/`: `server.test.mjs`, `math.test.mjs`, `films.test.mjs` (fast, no browser); `browser.test.mjs` (~90 end-to-end
  tests in headless Chromium); `devserver.mjs` (local server with in-memory Blobs); `weekly-export.mjs` (see Weekly).
- `design/characters/`: character reference art.
- `public/press/`: the press page (bloppit.com/press, made 12 Nov 2026): fact sheet, press images (`images/`, with
  `thumbs/` and `bloppit-press-images.zip`, which must be rebuilt when an image changes) and the launch video. Update
  its "Current version" line with each App Store release. Its "In the press" card lists articles about Bloppit, newest first
  (first: Gamezebo, 14 Dec 2026); add each new one with its headline, outlet, writer and date. It also carries a press release (added 17 Nov 2026) with
  Steff's approved quote; change its wording only with him. Seven wide 1280×720 browser screenshots (`wide-*.png`, added 7 Dec 2026 for a Gamezebo
  article) come from `SHOTS=wide node tests/store-screens.mjs` (devserver on 8788) then `python3 tests/press-wide.py`; the
  Moonstone sign is hidden for them (launch rule). No lufu and no Moonstone Isle beyond the mist (Steff's launch
  rule). `marketing/launch-video/`: the locked 25-second launch videos and how they were made (its README).
  `marketing/carousel-2026-11-13/`: the six final Instagram carousel images for 13 Nov.
  `marketing/weekly-video-2026-11-16/`: the Weekly video (version 2, upright and wide) posted on 16 Nov;
  `marketing/weekly-carousel-2026-11-16/`: its six carousel images.
  `marketing/together-video-2026-11-20/`: the Play with Friends video for 20 Nov (approved 17 Nov; no turkey teaser
  and no "no chat" line, by Steff) with the scripts that made it, including `weekly-strip.mjs` for Weekly review
  strips; `marketing/together-carousel-2026-11-20/`: its six carousel images.
- `public/videos/`: the Videos page (bloppit.com/videos, made 18 Nov 2026, linked from every footer and the press page):
  every posted video, newest first, wide to watch and wide/upright to download (`files/`). Add a video only after it
  has been posted (nothing early), with a poster `.jpg`; the launch and How to Play videos are reused from `press/video/`
  and `video/`. Never a lufu film or anything beyond Moonstone's mist (launch rule).
  **Keep it current (Steff, 10 Dec 2026):** it had stopped at 18 Nov until five posted videos were added on 10 Dec. Add each
  video the day after it posts (copy the wide and upright files from its `marketing/` folder to `files/`, a 1280x720 poster
  of the finished model, a card with date, length and one line); the scheduled check-ins do it weekly. Once there are
  many, keep the newest few on top and fold older ones into a "More videos" list.
- `netlify.toml`: redirects (`/build` → `/game/`, `/join/CODE`, `/p/CODE` share links, `/go/CHANNEL`), headers.

## Map of `public/game/index.html`

Find sections by their heading comments (`/* ---------- Name ---------- */`); line numbers drift. In file order:

- **Top (HTML + CSS)**: launch screen, menu, every page (`<section class="view" id="view-…">`) and dialog. A
  "Consistency pass (7 Nov 2026)" CSS block holds the colour/shape rules.
- **App Store app**: `APP` (`window.BLOPPIT_APP`), `API_BASE` (`https://bloppit.com` in the app, `''` on the web).
- **Players**: profiles on this device (`bloppit-players-v1`). **Brick colours**: `PALETTE`, `nearest(r,g,b)`.
- **Image handling / Picture / Model**: drawing → mask → `buildModel()`, which returns `{bricks, steps, W, H, …}`.
  A brick is `{x,y,z,sx,sz,c,step}`, optional `h` (layers tall) and `sp`/`print` (special pieces). `S` holds the
  current build settings (`size`, `shape`: puffed/flat/relief, `thick`, `maxColors`, …).
- **Three.js scene**: `brickGeo(sx,sz,h)`, `edgeGeo`, `mat`, `rebuild()` (instanced model), `showStep(k)`.
- **Tabs**: `setTab(name)`; `homeRoute()` runs URL routing at start.
- **Build it yourself**: placing bricks: `fitBrick`, `tryPlace`, `wrongBrickMsg` (the "this step needs…" messages),
  `placedGroup`, `cur` (current step), `sel` (brick in hand), `usedSet()`.
- **Sound**: `sfx.*` (synthesised, no files except the "Bloppit" voice), `tone()`, `noise()`, `haptic()`.
- **Bloppit, the building buddy**; **Parts box** (`pieces`, `renderBox`, `pieceName`, `pieceIcon`); **Booklet**
  (`partsHTML`, `calloutHTML`, step pages `#pg-N`).
- **Sample models**: `SAMPLES`, the library. Each is `{name, theme, make(){ draw on sheet(w,h,bg) → [['front',canvas]] },
  ws:{size,shape,…}, weekly:'YYYY-MM-DD', beat:'story line', special:{kind,cx,cy,r}, hidden}`. `released()` decides
  Library visibility.
- **Play the Game / Math challenge**: trails (`trail`: `otter` = Tiny's Frog Trail, `brain` = Nora's Brain Trail, `sea`/`flip` = Pippa's).
- **The pup**: Player Unique ID (`pup`), `pupSync()`/`pupPush()` to `/api/pup`.
- **Play together / Blitz / Timed builds**: rooms, races vs Swoop (`cpuApi()` runs Blitz on the device), `trialStart`,
  `trialEnd`.
- **Weekly Bloppit**: `weekOf()`, `WEEKLY_PLAN`, `weeklyPuzzle(week)`, `weeklyLoad`, `renderDaily`, `weeklySync`
  (app fetch), `weeklyPreview` (`?weekly=next`), special pieces (`addSpecial`, `SPECIAL_NAME`, `dialHands`).
- **Save progress**, **Your world** (★ stars = the one growing number, **Galaxy Blocks** = the ★ you spend), **Bloppitopia**
  2D and 3D, **characters** (drawn "living" characters; 3D GLBs for some), **lufu's world** (Chapter 2), **The end**,
  **My Bloppit** (otter level and outfit), **Share links / Weekly card / Family Link**, **Draw your own**, **Family
  key**, **Weekly top-100 board**, **Pass the Puzzle / Crews / Relay**, **Play Next**, **First session**, **Menu**.

Internal island ids differ from their names: `otterwood` = Frog Forest (Tiny), `brainpeak` = Brainpeak (Nora),
`sunrise` = Flipper Beach (Pippa), `brickworks` = Brickyard Cove (Bibi), `blitzbay` = Blitz Bay (Swoop),
`moonstone` = Moonstone Isle (lufu); home is Bloppitopia/Home Island; Friendship Harbour = Together.

## The Weekly ("Bibi's Weekly Bloppit")

- One puzzle a week, the same for everyone. It switches at **midnight US Eastern on Sunday night** (`weekOf()` in the
  game and in `netlify/functions/challenge/logic.mjs`, kept in step). Scored on clean building, never time.
- `WEEKLY_PLAN` maps a week (its Monday, `YYYY-MM-DD`) to a library model; the model carries `weekly:'that date'` and a
  `beat` story line. A Weekly should be 24–48 bricks (`WEEKLY_MAX` = 48). A Weekly joins the Library only after its
  week is over. Unplanned weeks fall back to a hash pick from the Library. The top-100 board is on by default (a
  grown-up can switch it off).
- **Every Friday at 6:13 am Eastern a scheduled task reviews next week's Weekly** and sends Steff a strip (picture,
  step 1, halfway, finished) and the preview link. He approves or asks for changes there. It moved from Sunday to Friday
  (Steff, 13 Dec 2026) so a change that needs an App Store release still clears Apple's review before Monday (1.1.17
  took about 2.5 days). The review also flags a special piece the live app doesn't know yet.
- **Preview** any week before it's live: `https://bloppit.com/game/?weekly=next` or `?weekly=YYYY-MM-DD` (nothing
  saved, no analytics).
- **After changing `WEEKLY_PLAN` or a Weekly's model, run the export and commit `public/weekly/` with the change**:
  `PLAYWRIGHT_CHROMIUM=<chrome> node tests/weekly-export.mjs`. The app (1.1.1+) fetches live/past weeks from there
  (data only: the drawing as PNG plus settings); without it, app players get the built-in plan.
- **Special pieces**: at most one per model, placed last as the "wow". `special:{kind,cx,cy,r}` (pixels in the drawing)
  leaves a 4-wide, 4-tall recess with a ledge in the front face; the piece is 4×1 at the base and 4 layers tall, prints
  its face and matches only its own spot. It can be turned like any brick (Steff, 9 Nov). Kinds live in `SPECIAL_KINDS`
  (size in studs and layers, own colour, printed or not, what shows behind it): `dial` (4×4, Big Ben, the player's real
  time, a bell "bong"), and from 1.1.2 `brick` (Bloppit's red 2-stud brick, plain red, sparkle) and `fan` (12×5, a
  turkey's printed tail feathers, standing behind the model: `behind` puts it in the back layer and clears the feather
  colours in front of it, so the head stays in front; fanfare). A kind can have its own outline (`shape`, drawn by `shapeGeo`;
  `pieceGeo`/`pieceEdge` replace `brickGeo`/`edgeGeo` wherever a model brick is drawn): the fan is a half-oval with a bump
  per feather. The clock dial is a square block that looks round only because the tower around it is the same colour
  (Steff, 10 Nov: special pieces should be unique shapes). A new kind needs an entry there, artwork in `printCanvas`
  (also its parts-box icon) and a sound in `specialIn`.
- **Two more kinds (17 Nov 2026; Steff approved both Weeklies and they went live on the website the same day; they
  reach the app with 1.1.5, and an older app builds the same pictures from ordinary bricks):** `flame` (3×3, the
  Moon rocket's printed teardrop, stands on the launch pad between the fins; a rumble) and `ring` (13×1, the Ringed
  planet's lens-shaped ring, as wide as the model: `wide` lets it span the full width and `ledge:false` adds no bricks
  under its overhanging ends; a ping and a chime). Both use `clear` so the drawn piece comes away and the spot is empty
  until the piece goes in, and `back:'keep'` so what is behind keeps its colours. `studSheet(rows, colours, bg)` takes a
  background colour: white is the default and is never built, so a model with white bricks needs another one (the
  rocket's white body vanished on white; both use a night sky).
- **Weekly order from 30 Nov (Steff, 17 Nov 2026: 30 Nov felt too early for Christmas):** Moon rocket (30 Nov), Ringed
  planet (7 Dec), Snowman and his hat (14 Dec), Christmas tree and its star (21 Dec), Curled-up pup, Hot-air balloon,
  Striped lighthouse (11 Jan), Gingerbread house (18 Jan). The two Christmas ones were redrawn stud by stud the same
  day, with new kinds `hat` (7×3, a brim and crown printed with a red band) and `star` (3×3, five points), both
  `ledge:false` because they sit on top of something narrower. They have new names because an app that has "Snowman"
  or "Christmas tree" built in would use its own old model; the old two stay in `SAMPLES` as `hidden` for saved builds.
- **28 Dec, 4 Jan and 11 Jan (Steff, 9 Dec 2026):** Party hat and its pom-pom (New Year), Cocoa and marshmallows, and
  Lighthouse and its lamp, each drawn stud by stud with a new special piece of its own outline: `pompom` (3x3, a fluffy
  ball on the hat's tip, printed with sparkles), `cloud` (7x2, white marshmallows with puffs of different heights, resting
  on the cocoa) and `lamp` (3x2, square glass with a domed top, printed glowing, in the black lamp room). All three use
  `clear`, `back:'keep'` and `ledge:false`. They reach the app with 1.1.15 (Steff: release it once 1.1.14 is approved, so
  it's live before 28 Dec); older apps build them from ordinary bricks. The Curled-up pup is `hidden`; the Hot-air
  balloon and the Striped lighthouse lost their Weekly dates and stay as Trail levels. A dark colour on a night-sky
  background counts as background and is never built: the lighthouse's black lamp room vanished on `#0B1026`, so it
  has a dusk-blue sky.
- **Parallel Weeklies (Steff, 10 Nov):** one model per week carries the special piece. An app that doesn't know the kind
  (1.1.1) drops it and builds the same picture from ordinary bricks, so 1.1.1 players get a plain version automatically
  (checked in build 213's code). Draw the piece in the picture so the plain build still shows it. From 30 Nov every
  Weekly has a special piece; each needs its kind designed and approved by Steff.
  Prints/special pieces show in solo builds; rooms, Blitz and Pass the Puzzle not yet tested with them.
- **What a Weekly can change in the app without a release** (checked against build 213): the picture as PNG, `ws`
  settings, name, theme and `beat`, and a `special` only of a kind the app knows (just `dial` in 1.1.1). Ordinary bricks
  go up to 2×4, one layer tall. A new special kind waits for an app release (Steff: redesign the Weeklies in 1.1.2). A
  name the app already has built in uses its built-in model, so a reworked Weekly needs a new name to reach the app.
- **Steps go bottom-up by layer**, so whatever is alone at the top of the picture goes on last: a "wow" finish without a
  special piece. `studSheet(rows, colours)` draws a picture stud by stud; with `ws.size` = the number of rows the model
  comes out exactly as drawn ("Bloppit and the red brick", 16 Nov).

## Testing

- Fast tests: `node --test tests/math.test.mjs tests/server.test.mjs tests/release.test.mjs` (seconds). Run them always.
- Browser tests: `PLAYWRIGHT_CHROMIUM=<chrome> PLAYWRIGHT_ARGS="--use-gl=angle --use-angle=swiftshader
  --enable-unsafe-swiftshader --ignore-gpu-blocklist" node --test --test-concurrency=1 tests/browser.test.mjs`.
  - In the Claude cloud sandbox Chromium is at `/opt/pw-browsers/chromium-1243/real/chrome-linux64/chrome` (older
    sessions: `/usr/bin/google-chrome`). Don't run `playwright install`.
  - **The full suite (~90 tests) overloads the sandbox** (it left 90 Chrome processes and a load average of 35). Run
    only the relevant tests with `--test-name-pattern="Weekly|Library|Blitz|…"`. GitHub Actions runs everything on
    every push and pull request (`.github/workflows/tests.yml`): the fast tests, the full browser suite, and a check
    that `public/weekly` matches `WEEKLY_PLAN` (`tests/weekly-check.mjs`). **The repository must stay public** (18 Dec
    2026): Steff made it private for an hour, and GitHub then refused every Actions job ("recent account payments have
    failed"), including the job that starts the Codemagic app builds; his Bermuda cards are declined by GitHub billing
    and PayPal wasn't offered, so it went public again. Public repositories get Actions free and unlimited. CI uses the runner's Google Chrome: Playwright's own Chromium can't
    play the .mp4 films, and with it nearly every browser test failed. Results show as a ✓/✗ next to each commit
    on GitHub (the sandbox's proxy blocks the Actions API; the commit's check-runs are readable with `gh api`).
  - The workflow runs on `ubuntu-24.04`, pinned: on `ubuntu-latest` (26.04 from 10 Nov 2026) Playwright can't install
    its Chromium, so the Weekly data check failed.
  - Each browser test starts its own browser (`beforeEach`). With one shared browser, a browser that stopped answering
    on GitHub's machine made every later test time out, so no run had passed (fixed 10 Nov).
  - The tests use port 8799. Stop any dev server you started on 8799 first, or use another port for your own server.
  - A test that "sometimes fails" is worth a real look before rerunning it. "the Weekly: a brick of the wrong colour…"
    looked flaky for two days; it was a real bug (the game said Go! three seconds before you could place). Fixed 9 Nov.
- **Four tests that passed and failed on the same code (fixed 11 Nov)**; none was a bug in the game, all were the test
  guessing a time or reading something stale. The patterns to avoid: (1) a fixed sleep before checking that something
  has gone or arrived: the film's layer is removed by a timer that ran up to 5 s late on a busy machine, and the Weekly
  board comes from the server, so wait with `waitForFunction`; (2) reading a value that is still on the page from
  before: a second room in one test read the last room's (hidden) code, so the guest knocked on the old room:
  `tMakeRoom` now waits for a new code; (3) checking a random animation at one instant: Bloppit's blink takes 1/6 s
  every 3 to 6 s, so "eyes open after 30 s" failed about one run in eight: `bloppitLids` now lets a blink finish first.
  They hid a real failure on 11 Nov (shared drawings), so a red run on GitHub must be read, not waved through.
- **QC: no text is cut off** (Steff, 21 Nov 2026: "add a QC check for incomplete text boxes"). Three browser tests (a
  phone 390, a small phone 360, a computer 1280) walk the main screens and dialogs (`clipWalk` in `browser.test.mjs`) and
  run `tests/clipscan.js` on each: it fails on text shortened with "…", cut by a box that hides overflow (tight line
  heights clip the tails of g, p, y: give one-line labels `line-height` 1.25 or more), clamped to fewer lines, running
  off the side of the screen, or hidden behind something solid stacked on top (it briefly makes everything respond to
  taps so hit-testing follows what's painted). Text in a box that scrolls doesn't count, nor the arrows at the ends of a row that scrolls sideways (the parts box's
  sort buttons, `overOk`). Approved exceptions: the top tab row (it scrolls, with arrows) and a phone's folded build
  message (a tap opens it). The full local run takes about an hour here; the story-beats test once timed out late in it
  (98 s) and passed alone and on GitHub: a slow sandbox, not the game. **When a new screen
  or dialog is added, add a step for it to `clipWalk`.** Prefer letting text wrap over "…" or line clamps; island
  labels keep clear of the map's buttons and cards and hide rather than sit half under one.
- **"Real hands" test** builds Big Ben with clicks only (parts box, Take, Rotate, click the spot), like a child. It found
  that the last bricks sat under the tool buttons; `playFit()` now shifts the camera so the model stays clear of them.
  Hooks that place bricks for you prove less: prefer real clicks for anything about the build controls.
- After a build, the "Ta-da! The real …" picture shows for about 4.5 s before the finish card (a tap skips ahead);
  tests must wait for the card (`waitForFunction`), not sleep a fixed time.
- Your own checks: start `PORT=8799 node tests/devserver.mjs` and drive it with Playwright. The sandbox can't reach the
  CDNs: route `three.min.js`, `OrbitControls.js`, `BufferGeometryUtils.js` to `node_modules/three/…` and stub Google
  Fonts (see `tests/browser.test.mjs` `open()`, or `tests/weekly-export.mjs`). Install a fake clock with
  `page.clock.install({time})` to test a given week.
- URL switches: `nosplash=1` (skip launch screen), `welcome=0` (skip the first-visit welcome), `films=0` (skip films),
  `lite3d=1` (light 3D for machines without a GPU), `island3d=0`, `weekly=next|YYYY-MM-DD` (Weekly preview).
- Test hooks on `window`: `bloppitPlaceRight()` (place the next brick correctly, like a tap; Weekly builds hide the
  "Place one for me" button), `bloppitHold(k)` / `bloppitSel()` (put a brick of the step in hand / read it), `bloppitSpot()` (screen x,y of where
  the brick in hand goes, for real clicks), `bloppitLevels.lib()` (Library list), `bloppitWeeklyPlan()`, `bloppitWeeklyExport(w)`,
  `bloppitWorld`, `bloppitPup`, and more (`grep -o "window\.bloppit[A-Za-z]*"`). The game's functions are otherwise
  not global.
- Seed a returning player: `localStorage['bloppit-world-v1'] = {"arrived":1,"pupAsked":true,"pupName":2,"builds":{},
  "log":[],"decor":[]}`.

## Product decisions to respect

- **Names and spelling**: "Bloppit: World of Bricks" everywhere (from 1.1); "Bloppit" alone under the app icon.
  Subtitle "Build it. Grow your world."; sign-off "Brick. Build. Bloppit." (end cards, videos). "Maths", never "Math"
  (the 7 Nov 2026 consistency sweep; Steff confirmed 9 Nov). lufu is always lowercase. Species are lowercase ("Swoop
  the longtail", "Nora the night heron"); names keep capitals. "Nora's Brain Trail", never "The Nora's". Growing counts
  are "60+" (library models), never an exact count. Galaxy Blocks are a 2-stud stackable block in galaxy colours, never
  "gold bricks". Title Case for parts, characters and tile names ("Moonstone Isle,
  Part 5: The Moon Gate"). **"Chapter" is only the big story** (Steff, 10 Dec 2026): Chapter 1 is Bloppitopia, finishing with
  Moonstone Isle's ten **Parts** ("Part 1: The Rowboat" … "Part 10: The Galaxy Ship"); Chapter 2 is lufu's world.
  Moonstone's builds were called chapters until then, which clashed ("Moonstone Isle, Chapter 2" vs "Chapter 2"). "Crew" (not Tribe). "Player Unique ID" for the anonymous server identity; bringing a
  player to another device is a **link** (both devices play as the same player), not a transfer or copy.
- **Brand look**: the three bricks are World = yellow #F4BC22 with dark text #142022, of = white with blue #0369BD text,
  Bricks = red #D62F2A. Brand blue #0369BD; wordmark and headings in Lilita One. "World of Bricks" shows only on the
  website's front page and the game's home page, not deeper pages. Bloppit always holds the red 2-stud brick; outside
  gameplay use the signature Bloppit picture. Audience wording: "enthusiastic brick builders", not "for kids"; Steff's "for kids and grown-ups who love
  bricks" (front page) is fine.
- **Launch screen**: winking Bloppit plus the "Bloppit" voice, on the website and the app. From 30 Nov 2026 only Steff's youngest
  says it (his own recording, cleaned and matched in loudness; his "-pit!" lands at the same moment as the old one); before, both boys, mixed 50:50.
  While Bloppit winks, "for Elmar" writes itself in white handwriting in the bottom right (`.sp-for`, an SVG of two pen strokes
  drawn by Claude, animated 0.5 to 1.65 s; shown in full with reduced motion). Approved by Steff 30 Nov 2026.
  **Longer, and the bricks snap on (Steff, 27 Dec 2026):** the launch screen stays about 3.2 s (it was 1.9 s; a tap still
  skips it), and World, of, Bricks drop in one at a time at 1.0, 1.45 and 1.9 s, each squashing as it lands (`sp-snap`).
  Each brick lands with a small click (`sfx.click`: the brick click without its note, at 1.2, 1.65 and 2.1 s), only when
  the sound is on and already awake: on the website a browser keeps sound asleep until the first tap, so the clicks are
  mostly heard in the app (not checked on a real iPhone from the sandbox). With reduced motion it is still 0.5 s with
  everything shown and no clicks.
  **It starts when the game has started up (Steff, 30 Dec 2026: "only a blue box, then the three letters dropping, then a
  quick fill of the blue box with Bloppit, a millisecond of for Elmar, then the game"):** the page was busy for the launch
  screen's first seconds (starting the game, then drawing the Library's pictures, the home page's 3D Bloppitopia, a save
  and the 3D friends), and while it is busy it can't draw the wink or the handwriting; only the bricks moved, because the
  graphics card moves those. It was already so on 27 Dec; the longer launch screen made it show. Now the launch screen
  arrives standing still (`.splash.wait`) with Bloppit and his name already there and "Loading..." where the bricks will
  land (`.sp-load`; Steff chose this over plain blue; its dots pulse by opacity only, which the graphics card does while the
  page is busy; Bloppit no longer pops in), the main script's last block calls `bloppitSplashGo` (the start time
  `BLOPPIT_SPLASH`, the voice and every timer count from there; after 1.5 s it starts anyway), and the heavy drawing
  waits until the last brick has landed (`splashLater`, `splashWait`: the home picture at 2.3 s, the Library after the
  launch screen has gone, the save and `ch3Warm` likewise; a tap on the launch screen runs them at once). **Put no heavy
  work in the first 2.3 s after start-up**; `.mania/splash-check.mjs` lists what kept the page busy.
- **About us** is Steff's own text: light edits only.
- **Bloppit is made for Steff's youngest son** (Steff, 30 Nov 2026: he is making a separate game for his older son). Public
  text says "a dad for his youngest son" (front page, About us, press release headline and quote), never "two boys", and
  that Bloppit was inspired by his son's much-loved plush otter. The son is not named in public text, with one exception Steff chose on 30 Nov 2026: "for Elmar" on the launch screen. The launch voice is
  his alone from 30 Nov 2026 too.
- **Website text runs the full width of its box** (Steff, 17 Nov 2026: the 76-character reading width of 9 Nov left the
  right side of the cards looking empty). Don't add a `max-width` to text inside a card.
- **Contractions** (it's, don't, can't): the game and website use them for a friendly tone with kids, which Steff
  accepts though he doesn't like them himself (9 Nov). The privacy policy and the classroom activity page stay more formal.
- **Characters**: Bloppit the otter (Home Island, the main character; "Let's bloppit!"), the Pup (the player's otter, named
  and coloured before sailing to Bloppitopia), Tiny the tree frog (Frog Forest, Frog Trail), Nora the night heron
  (Brainpeak, Brain Trail; Maths by US grade, from the age the player gives), Pippa the penguin (Flipper Beach, mirror
  puzzles, message in a bottle; once Sunshine/Sunrise Shores), Swoop the longtail (Blitz Bay; the only longtail), Bibi
  the lion cub (Brickyard Cove, the Weekly and Build Anything; once Lemmie), lufu (Moonstone Isle, silent until the
  finale; bigger, in a separate mythical place, central to Chapter 2 but never a playable character). Characters are drawn "living" 2D puppets in game.
  Steff draws/approves all character art; don't invent new characters or redraw existing ones.
- **Colour discipline** (7 Nov 2026): each character has one colour everywhere. Red = main action + Bloppitopia;
  yellow = Pippa + stars only; one purple for Together; teal = Quick Play only; pink = Crews. Drawn icons, not emoji, in the game UI. Brick-shaped
  menu cards, pill buttons. A card's studs are its own colour.
- **Online-only** (no kits, physical products or "build it for real"). Child-directed under COPPA: **no chat, no
  voice, no strangers talking to kids**; rooms are code-only; Crews need approval. Anonymous: names stay on the device
  (one exception, approved 15 Nov 2026: a link code carries them for its 72 hours, see Gotchas); the server only knows the Player Unique ID. Cosmetics are earned, never sold. No marketing aimed at Bermuda and no tie-ins with Bermuda schools (Steff's career and his boys' schools; US schools are fine and were part of the original US plan, clarified 17 Dec 2026); Bermuda as part of the
  creation story (About us, the website) is welcome (Steff, 9 Nov).
- **Not in the App Store Kids category** (4+). Links out of the app go through the grown-ups gate (our choice).
- **Music** only in Bloppitopia; gameplay is silent apart from sound effects. The launch screen plays the "Bloppit"
  voice (Steff's youngest).
- **Chapter 2 character note (Steff, 21 Nov 2026):** Bugsy the Ladybug, whose unique puzzle is spot the difference. Not
  yet placed against the earlier "one new character" plan (the Boston lobster, mend builds); see the Project doc
  `claude/chapter-2-draft-vision-2026-11-12.md`, section 4. Story design only, nothing in the game yet.
- Story: Bloppitopia is Chapter 1 and ends with the pup and lufu finding each other (films 12–22, all eight sail to
  lufu's world). Chapter 2 is "Bloppit builds lufu's world"; lufu stays mythical, never more than Bloppit. A closed
  story: Chapter 1 ends after Moonstone Isle's 10 chapters, then lufu's world (enchanted, the galaxy ship beached, torch
  coral, free builds, Chapter 2 "coming soon").
- **Menus**: Bloppitopia is the hero. The game's home page has two clear actions, Quick Play and Bloppitopia, plus Bibi's Weekly Bloppit; "Play
  Bloppit" on the website goes to /game/. The top tabs follow the home page's order, Quick Play first. After a build or
  race the main button goes back to Bloppitopia (or the island). On an island, Play = that island's next play; a
  finished island offers "Play anyway" or going back. The build page outside Bloppitopia keeps every option and a
  difficulty slider; each Solo tile (Pippa's too) offers "Play on <island> in Bloppitopia" or "Just Play", and says when
  the island option isn't available. Quick Play on a Solo tile plays that island's own puzzles in any order and keeps
  nothing; Pippa's too (her Flipper Beach puzzles, all open; the tide only applies on the island). The separate
  "any-time" mirror set (`FLIP_LEVELS`, trail `flip`) is no longer offered (Steff, 10 Nov 2026: same rules as the others).
- **A new player who starts somewhere other than "Start here"** (Steff, 16 and 17 Nov 2026, for 1.1.5): the order is
  always otter, arrival film, Home Island, then what was earned. Until a player has sailed (`preSail()`: never arrived,
  on a device with the 3D island) nothing in Bloppitopia counts as found: the menu shows "Start here" in Bloppitopia's
  place (no tile, no island count, no My films), and no otter card pops up on the menu. A finish card for such a player
  (`finishNew()`) has "Done" as its main button, which goes to the menu; the Weekly and Build Anything card then offers
  "Go to Bloppitopia" and the Weekly card, with no second Done. "Start here" or "Go to Bloppitopia" gives the otter card
  of the trip, the arrival film, and a landing exactly as on any first visit: "This is your home", Build our first home.
  **A build finished before sailing never counts on the island** (Steff, 18 Nov 2026, after the 17 Nov version showed
  the hut as built, played Bibi's film and opened Brickyard Cove on landing): it is marked `pre:1` in `worldFinish` and
  keeps its stars and its Weekly record, but `onIsle`/`isleLog` leave it out of every island count (`worldCount`, the
  home stages, `isleCount`, the models on stands, story beats, the credits roll). Built again after sailing, it counts
  from then. The mark survives saving and linking; when two copies of a build disagree, the one without it wins (the
  game's `worldMerge` and the server's `pup/logic.mjs`). Brickyard Cove rises with the next Weekly or Build Anything
  build. Players who have sailed keep the island as the main action. Tried and dropped: "Back to the menu" as the label
  and meeting the otter on the menu after Done (17 Nov), and letting what was built before sailing rise after the
  landing (17 Nov; dropped 18 Nov). Reaches the app with 1.1.6 (1.1.5, in review, still has the 17 Nov version).
- **Who's building? and one age list** (Steff, 18 Nov 2026, for 1.1.6): on the first trip, before the otter card, a
  card asks the player's own name and age, with Skip (`whoBuildAsk`, once per player: `whoAsked`; not shown to a player
  who already has a name of their own and an age; `?who=0` switches it off and the browser tests add it). The otter card
  no longer asks the age. Every age list is 5 to 13+ (`AGES`, `ageLabel`, `ageButtons`: the player form had 4 to 15+,
  the otter card and Nora 5 to 13+); age only sets Nora's maths and 13+ is the top grade all year (`gradeFor`). An
  older stored 4, 14 or 15 shows as 5 or 13+. Names stay on the device.
- **"How it works" guides (Steff, 15 Nov 2026)**: four pictures with a line each (`INTROS`, `introShow`). "How Blitz
  works" opens once per player before their first race against Swoop (then the race starts); "How mirror puzzles work"
  opens before Pippa's first brick of their first mirror puzzle. A player who has raced or mirrored before is not
  shown it. They stay reachable: a button on the Blitz page's Race Swoop card, on the Blitz Bay race card, and on
  Pippa's page. `?intros=0` switches them off (the browser tests add it; a test about a guide passes `intros=1`).
  No recorded video: Steff said the picture guide is fine (15 Nov 2026).
- **Pippa's words** (`PIPPA_SAYS`): short, the thing to do first. Pippa says "Watch me!" while she builds; Bloppit
  coaches your turn, only for the first 2 rounds of a mirror puzzle (Steff, 10 Dec 2026; it used to be Pippa's "Copy me!"
  every round): "Copy Pippa! Do what she just did, on your side of the mirror line." From round 3 a short "Your turn:
  mirror Pippa's bricks." (`copyRound`, `copySays`). The mirror line is a solid blue strip with posts and a rail, the table says
  PIPPA on her side and YOU on yours, and her bricks still to copy glow yellow on the table (`mirrorGlowSync`), not
  only in the booklet.
- **Never block the build screen** (Steff, 15 Nov 2026, said twice: "don't ever block the build screen"). The turn row
  ("Your turn!" / "Swoop's turn", the clock and Done) is a row of its own between the build and the hand, not a banner
  over the bricks; on a phone no message shows over the build during Swoop's turn (he stood on top of it, and it only
  repeated the turn row); no Skip button over the build while Swoop finishes (the scoreboard keeps its "Skip to the
  end" once you have won). Still over the bottom edge of the build on a phone: the message and Bloppit on your own
  turn (the camera frames the model above them) and the tool buttons along the top. Put nothing new over the build.
- **No getting bricks ready on Swoop's turn** (Steff, 10 Dec 2026): in a race against Swoop the parts box is shut while he
  builds (`swoopTurn()`: the button is disabled, P does nothing, an open box goes back to the build, `takeToHand` refuses);
  the turn row says "He's choosing. You're next." Races with friends still let you get bricks ready on their turn.
- **Races against Swoop: an even number of bricks, and longer first races** (Steff, 15 Nov 2026: a first race of 7
  bricks was one turn each and over). Against Swoop the counts are 10 10 10 12 14 14 16 · 12 16 18 18 18 20 22 · 16 18
  26 28 30 · 40 (the Grand Prix). The seven Warm-up races were made bigger (`sizeWas` keeps the old size, so a race won
  before stands on the island as it was built) and the Cactus moved ahead of the Trophy. An odd puzzle is evened up by
  cutting one brick in two (`S.even` in `buildModel`), **only for a race against Swoop on this device**: a puzzle
  shared with a friend (room, challenge, Pass the Puzzle) is built as before, because an older app would otherwise
  build one brick fewer and the race would break. `mpUseModel` clears `S.even`; keep it that way.
- **Phones (build area 760px wide or less)**: the camera frames the build above the message and Bloppit (`bottomCover`
  in `playFit`); Bloppit's words are hidden (his reactions stay; a "Play next" bubble still
  shows); a long message (over 60 characters) folds to one line after 4.5 s, and a tap on the folded line opens it in full again (21 Nov 2026). So put the thing to do first and keep start messages short: a Trail level starts "🐸 Open the parts box to build the Heart!" (the level and name are in the bar above). Mirror puzzles frame both halves. Home Island's label on the island map looks like the other labels: same size, same dark colour (Steff, 21 Nov 2026; it used to be bigger and red).
- **iPhone Duo** (Apple's foldable, Oct 2026; checked 19 Nov 2026): an app built with Xcode 26 shows letterboxed on the open screen (Apple's compatibility modes); only an Xcode 27.1+ build fills it, hence 1.1.7. Ideas for later (Steff saw them 19 Nov): the fold as Pippa's mirror line, and a laptop pose with the build on the upright half; both need a small native plugin, since the web fold APIs are experimental. folded 466 x 678 points (outer 1398 x 2034 px),
  open 890 x 626 (inner 2670 x 1878 px, wider than tall), both at 3x. The same app runs on it. Open, the build page puts
  the booklet beside the build (the "phones held sideways" rule now also covers 700 to 900 wide screens at 4:3 or wider);
  folded and open upright it stacks as on a phone. Folding mid-build keeps the brick in hand. A browser test covers all
  three sizes.
- **Back (Steff, 22 Nov 2026: "a full back button test")**: one rule on the website (browser Back) and in the app
  (Android's back button, `appBack`): an open card closes first (on the website each card gets a history step of its
  own, by wrapping `showModal`; a card closed by its own button takes its step back, or hands it to the page it opens,
  `cardBackT`; a card opened again while already open gets no second step, and a close only steps back over a card's own step, or it once went back twice, off the page); a finish card takes its way out (a Trail level's → Level map, the others → Done); otherwise Back goes to
  the page you came from (`navGo`; the app keeps the same steps in `appNav`), skipping a finished build; a crew's own
  page is a step (`#crew`), so a crew → Your Crews → the page before; in a room with friends the first Back says "Press
  Back again to leave the room" and the second leaves. Before this, Back from Your Crews, a crew or an open card left
  Bloppit on the website, and in the app every page went straight to the menu. Two browser tests ("Back on the
  website…", "Back in the app…") walk the journeys; the in-game ‹ buttons go to the page above.
- **The end of Chapter 1 (Steff, 6 Dec 2026):** the home tile says "Chapter 1 complete · lufu's world" once Moonstone
  is complete; in lufu's world the Galaxy Ship's label is a plain label (the Sail button does the sailing, one per world)
  and Bloppitopia's progress bar is hidden. The last card ("The end of Chapter 1.") sends Steff a note through the Netlify
  form `the-end` the first time it shows for a player (`endPing`, `bloppit-end-sent` per player: date, app or website,
  builds, bricks, days of building, otter level; never a name), and has "Grown-ups: send me a comment or idea" (in Steff's voice: "Send me a note", "I read every one. Steff")
  (`noteOpen`): the grown-ups gate on the website too (`gate.ask(why, true)`), then a box posted to the form `feedback`.
  Both forms are defined in `public/forms.html` (Netlify finds them at deploy; the game posts there, the app with
  `no-cors`). Netlify emails each submission to the addresses set in the site's form notifications (Steff's job). Not
  from the test server unless `window.bloppitFormTest`. The privacy policy says both (6 Dec 2026).
- **Story moments on the island (Steff, 7 Dec 2026):** the friend who walked over to Home Island every 5th build to talk
  about it is gone ("feels out of place"). The lavender light past the mist (every 10 builds until Moonstone Isle opens,
  up to 8 times, `BEAT_LIGHT`) stays until the child taps the red "‹ Back" where Play next sits (`.is3-back`,
  `ISL3.beatEnd`; leaving the island ends it too); it used to go after about 6 seconds. The halfway and mid-island
  moments still time out by themselves.
  After the mid-island film and its friend's line the camera goes back to where the build began (Steff, 10 Dec 2026):
  Bloppitopia's whole map after Play next there, the island after that island's own Play (`ISL3.playFrom`, read once in
  `isl3Beat`); it used to stay on the island every time.
- **Midway films are framed by their friend (Steff, 10 Dec 2026):** the friend calls you over on the island first ("{pup}!
  Bloppit is helping me down at the pond. Come and see!", `MID[isle].lead`, about 3 s), the film fades in, the friend says
  one line at its key moment (`MID_SAY`, shown like the arrival films' lines), then the closing line (`MID[isle].line`,
  rewritten the same day to match what each film shows). Friends' speech bubbles on the island sit above the HUD
  (`.is3-say` z-index), or the Customise button covered them.
- **Camera flights ignore the current view's zoom limits** (7 Dec 2026): `isl3FlyTo` widens `minDistance`/`maxDistance`
  to fit its distance and `isl3FlyHome` puts the whole map's back. Before, once the whole map had been chosen (its
  limit keeps you at 55% of its distance), every after-build reveal flew to the new piece and sprang straight back out,
  so the piece appeared while the camera showed all of Bloppitopia. `.is3-views[hidden]` needs its own `display:none`
  (its `display:flex` beat the attribute, so the view swiper showed through reveals).
- **My films**: an island's arrival film is listed once the island is found, even if it played on setting off.
- **Decorate has no Moonstone Isle set** (Steff, 10 Dec 2026): the Moon lamp and Star crystal carry `gone:1` in `DECOR`,
  so they're not on sale, not given as a Weekly gift and not counted in "Decorations x of y"; one already bought stays on
  its island.
- **What you're building, first (Steff, 11 Dec 2026):** before a build starts a card shows the picture and the finished
  model side by side ("Let's build Heart!", the brick count, Let's build!), because builds started from a name and the
  child didn't know what it was without opening the booklet (`previewMaybe`, `previewShow`, `previewPics`; the model
  picture is rendered once by `finishedShot` with its own small renderer, booklet side markers hidden). Once per model
  (`previewFor`). Races against Swoop show the two pictures on their Ready card; the Weekly gets the card before it
  starts. Not in games with friends, Pass the Puzzle, the Mega Build, the first welcome build or a build already begun.
  It sits under a film (z-index 55 vs 60), so a film that opens a build plays first. `?preview=0` switches it off; the
  browser tests add it. **Bloppitopia's goal line:** the small bar beside "1 more …" is hidden when the goal is one build
  away (it always sat at an empty sliver); it shows when there's progress to see.
- **The 3D pup's outfits take their colour (Steff, 12 Dec 2026):** the wardrobe's colour buttons used to change nothing on
  the 3D pup (only its brick was coloured; the GLB outfits kept their built-in colours). `Model3Ctl.tintWear` now colours
  each piece's main fabric (its largest `Pup_Wardrobe_mint|blue|navy|brown` material) in the picked colour and its other
  coloured parts a darker shade; cream, gold and lenses stay, like the drawn outfits. `window.bloppitWearSnap(id,ci,wear)`
  pictures a pup in an outfit for checks.
- **Light bricks have a thin grey outline (Steff, 13 Dec 2026: "the white on white doesn't work", the snowman Weekly's white
  bricks ran together on the white build area):** white, pale yellow, yellowish green and light nougat bricks (`LIGHT_C`,
  brightness over 215) get grey edges (`lightEdgeMat`, `withLine`) in the build, the booklet (`lineGroup`) and the
  finished picture. Other colours have none; the current step keeps its yellow edges.
- **Winter Wonderland (Steff, 11 Dec 2026):** on by itself from 1 Dec to 6 Jan (`winterOn()`, `WINTER`, class `winter` on
  `<html>`); `?winter=1|0` forces it; a grown-up can switch it off (Grown-ups corner, `bloppit-winter-off`). Bloppitopia's
  grass turns to snow (`WINTER_COL` in `m3`), trees and roofs get snow caps, Home Island's fountain freezes with a Christmas
  tree in it (`winterFountain3`), fairy lights round the plaza, ice floes and falling snow (`winter3`, `snowStep3`). Every
  friend wears a Christmas hat: 3D on the GLB head node (`HAT3`, `hat3On`), drawn on the 2D puppets (`santaHat`, `hatSpot`).
  The pup earns a "Christmas hat" (`santa`, `winter:1`) with any build from 1 Dec to 6 Jan (`winterBuilt`). Light snow
  falls on the launch screen and home page only (`snowOverlay`, never over a build) and on the website's front page;
  none with reduced motion. The browser tests open with `winter=0`. Reached the app with the release after 1.1.16.
- **Play now on an island's page (Steff, 24 Nov 2026):** under the character banner of Tiny's and Nora's Trails, Pippa's
  puzzles, Blitz with Swoop and Build Anything, a red "Play now" starts that island's next build, the same one its Play
  button in Bloppitopia starts (`heroPlaySync`, `HERO_ISLE`, `isleNext`). Hidden when nothing is ready (Pippa's next
  puzzle still out at sea), in Race a Friend, and during a game with friends.
- **The islands glow in the sea (Steff, 24 Nov 2026):** each found island has a soft halo in its friend's colour
  (`ISLE_GLOW`, `isleGlow3`): Frog Forest green, Brainpeak blue, Flipper Beach yellow, Blitz Bay blue,
  Brickyard Cove orange, Moonstone Isle lavender. Nora's navy and Swoop's blue are lifted so they show on the blue sea
  (Swoop's is still the faintest by day). Islands in the mist don't glow, and nor does Home Island (Steff took its red out the same day). Softer at night (`isl3Tod`).
- **Special pieces on the island (24 Nov 2026):** the island's copy of a model (`bloppit-shapes-v1`) keeps a special
  piece's kind, height and print in `s`, marked `v:2`; `model3` draws it with `pieceGeo` and `printMesh`. Before, the
  turkey's tail stood on its stand as a flat brown brick. A copy saved before then of a game model with a special piece
  is built again in idle moments (`isl3ShapesLater`). A player's own photo or drawing has no special piece.
- **Blitz**: a "Let's go" before the clock starts; a wrong brick adds 1 second; the race-o-meter. In Bloppitopia, a clear
  next race that gets harder; the Grand Prix counts in the counter (race x of 20). Targets for a child: Warm-up won almost
  always, Steady about 75%, Full throttle 50%, Grand Prix 40%. In Pippa's boss level the Pup still mirrors Pippa.
- **The Weekly has no 3-2-1** (Steff, 19 Nov 2026): it has no clock, so building starts at once with "Take your time…". The
  countdown stays for races against Swoop and timed builds.
  **The Weekly's bar above the build is one slim row** (Steff, 22 Nov 2026: the tile was too big on a phone): Bibi and
  the name on the left, "Build it clean / 3 of 26 placed" on the right, no player chip (`.mpbar.solo-calm`). It saves
  about 75px of build on a phone.
  **Done on a finished Weekly's card goes to the home page** (Steff, 30 Nov 2026), where the Weekly tile says done; it used to
  stay on the Weekly page.
  **A half-built Weekly stays a Weekly (21 Nov 2026):** tapping a Trail tab mid-Weekly used to open the Blitz page and
  call it a race ("Back to the race", a running clock). Now it goes back to the Weekly page (`mpHomeTab`, `weeklyOn()`),
  which offers "Back to the build" and "Start again" and says how many bricks are placed; the bar shows Bibi, not ⏱,
  and no clock beside the player; if the race page ever shows it, it says "No clock" and "Stop building".
- **Crews (19 Nov 2026)**: "Tribe" was added to the third name list (append only, in the game and in `group/logic.mjs`; the
  server sends the name as words, so older apps show it). Share sends the crew's name and `bloppit.com/join/CODE`, which
  opens the crew's join page (a 6-character `?code=` goes through `joinSixCode`: a challenge or a crew). Make the crew is
  disabled while it runs, and the server gives back the same crew when an identical one was made by the same player in
  the last 10 minutes (Steff had two after one tap on a slow connection). `pupSync` called while a sync is running now
  waits for it (it used to return at once, with no Player Unique ID yet).
  Ten Mega Builds from 19 Nov 2026 (six added: Castle, Pirate Ship, Coral Reef, Steam Train, Treehouse, Volcano
  Island; drawn in `design/mega-builds/`); `PUZZLE_COUNT` in `group/logic.mjs` matches. An older app shows a crew on a
  new one with the Harbour picture.
  A player can leave a crew on its own page ("Leave this crew", tap twice; Steff, 19 Nov 2026); the Grown-ups corner's
  "Take out" stays. The last builder out ends the crew.
  **Pass the Puzzle in a crew (Steff, 19 Nov 2026):** the starter picks the steps in each turn (2 to 10, or "Share it
  evenly"; `chunk` in `pass-start`, older apps send none and get the even share); the message line counts the steps
  left ("3 steps to go, then it passes on"); Done on "Passed on!" goes back to the crew (`trialDialog({crew})`,
  `crewBackTo`), not the Blitz page; anyone in the crew can open it read-only with "See it so far" (`pass.role='look'`:
  `tryPlace` and `autoPlace` refuse). Both versions of Pass the Puzzle say "steps", as the build screen does.
  **Pass the Puzzle: picked builders, several at once (Steff, 21 Nov 2026):** the starter ticks who takes part (every
  other builder ticked by default; `players`, their labels, in `pass-start`; older apps send none and everyone takes
  part). Up to five go round a crew at once (`MAX_OPEN_PASSES`); the server keeps `g.passes` (a crew's one `g.pass` from
  before is read as the first), each with its own model key (`p.mk`; an old one uses `gpass/CODE`), and the last six
  finished. `passes` is the list for the game; `pass` is the one an older app shows (your turn first). Turns go round
  the picked builders in join order; someone who left is skipped. "Your turn in Pass the Puzzle" stays crew news (the
  dot) until you've built.
  **Your Crews opens beside a game on this device (Steff, 29 Dec 2026):** with a half-built Weekly (or a timed build or
  a race against Swoop) waiting, the Your Crews tile opened the Weekly page, because every Together page was sent to the
  game's own page (`renderMpView`, `syncSub`). `crewsFree()` now lets the Crews page through; the Weekly still waits on
  its page. A room with friends still sends Together pages to the room. Starting a crew build ends the waiting game, as before.
  **Preview puzzle (Steff, 24 Dec 2026):** beside the crew's Pass the Puzzle picker a "Preview puzzle" button shows the
  picture and the finished build of the puzzle picked, with its bricks and steps (`puzzlePreview`, `puzzleShot`; any
  button with `data-pz-preview="#selectId"` works). The model is built to one side with `shapeBuild` and drawn in a
  scene of its own, so a build in progress is untouched. Also beside the Team Build picker (`#mpModel`) and the Blitz and Race a Friend picker (`#bzModel`; against Swoop it
  counts the evened-up bricks, as the race does). With no puzzle picked there, the button does nothing.
  **The whole Library in a crew's Pass the Puzzle (Steff, 24 Dec 2026):** the picker lists the nine ready-made puzzles
  and then every released Library model by theme (`l<index>` values, `libPick`, `libPickable`; no brick counts, since
  counting 100+ models would stall the page; Preview puzzle shows them). Models with a special piece are left out. A
  Library pick travels like any puzzle (picture plus settings), so older apps can take their turn.
  **Built together (Steff, 24 Dec 2026):** under Pass the Puzzle the crew page lists every finished one the server still
  has (the newest 12, `KEEP_DONE_PASSES`; it was the last two you were in), for everyone in the crew: name, bricks,
  steps, the day it was finished, who built which steps, and "See the build" (the look-only view). **Score:** each turn
  now sends `lost` (`runLost()`: bricks that needed a hint, Place one or another try) with `pass-start`/`pass-turn`; the
  server keeps `n` and `lost` in the turn's history, and the page shows "x of y bricks right first time" per builder
  and a "Crew score" when every turn has a result. A turn built on an older app has none, so that puzzle shows no crew
  score. Builders are the crew's made-up labels, never names.
  **The crew board stays put (24 Dec 2026):** a post, sticker, report or un-pause redraws the crew's page and used to jump
  to the top (`crewMode` scrolls up); `crewDo` now puts the page back where it was (`CREW_STAY`).
  **Pass the Puzzle with one friend (Race a Friend): the first player picks how many steps they build (Steff, 21 Nov
  2026):** "You build half" (the default) or 2 to 10 steps (`#bzRelayPer`, `relayStart(choice, per)`); the code's `half`
  carries the split, which the server and older apps already took, so an older app finishes from the right step.
  The wording says "Your part is done!" and "built steps 1 to N", not "half".
  **No name box on Team Build (Steff, 21 Nov 2026):** the server gives every player a made-up name and ignored a typed
  one, and your own screen shows the made-up name too, so the box did nothing; it's gone from Make a room and Join, and
  no name is sent to the room server any more. The race name ("Racing as …", Race a Friend) stays: it shows in races
  against Swoop on the device.
  **A bar above a crew build (21 Nov 2026):** Pass the Puzzle and the Mega Build show `#crewBar` (crew pink, above the
  build like the Trail bar, never over it): what it is, whose turn ("Your turn · steps 3 to 6" or "Just looking. It's
  X's turn"), and "‹ Back to the crew" ("‹ Back" on phones), which asks once if steps of this turn aren't passed on.
  Just looking (`body.pass-look`) has no hand, parts box, Hint or Place one.
  **The Crew Mega Build is a real build (Steff, 19 Nov 2026):** the crew's picture (`CREW_PUZZLES`, 28 x 22) becomes a
  brick picture of tiles on a baseplate (`megaPicture`, `megaSettings`: kind `picture`, about 210 to 260 tiles, row by
  row from the top). Anyone in the crew taps Start building / Carry on building (`megaOpen`), carries on where the crew
  left off and builds as long as they like; each tile goes to the server about 2 seconds after it's placed
  (`megaQueue`/`megaSave`, action `mega-add`, and on leaving the build or the page), and the answer brings the other
  builders' tiles in (`megaMerge`; the same tile from two builders counts once). Bricks from other games no longer
  count (the server still takes `contribute` from older apps and ignores it for the Mega Build); a builder's `bricks`
  is now their tiles in this Mega Build. The server keeps `g.mega = {puzzle, n, steps, moves, done, last}` and refuses
  a model of another size (another app version). The last tile finishes it: everyone who helped gets it on their
  island (`p:CODE:mN`, `megaCredit`/`megaCreditFor`), and the maker picks the next one. Existing crews started again
  from zero. The crew picture fills from the top row, as it's built.
- **Play with Friends check and fixes (Steff, 21 Nov 2026, "fix all and go with your proposals"):** the lobby says
  friends tap Together, then Join a Game; the room code fits its badge on a phone; the turn line keeps clear of the
  corner buttons (`--btnw`, measured in `updateMpBar`); a chime and a buzz when it becomes your turn in a game with
  friends; a live race with friends starts with 3-2-1 Go! (the server parks the first `turnStart` 3 s ahead,
  `COUNTDOWN_MS` in `room/logic.mjs`, and refuses a brick before Go; `roomCountdown`, `mpCountingDown`; older apps
  just get "wait for Go!" if they place early); games with friends (rooms, challenges, Pass the Puzzle, crews) keep the
  Together tab during the build (`sectionOf`); **Team Build has no points and no medals** (bricks each, ★ as in every
  build; hint and Place one cost ★ like anywhere); no name to type for Team Build (the otter's name, as in races); the
  name boxes say friends see "a made-up name" (the names are any animal, not otters); codes say "Join a Game in
  Together", not "the Blitz page"; Race a Friend's card puts Race live now first, then Send a challenge, then Pass the
  Puzzle (marked "Not a race"); everyone reads the same finish line; the header says "Get ready…" during a countdown;
  a received challenge scrolls into view; a dot on Play with Friends and Race a Friend when someone raced your
  challenge or finished your passed puzzle (`chNewsCheck`, per player `bloppit-ch-seen-v1`, cleared by the Race page).
- **Steff's name in public text is "Steffin du Preez"** (19 Nov 2026), e.g. the press page.
- **Photo to build** (Build Anything, "Add a photo"; redone 11 Nov 2026 after a 50-photo test): a photo becomes a flat tile
  picture in three sizes, Small (about 135 tiles, the default), Medium (about 250), Big (about 490): the size is a number
  of tiles, so a tall photo and a wide one are the same build. At most 8 flat colours, no speckle (`photoPicture`); a
  "Zoom in" slider and dragging on the photo choose the part to build (`picCrop`); a new photo replaces the last one.
  Before, a default photo was about 1,160 tiles and fewer than half were recognisable. It works for one clear thing on a
  plain background; faces and busy scenes don't come out at a size a child can build, so it's a "try it" extra, not a
  headline feature.
  - **How it travels (don't break this):** rooms, links, Crews and saved builds carry a puzzle as its picture (PNG) plus
    `S`, and every device rebuilds from those. So the photo is first turned into a small flat picture, one square per
    tile (`photoGrid`), and that picture replaces the photo as the puzzle's image, with `S.pw` = its width and `S.psec`
    = tiles per step; the old exact code in `buildPicture` then builds it, as it does a drawing. The photo itself stays
    in `p.orig`, on this device only, for Size and Zoom. The first version (live from 11 Nov, 8:35 am Eastern)
    converted anything that wasn't flagged as a drawing, and the flag isn't sent, so shared and saved drawings were
    rebuilt wrongly. An app from before this (1.1.2 and older) rebuilds a shared photo picture at 24 tiles wide or
    more, so it gets a slightly different picture until the next app release.
- **Launch marketing (Steff, 12 Nov 2026)**: nothing shown to the public mentions lufu; Moonstone Isle appears only in
  its mist (no "Mystery Island" label, a lavender glow is fine). The launch video has music only (no brick sounds).
- **Link previews** (13 Nov 2026): every website page carries the full set (title, description, `og:*`, `twitter:*`); the
  share image is `public/og-bloppit-world-of-bricks.png` (the game page still uses the same picture as `og-image.png`).
  X and others cache a page's card for days: after changing a card, rename the image so it is fetched again, and expect
  an already-posted address to show the old card for a while (a new address, such as `/go/x`, gets a fresh card).
- **How to Play video** (`public/video/how-to-play*.mp4`: website, app, app upright; the app has them built in, so a new
  video reaches app players with the next release). Re-recorded 11 Nov 2026: the first one was filmed in real time in the
  slow test browser, so its game footage showed only about 6 new pictures a second. `tests/howto/` records it frame by
  frame instead (run from that folder): `rec.mjs` plays a first visit on a fake clock, one 1/30 s step and one
  screenshot per video frame (`DSF=1.7 EVERY=1 OUT=x/final node rec.mjs`, about 45 minutes; `FROM=762` fast-forwards to
  a later scene for drafts); `cards.mjs` draws the opening and ending cards with the current logo; `compose.py x/final
  x/out` puts the footage into the phone in the existing video and keeps its captions, Bloppit drawings, fades and
  sound, so the scene timing in `rec.mjs` (video frame numbers) must stay. CSS animations don't follow the fake clock:
  the recorder freezes them and steps them by hand. Copy `x/out/*.mp4` to `public/video/` and remake the `.jpg` posters.
- **Parts box**: each tap adds a brick to your hand, up to what the current booklet page needs; put back one or all (in
  the build and in the box). The first brick gets a suggested spot but can go anywhere.
- **Films** ship inside the app, except the Moonstone feature film, which streams from bloppit.com. Mid-island films use a
  "next film ready" slot; the halfway lines run on their own cadence. Films always play with sound.
- **Together** has two parts, each with its own page: Play with Friends and Your Crews. Crews pick their own puzzle (with
  a suggestion) and name their crew.
- **Business**: iOS 1.0 was a quiet soft launch; 1.1 is the version to market. US launch, no direct marketing in Bermuda. Android through Bloppit LLC (Wyoming), which owns all the Bloppit IP.

## Stars and Galaxy Blocks (redone 9 Nov 2026, Steff): the only two reward numbers

- **Stars are the one thing that grows; XP is gone from the screens.** A build starts with ★ by size: Easy (≤30 bricks)
  5, Medium (31–100) 8, Hard (100+) 10 (`starCap`, `tierOf`). Each brick that needed a hint, a "Place one for me" or
  another try costs one ★, never more than one per brick, never below 2 (`STAR_FLOOR`; `run.trouble`, `troubleAdd`,
  `runLost`). The Trail and Weekly finish cards count the ★ down row by row (`starRows`).
- **Bonus ★** (`STAR_BONUS`): Weekly +3, From Memory +2, Blitz win +1, Pippa's bottle +1 a day, finished island +10,
  whole world +20. All ★ earned = `worldStarsEarned`. A fixed-content perfect run is about 820 ★; it keeps growing after.
- **Otter Level from ★**: Level n at 6·n·(n−1) (L2 12, L5 120, L8 336, L11 660). No otter goes down: builds from before
  `STAR_SWITCH` keep the level their old XP gave (`oldLevel`). Outfits and Pup/Splash/Legend follow the level.
- **Galaxy Blocks = every ★ earned, minus the shop.** Shop prices went ×2.5 (flag 8 … top piece 125). Decorations
  bought before cost the old price (`o.paid` records the price from now on; `OLD_COST` for older ones).
- Records keep `l` (fewest ★ lost; the rating is worked out from `l` and the size, `rateOf`), plus `r` and `s` (out of
  3, for app 1.1). Older records: `r` out of 10 → lost 10−r; only `s` → lost 0/2/4; old Blitz wins lost 0. Merges
  (game `worldMerge` and `pup/logic.mjs`) keep the lowest `l` and the lowest price paid.
- The Weekly board takes `scale:10` and answers `rating` and `stars` (out of 3, for app 1.1). "Clean" is unchanged.
- **Re-builds earn Galaxy Blocks (Steff, 14 Dec 2026).** A model built again earns that run's ★ as Galaxy Blocks; its ★ (and so
  the Otter Level) still only grow when the build beats its best. The extra goes in the build record as `g` (the run's ★
  less any improvement), added by `rebuildBlocks` into `worldStars`; both merges (`worldMerge`, `pup/logic.mjs`) keep the
  larger `g`. The finish strip says "+1 ★ · +5 [block]" or "+5 [block] · Built before · best kept". Before, a re-build at
  its best showed "Galaxy Blocks +0". Bonuses (Weekly +3 and the rest) are still first time only.

## Gotchas

- **The Weekly board needs the Player Unique ID, which is made just after a player's first finished build** (fixed 14 Dec
  2026). A player whose very first build was the Weekly was counted ("2 built it this week") with no row, because the
  result went up 1.5 s before the ID existed, and only the first finish of a week is sent. Now the Weekly finish waits for
  `pupSync()` first, and `weeklyBoardSync` (run when the board shows and after a re-build) sends the action
  `weekly-board`: the row only, never the counts, replacing a row only with a better one (clean first, then ★). It
  remembers what it sent in the week's record (`bd`). So a clean re-build now moves a player up the board too.

- The app bundles its own copy of `public/game`; a fix pushed to `main` reaches App Store players only after the next
  app release. Say so whenever it matters.
- Old links point at `/build/`; it redirects to `/game/`. Some comments and old chats still say `/build`.
- When appending a comment to an existing line, check the code after it didn't end up inside the comment (a
  `// …` swallowed the Rotate button's swap on 8 Nov; nothing noticed until Steff did). Test names aren't proof either:
  the "Rotate turns it" test never pressed Rotate.
- Brick heights: most code assumes 1 layer; tall pieces pass `h` to `brickGeo`/`edgeGeo`. Search all `brickGeo(` calls
  when adding geometry.
- `weeklyPuzzle(week)` is cached (`weeklyCache`); clear it after changing the plan at runtime.
- Model shapes on the island (`bloppit-shapes-v1`) are kept per device, newest 40. A world opened elsewhere rebuilds the
  game's own models in idle moments (`shapeRecipes`, `isl3ShapesLater`); the player's photos/drawings stay picture cards.
- Comments reference `claude/consistency-decisions-2026-11-07.md`: it lives in the claude.ai Project "Bloppit", not the
  repo (see below).
- A link code works once. "It says expired" right after making one usually means it already worked and Link was tapped
  again (15 Nov 2026: the server log showed a 200, then a 404 nine seconds later). The form now empties the box after a
  link and answers the same code with "it worked". To check a report, read the `pup` function's requests with the
  Netlify connector: the app's requests have no "Safari" in the user agent and no referrer.
- **Remove player only takes the player off that device** (Steff's decision, 15 Nov 2026). Until then it deleted the
  server copy too, for every linked device: he removed a linked player in Safari and the app answered "That pup wasn't
  found" to Make a link code. The server copy now goes only with Grown-ups → Delete saved progress (or a family key), or
  after a year unplayed, as the privacy policy says. Make a link code saves the player again from the device if the
  server copy is gone; the server's messages say "player", never "pup". Apps up to 1.1.3 still delete on Remove player.
- **Remove player takes everything of theirs off the device, and the only player can be removed** (Steff, 16 Nov 2026,
  for 1.1.5). The button used to be hidden for the last player only because the code needed someone to switch to.
  Removing the last player starts the device again as on a first visit: a new `p1` "Player 1" with `fresh:1` (so the
  welcome shows), ids counted from 1 again, and everything earlier players left behind cleared. `playerWipe(id)` lists
  every per-player key; **a new key used with `pkey(…)` must be added to it** (a browser test fails otherwise): the
  first player's keys carry no id, so they can only be cleared by name. Until this fix Remove player cleared only the
  scores, the build in progress and the old Daily record, so devices have leftovers (`bloppit-world-v1:p2` and so on)
  from players removed earlier; they are never read (ids are not reused) and go when the last player is removed.
  Kept on purpose: sound and music, the family key, the anonymous usage counters.
- **A linked player used to arrive mixed with whoever was playing** (fixed 15 Nov 2026): `pupApply` joined the incoming
  world with the current player's, so the new player got the current player's builds, stars and otter name (and would
  have saved the mix to the server once played). It now joins only with that player's own world on the device. Same
  fix for the three ways a player arrives (link code, Family Link, family key). A linked player's default name is the
  first unused "Player N". An otter name picked from the list carries with the progress (it is a number).
- **Names travel with a link code** (Steff's idea, approved and live on the website 15 Nov 2026). Making a code sends the player's name and a typed otter name; the server
  keeps them in the code's own record only (`xfer/CODE`, never in the player's record) until the code is used, and
  deletes an unused one with the expired code (daily cleanup, or the first try after 72 hours). The other device uses
  them for the linked player (`linkedAdd`). It changes a promise ("names never leave the device"): the privacy policy
  and the Grown-ups corner say so in the same commit, `mobile/store/listing.md`'s review notes say it from 1.1.4, and a proposed "Name" row for the App
  Store privacy label and Google Play's Data safety is written there; Steff decided against it (16 Nov 2026), the answers stay as they are. A family key carries no names.
- The "living characters: on the island…" browser test failed now and then in a long run (15 Nov 2026, the one failure
  in the full run of 105): Bloppit's word shows for 2 seconds after a tap, and the test took three separate looks,
  which on a busy machine could take longer. It now waits once, inside the page, for the reaction and the word together.
  The same day a real cause of now-and-then failures in the game was fixed: a second 3D character asked for while the
  loader's two files were still arriving found the loader but not its decoder (`ch3Model` now waits for both).
- GitHub's full browser run of the 1.1.4 push failed on one test, "a decided race against Swoop fast-forwards" (15 Nov
  2026): the fast-forward lasts a second or two and the test looked for it from outside every quarter second, so on a
  slow machine it was over before the test looked. The page now notes the moment itself. The next run failed the same
  test differently ("his clock runs about 4 s a second (2.1 s)"): the repair read his clock "one second later", and he
  had finished inside that second. The test now times his clock only over readings taken while he is still building,
  and says so when the fast-forward was too short to time. The game was right both times. `gh run view --repo
  steffindup/building-blox --job <check-run id> --log-failed` reads a failed run's log from the sandbox.
- **A TestFlight upload that fails at "Publishing"** ("Failed to publish App.ipa to App Store Connect") while the .ipa
  built means Apple has approved that version and takes no more builds for it: every build of 15 Nov 2026 failed that
  way until the repo moved from 1.1.3 to 1.1.4. Read a commit's check-runs with
  `gh api repos/steffindup/building-blox/commits/<sha>/check-runs` (that works from the sandbox).
- **The app bundles About us, How it works, FAQ and Privacy** (`mobile/scripts/build-www.mjs`) and stops the build if one
  still points at a website file. On 18 Nov 2026 the new footer link to the Videos page (`/videos/`) matched its
  `/video` test and every app build failed at "Install and package the web app" until the test was made exact
  (`art/`, `video/`). A new website link in those pages can trip it: run `node scripts/build-www.mjs` in `mobile/`.
- **The app build also refuses any `https://cdn.` or `https://fonts.` address in the game's file** (2 Jan 2027): the Buy
  button's Paddle address stopped the TestFlight build at "Install and package the web app". `build-www.mjs` now removes
  it from the app's copy (the app never buys through Paddle). That script can't run in the sandbox (`mobile/node_modules`
  is missing), so after adding any outside address to the game, run its last check by hand and tell Steff it wasn't run.
- **A push to `main` cancels a running TestFlight build, even a push that builds nothing** (19 Nov 2026: a notes-only
  commit pushed two minutes after the iPhone Duo fix cancelled its TestFlight build; `cancel_previous_builds`). Push
  notes with the work, or wait until the build has finished (`gh api …/commits/<sha>/check-runs`).
- **Xcode 27 builds work, but can wait a long time for a machine** (19 Nov 2026). The first check (from the push to
  `xcode-27`) waited about 18 minutes, and because builds run one at a time, the TestFlight build of `main` waited
  behind it until it was cancelled. The second, started by hand at 4:31 pm Bermuda, got a machine after about 40 minutes
  and passed: the app builds on Xcode 27.2 on `mac_mini_m2`. Builds started by hand or on a branch may not show on
  GitHub (this one did, as a check-run on its commit). Never leave one queued ahead of a release.
- **Codemagic can queue for over an hour, and shows nothing until a build starts** (7 Dec 2026): the 1.1.14 release
  pushed at 10:23 am Eastern had no check-run and no email for 70 minutes, then built and submitted in 13 minutes. The
  check-runs appear only once Codemagic picks the push up (their `started_at` is back-dated to the push). Wait; don't
  push the release file a second time, which would queue a second submission.
- **"Could not find the build matching the uploaded version. Timeout reached"** (10 Dec 2026, release 1.1.16): the upload
  worked (build 269 showed in TestFlight as Processing) but Apple hadn't listed it within Codemagic's 10-minute
  find-build wait, so nothing was submitted. The release step now passes `--max-find-build-wait 30`. To retry, push
  `release.json` again as a commit of its own (it must change; a fresh build is uploaded and submitted); no Chrome needed.
- **App Store previews show the app only** (Apple rejected 1.1.16 on 11 Dec 2026 under guideline 2.3.4: the previews were cut
  from the arrival film, "footage other than the app in use"). New ones, `mobile/store/previews/{iphone,ipad}-gameplay.mp4`
  (886x1920 and 1200x1600, 25 s, the launch video's music), are real gameplay filmed frame by frame by `tests/previews/`
  (`prep.mjs` plays a world once and saves it, `film.mjs` films it: map, Frog Forest, parts box, the Duck, stars, the
  island growing). Never put film footage, title cards or a device frame in a preview. **No Chrome needed to put them up**
  (11 Dec 2026): Codemagic's "iOS previews and resubmit" workflow (`ios-store-media`, `mobile/scripts/store-media.mjs`,
  the "Bloppit ASC" key) deletes a version's preview videos, uploads the two files, waits for Apple to process them and,
  with `"resubmit":true`, resubmits the version. It starts when the last commit changes `mobile/store/previews/resubmit.json`
  (commit it alone, like the release file) and refuses a version that is waiting, in review or live.
  **The key arrives as `@file:/path`** (11 Dec 2026, run 2 failed with `ERR_OSSL_ASN1_WRONG_TAG`): Codemagic's
  App Store Connect integration sets `APP_STORE_CONNECT_PRIVATE_KEY` to a reference its own CLI reads, not the key.
  `mobile/scripts/asc-key.mjs` follows `@file:` and `@env:` (tested by `tests/asc-key.test.mjs`); any new script that
  signs with the key must use it.
- **Xcode 27 by April 2027.** Apple's notice on build 230 (ITMS-90725, 18 Nov 2026): from April 2027 uploads must be
  built with the iOS 27 SDK. Done 20 Nov 2026: both iOS workflows pin `xcode: 27.2` ("latest" was landing on overloaded machines).
- **iPhone sound went silent while saying "running"** (Steff, 12 Dec 2026: no music or effects at all, silent switch on or
  off). A switch of `navigator.audioSession.type` (ambient ↔ playback around a film), the app going to the background, or
  Control Center can leave WebKit's AudioContext at `running` with nothing coming out, and `wake()` only resumed contexts
  that weren't running. Now `bloppitAudioType`, an `interrupted` state, focus/visibility and the app's pause/resume set
  `window.bloppitAudioRenew` (iPhone/iPad only, except the type switch), and the next tap's `kick` calls `fresh()`: a new
  context made inside the tap. Not tested on a real iPhone from the sandbox: confirm with Steff in TestFlight.
- **Dark mode: no fixed pale backgrounds behind text** (10 Dec 2026): the game follows the device's dark mode, where text is
  white, so a box with a fixed pale colour (`#FDEEF3`, `#FFF6D6`, `#fff`) hid its words. Steff found the ticked builder in
  Pass the Puzzle's "who takes part" unreadable. Tint from the theme instead: `color-mix(in srgb,var(--c-crew) 14%,var(--page))`.
- Island cards (`islandTip`) are kept inside the screen and scroll inside themselves if taller than it (15 Nov 2026: on a
  phone Mystery Island's card opened below the bottom edge).
- Commits: end with the `Co-Authored-By` / `Claude-Session` lines the session gives you; commit as
  `Claude <noreply@anthropic.com>` (a hook flags other committer emails as Unverified).

## Where else knowledge lives

- The claude.ai Project **"Bloppit"** holds `claude/consistency-decisions-2026-11-07.md` (colours, names, shapes and the
  approved exceptions, in detail), the dated `claude/build-status-*.md` notes and `claude/film-series-bible.md`. A
  session attached to the Project reads them with the Projects tool.

- Steff's Claude project "Bloxie" holds the long history (strategy rounds, character work). Its notes are summarised
  in Claude's memory under the project; chats inside that project can only be read from a session in that project.
- Claude Docs: "Bloppit Strategy v5: Decisions applied" (current strategy), "Bloppit Master Strategy", "Bloppit
  Character Bible", "Bloppit Q4 Working Drafts".
- `README.md` (game systems in detail), `mobile/README.md` (app build), `mobile/store/` (listing, Google Play).
