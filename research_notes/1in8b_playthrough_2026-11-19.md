# 1in8b.life playthrough notes (2026-11-19)

Hands-on review of the web game **1 in 8 Billion (80亿分之1)**, https://1in8b.life, version v0.10.50 beta, played in its 简体中文 build. It follows the lighter review that produced manual rows D17–D21. The aim is to learn lessons, not to copy. Nothing here should be reused as text, characters, art or level content. All examples below are paraphrased.

**Method.** Headless Chromium (Playwright) was used at 1440×900 desktop width and at a 390×844 phone viewport. No personal information was entered and no login or payment was used. Two full lives were played on the "now" world with the "about 30 min" length:

- **Life A (desktop).** Born a boy in rural Tanzania, poorest 20%. Choices leaned caring, safe and pro-school (usually the first option). There were 22 manual choices up to age 36, then automatic choices to the end. He died at 79 of heart disease, with 11 children and 26 grandchildren, working as a security guard.
- **Life B (phone).** Born a boy in rural Uganda, second-poorest 20%. Choices were bold or random: smoked, waited for a better job, took risky offers. There were 22 manual choices up to age 25, then automatic choices to the end. He died at 75 of malaria, with no children, working as a garment-factory worker.

The share dialogs were not opened: the browser session ended before that step, so sharing is described only from the buttons that were seen. Screenshots are in `research_notes/1in8b_screens/` (list at the end).

---

## 1. How the game works (summary)

1. **Home.** A live counter shows babies born since the page opened. Below it are a "today's theme" (World Toilet Day on our visit), a count of players living a life right now, a public feed of shared lives, and a memorial wall. Setup takes three taps: which world (past, now, future, any), how the birthplace is drawn (by births or by population), and life length (about 30, 60 or 90 min). There is an optional "where were you really born" picker, used only for comparisons, and a 略过可怕的情节 (skip frightening scenes) toggle.
2. **Birth record (出生登记).** A passport-style card shows name, place, family wealth quintile, parents' jobs, religion, life expectancy, child-mortality odds and GDP. It includes a side-by-side table: "your (guessed) country vs this child's country". It also lists four strangers "born in the same second", who are then followed through life. Buttons: 分享出生卡 (share birth card) and 开始这一生 (start this life).
3. **Life screen.** Time runs continuously (1 year ≈ 28 s at 1×), with speeds 1×–16×, 快转到下一个抉择 (skip to the next choice), 自动抉择 (auto-choose) and ✎ 写下想法 (write a thought). The desktop layout has three columns:
   - **left:** ID card with a pixel portrait, an MRZ-style machine-readable line, the four stats 健康/幸福/知识/人际关系 (0–100 bars), net worth and income
   - **centre:** a pixel-art scene of home and family, a one-line scene caption, the "this year's focus" chips and the life log (人生纪录, newest first)
   - **right:** family, same-second peers, a life-map grid (1 square = 1 year), a survival curve and a country fact sheet

   On a phone these stack into one column. The stats become a compact 4-bar strip under the scene, and the toolbar shrinks to icons plus "下一个 »".
4. **Choices** come as modal cards of three kinds:
   - 重大抉择 (major choice)
   - 小小的选择 (small choice)
   - 暂停片刻 (pause for a moment): a reflection card with a free-text box and the options "write it down and carry on" or "keep it in my heart and carry on"

   Each choice card has 2–4 numbered options, an optional one-line effect hint, a research citation strip, and "from now on let auto decide". Cards can be minimised (先收起来).
5. **Yearly focus.** From age 6, the player sets where the year's time goes, using chips such as work hard, balance, family and friends, health, self-improvement and hobbies. Each chip shows its stat arrows. There is also a 花钱·投资 (spend and invest) button.
6. **Death.**
   - A black full-screen card shows the age, the place, the cause and the last words. Tap to continue.
   - Then comes a 死亡纪录 (record of death) page: a one-paragraph obituary, the cause of death with its base rate, and "x% of boys born that year in your country outlived you".
   - A fact grid follows: education, last job, partner, children, who saw you off, happiest year, wealth left, adult time by focus.
   - A procedural **"colour of this life"**: a flower with petals pulled toward four word pairs (companionship–work, roots–wind, calm–waves, today–tomorrow). It gives a named hex colour and one of 16 "textures" (archetype names).
   - Then come a 回首 (look back) block, the day's theme moment, a box to leave a message to this person, and the options 再次出生 / 分享这一生 (be born again / share this life).
   - Your own texture only appears after three lives where you made the choices yourself. Lives mostly left on auto are excluded, and the game says so.

**Choice density.** Life A had 22 manual choices from age 2 to 36, and life B had 22 from age 2 to 25. That is roughly one every 1–1.5 game years in the adult years, and more often in the late teens. The reflection "pause" cards came at 5, 15 and 30. With 1 year ≈ 28 s at 1×, a choice arrives about every 30–45 s of real time, but "skip to next choice" makes the waiting optional.

---

## 2. Storyline techniques

1. **Small daily lines between choices.** The log fills with one-line moments a few seconds apart, and they carry the mood: a parent telling stories at bedtime, a child proudly handing back change after a first errand, a crayon family portrait taped to the wall, a toothache with no dentist nearby. Most lines carry a tiny +/− tag. These cost no decisions but make the life feel lived.
2. **Facts next to feelings.** Many log lines and almost every choice carry a citation strip: an FAO hunger figure under "went hungry for days", WHO dental figures under the toothache, an ILO apprenticeship note under "learn a trade?". The emotional line comes first and the base rate sits underneath in small grey type. It never lectures in the main line.
3. **Choices chain through state, not scripts.** Examples from our two lives:
   - Choosing not to go to school led to "your first job" with only farming options, offered every year.
   - Choosing "wait for a better job" re-offered that same card each year (four times in a row).
   - Debt grew, then a "dangerous offer" card appeared that is only triggered by debt.
   - Family members paid off part of the debt, and the remaining debt then "kept you awake" as a negative log line.
   - A child was born and fell seriously ill a year later; the card states the out-of-pocket cost against your savings ("you have 0, debt 133").
   - In life A, "have another child?" kept coming back, and the partner's stance changed over time (first eager, later "we have enough").
4. **Choice prompts quote your numbers.** Health and money cards put the real cost next to your balance, so the dilemma is concrete.
5. **Temperament from toddler choices.** At age 2 the child does something (watch pebbles, run off, comfort a crying child, get up after a fall). The card says early experiences slowly settle temperament by about 5. The label (e.g. 贴心, caring) then appears on the ID card. It is a cheap, clear "your choice shaped a trait" moment.
6. **Peers as a mirror.** At each pause, and on the right panel, the four same-second babies are shown at the same age: one is at school, one is married with a child at 15, one has moved abroad. The contrast does the storytelling without commentary.
7. **Personal-address reflection.** The pause cards ask the player, not the character, a question about their own life at that age ("what did you take for granted at five?"). Writing is optional and skipping is one tap.
8. **Endings land in three beats:**
   1. a silent black card with the last words
   2. a factual obituary paragraph written in plain past tense
   3. a warm "look back" block (years given to family, happiest year at 76, richest year at 55)

   The base-rate line ("19% of boys born with you lived longer") turns a private ending into a shared one.
9. **Tone.** The tone is calm, respectful and gently humorous, never snarky. Hard things (child labour, hunger, beatings, malaria) are stated plainly in one line and are not dramatised.

---

## 3. Web design and visual techniques

1. **Document metaphors.** The birth and death screens are styled as official records: serial numbers, a burgundy header bar, an MRZ text line (`I<TZA…`) and monospaced data. The metaphor alone makes the screens feel important and collectible.
2. **Typography.**
   - A serif display face for big headings (the age "5岁", the card titles, "最后一年，79岁").
   - A clean sans for body text, and monospace for metadata, citations and dates.
   - A large age numeral is always top-left, so time passing is the main HUD element.
3. **Colour.**
   - Muted sage-grey background and off-white cards with thin borders.
   - One accent (deep burgundy) for "major choice" labels, the primary button and the selected option.
   - Teal for "pause" labels and citation strips.
   - The four stats have distinct desaturated colours (green, ochre, teal, wine).
   - The death screen is near-black.
   - There is a light/dark toggle. Overall it is quiet, not gamey.
4. **Pixel-art scene.** One small, wide strip with sky, sun or clouds, a house type, a fence and pole, and family members as sprites (the number of people matches the household). The caption under it states the house type and who you live with. It is the only "game art" on screen; everything else is UI.
5. **Life map.** A 10-wide grid of squares, one per year, filled green by happiness, with small glyphs for events (school, job, heart, flower). The outlined square marks local life expectancy, so you can see when you pass it.
6. **Survival curve.** A survival curve updates as you age ("92% still alive").
7. **Procedural "life colour" flower.** Four petals stretch toward word pairs, giving a named colour and a hex code. It works as a one-glance identity for the life and is very shareable. It is labelled honestly: no side is better.
8. **Modals instead of navigation.** Every choice is a centred card over a dimmed life screen (a full-width sheet on a phone) with numbered option rows and hover states. "先收起来" lets you look at the screen behind before choosing.
9. **Motion.** It is minimal: log lines slide in, the black death card fades, and sections of the record reveal on scroll. A full-page screenshot left lower cards blank, which confirms the scroll-triggered reveal. There is no 3D and no parallax. The "depth" comes from the dimmed scrim, soft card shadows and the layered pixel scene (sky, hills, house, people).
10. **Liveness cues.** These include "3,300 people living a life right now", "41 others in Tanzania", a births ticker on home, and "someone was just born in …". They are cheap and make a solo game feel social.
11. **Phone layout.** One column: scene, then the stat strip, then the log, then the panels. The toolbar collapses to pause, the speeds, "下一个 »" and "⋯". Choice cards fill the width with big tap rows. It reads well at 390 px.
12. **Sharing.** It is built in at three points: the birth card, the life, and the "texture". There is a public feed of shared lives with one-line player comments, "Remember" (记在心上) and "Report" buttons. There is also a memorial wall.

---

## 4. Ranked lessons for 人生沙盘

Fit key:
- ✅ fits our rules as is
- ⚠️ fits with a condition
- ❌ conflicts with a rule

Our rules are: every visual maps to an engine number; the AI never produces result numbers; background futures use automatic choices by style.

| # | Lesson | Touches | Fit |
|---|---|---|---|
| 1 | **Quote the player's own numbers inside the dilemma.** E.g. "Car repair ¥8,000; your savings cover 2.1 months." It makes every key moment concrete at no extra cost. | S3 key-moment card, §6.17 (card text templated from engine state) | ✅ The numbers come from the engine and the template fills them |
| 2 | **Base-rate strip under the story line, never in it.** One grey line ("在同类人里约x%会…", source tag) under the funny sentence. It keeps the humour and the honesty apart. We already have base-rate chips on the back of the card; move a short version to the front. | S3, event cards §9.4, locale table `status` | ✅ Show "(assumption)" when the status is not `cited` |
| 3 | **Filler life lines between choices.** Many tiny, mostly zero-effect lines carry the mood. Our D24 diary does this; 1in8b shows that density matters (about 3–6 lines per year) and that a +/− tag per line is enough feedback. | S2 diary, `content/diary.ts` | ✅ Every line is picked from that month's numbers |
| 4 | **Re-offered decisions and state-triggered cards.** Refusing a job brings the same card back next year; debt unlocks a "risky offer" card; a family member pays part of the debt. Chains come from state, not scripts. | §6.7 chained events, §6.17 key moments (allow `repeatUntilAccepted`, `trigger: debt>0`) | ✅ Background runs need an auto rule for each repeat (style) |
| 5 | **Three-beat ending.** (a) a quiet full-screen beat with one line, (b) a plain factual summary paragraph, (c) a warm look-back built from facts such as best month, hardest month and where the time went. Our S5 starts with flipping cards; add the quiet beat before it. | S5 block 1, §9.6 | ✅ Every sentence comes from engine facts by template |
| 6 | **"x of the people like you did better/worse" on the ending.** 1in8b's line about who outlived you is exactly our "better than N of 100 futures". Put it in the obituary-style summary, not only in the dot row. | S5 blocks 2–3, §6.9 | ✅ |
| 7 | **Self-made choices only count toward the player profile.** 1in8b excludes lives mostly left on auto from "my texture" and says so. Do the same: the D17 style readout and badges need at least N manual key-moment choices. | §6.20.1, S6 album/badges | ✅ |
| 8 | **Collectible procedural identity of a run.** The life-colour flower mixes four word-pair axes into one named colour. Our version: a "world colour" or emblem from the four gauges at the horizon (Money / Time / Mood / Security). Usable on the poster and in the album. | S5, S6, S7 poster, §6.10 | ✅ Axes are the gauge values; use our own design and names |
| 9 | **Document metaphor for start and end.** The setup summary as a "档案/立项书" card and the ending as a "结案报告/年终总结" card, with serial number and monospace metadata. It makes ending cards feel collectible without art cost. | S1 "Here's what I understood" card, S5 ending card, S7 | ✅ Use our own styling, not passport or death-record motifs |
| 10 | **Skip to the next choice + auto from now on.** Fast-forward to the next key moment is the main way people play. Add "⏭ 下一个关键时刻" next to the 1×/2×/4× speeds and "以后都按我的风格自动选" on the card. | S2 timeline §9.5, S3 | ✅ Auto uses the named style rule (§6.19) |
| 11 | **Peers in parallel as a mirror.** Their same-second strangers equal our other worlds plus background futures. At each check-in, show one line per other world at the same month ("世界B 此刻：存款+3.1万，每周加班6小时"). | S3 check-in (D25), S2 "who's ahead" ticker | ✅ |
| 12 | **Yearly focus chips with stat arrows.** A low-friction recurring choice between key moments that shifts time allocation. It maps well to our hours/week model (overtime vs side project vs rest). Consider for Phase 2 as a lighter alternative to some key moments. | §6.5 time budget, S2 | ⚠️ Effects must be effect blocks with limits (§6.18); background runs pick by style |
| 13 | **Early trait from early choices, shown on the ID.** The toddler choices that settle a temperament label give a fast "my choice mattered" moment. Our analogue: the first two choices set a visible tag ("稳妥派 / 敢闯派"), and it updates the D17 readout live. | S2 header, §6.20.1 | ✅ The tag is computed from choices vs styles |
| 14 | **Liveness and theme of the day without a server.** Their live counters need a server. A local, deterministic "today's theme" (a festival, payday, 双十一) can still tint events and cards. | §9.4 dates, content data | ⚠️ Counters of live players need `features.online`; skip until §16 |
| 15 | **Calm visual system.** One accent colour for "decision", one for "reflection", desaturated stat colours, a serif for big numbers and monospace for sources. It reads as serious and trustworthy, which helps our honesty goal. | §9 visuals, §9.10 themes | ✅ |

Already covered by D17–D21 and confirmed by the playthrough: the life-map grid (D18), lines to yourself (D19; note their prompts address the player directly and writing is optional with one-tap skip), session length and gentle mode (D20). The share feed with "Remember/Report" is an online feature (§16), so it is reserved.

---

## 5. Things to avoid

- **Long dead stretches.** At 1× a year takes about 28 s, and the choices only start properly around age 13. Without the skip button the first 10 minutes are mostly watching. We need the skip button and drama pacing (§9.4) from day one.
- **Repeat-card fatigue.** "Your first job" came four times in a row, and "have another child?" came back almost every year. Repeats should have rising stakes, changed text, or a "don't ask again for N years" option.
- **Information overload on desktop.** About 30 country statistics, a survival curve, peers, a map and a log are all visible at once. Our S2 should keep the analysis in the drawer.
- **Unlabelled effects.** Some options show "幸福+ 健康+" and others show nothing. The player cannot tell whether an option without hints has no effect. Our rule (a plain line under every option, D25) is better; keep it.
- **Guessing personal data from the browser locale.** They inferred "you were born in China" from the language and compared against it. It is gentle and can be switched off, but we should not infer anything about the player that the player did not state.
- **Grim tone without balance in the hardest lives.** Life B's happiest year was age 0. Heavy endings need the gentle mode and a support link (we have both in §9.4/S8).
- **Text that hides behind scroll reveals.** Screenshots and posters must not depend on scroll-triggered animation; render final content without motion when exporting (§9.9 reduced motion).
- **Do not copy:** their four word-pair axes and names, the passport/MRZ and death-record styling, the pixel family sprites, the 16 "texture" archetypes, the memorial and feed concepts as designed, or any of their card text.

---

## Screenshots (`research_notes/1in8b_screens/`)

| File | Shows |
|---|---|
| `01_home_desktop.png` | Home: live birth counter, theme of the day, start button |
| `02_birth_record_desktop_full.png` | Birth record card, country comparison table, same-second peers (full page) |
| `03_play_screen_phone.png` | Phone play screen: pixel scene, caption, 4-stat strip, log |
| `04_key_choice_desktop.png` | Toddler "major choice" with research strip, 4 numbered options, auto button |
| `05_choice_with_stat_hints_phone.png` | Phone choice card with stat-arrow hints under options |
| `06_reflection_pause_phone.png` | "Pause for a moment" reflection card with peers and optional text |
| `07_money_choice_stats_lifemap_desktop.png` | Illness choice quoting cost vs savings/debt; stats, net worth, life map |
| `08_death_black_screen_desktop.png` | Quiet black ending beat with last words |
| `09_record_colour_texture_phone.png` | Ending record on phone: fact grid, life-colour flower, four-axis texture |
| `10_lookback_and_message_desktop.png` | Look-back block, theme moment, "leave a message" box (blank cards = scroll reveal) |
