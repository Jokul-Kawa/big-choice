# Sandbox / "Sand Table" Simulations, Systems-Management Sims and Serious/Financial-Literacy Games: Lessons for a Major Decision Simulator

Research date: 2026-11-17. Most primary sources are older (2011–2024) and are dated inline. Searches returned nothing on 2025–2026 changes to these titles, so treat UI details as of the dated source.

## 1. How do these products show system state and cause-and-effect over time (dashboards, overlays, graphs, diorama changes, time controls)?

### Takeaway
The best systems sims mix four layers. First, an always-visible "vital signs" strip (Frostpunk's hope and discontent bars). Second, toggleable map overlays that recolor the world for one variable at a time (Cities: Skylines info views). Third, trend-aware widgets that show where a number is heading, not just its value (Victoria 3). Fourth, a narrative or event layer that explains why things happened (RimWorld storytellers, Frostpunk's Vigents, Dwarf Fortress Legends). Hidden or delayed consequences create drama, but they can also undermine learning when players cannot trace effects back to their causes.

### Cited Findings
- **Cities: Skylines (2015) overlays.** Ships 19 "info views", some with tabs (e.g., education levels, health care, death care). They group loosely into city-service, citizen and city/map views. Service views open automatically when the player picks a service building to place, so the overlay doubles as a placement aid. — [BeyondSims summary of Colossal Order Dev Diary 9 (Feb 2015)](https://beyondsims.com/2015/02/skylines-dev-diary-9-info-views/); [Paradox forum dev diary](https://admin-forum.paradoxplaza.com/forum/developer-diary/cities-skylines-dev-diary-9-info-views.833752/post-18849702)
- One fan guide reports 33 info views in Cities: Skylines II, so overlays grew in the sequel (unofficial count). — [gameplay.tips guide](https://gameplay.tips/guides/cities-skylines-ii-info-views-guide.html)
- A community mod added a darker info-view mode to contrast the "very white and bright" default. This suggests overlay legibility was a pain point. — [Steam Workshop changelog](https://steamcommunity.com/sharedfiles/filedetails/changelog/1764637396)
- GDC Europe 2015 talk "Cities: Skylines, A Case Study" (Karoliina Korppoo, Colossal Order). Only the abstract is public; the content is paywalled. — [GDC Vault](https://gdcvault.com/play/1022809/Cities-Skylines-A-Case)
- **Victoria 3 Dev Diary #61, "Data Visualization" (Oct 2022):**
  - Paradox wanted players to see "where data is heading", not a snapshot. Bars are colored from historical data, with rising/falling trend markers.
  - Red/green is reserved strictly for good/bad.
  - Income stays neutral (white) during temporary construction deficits and turns red only when the underlying economy is unhealthy.
  - Red/green was *removed* from market balance numbers because players "chased green numbers" even when an imbalance was intentional.
  - New balance bars show the *magnitude* of an imbalance relative to market size. This reveals that cheap food can matter more than expensive furniture, making cause and effect and opportunity cost visible.
  - Tooltips carry the same color-coded summary down a level.
  - Source: [Paradox Interactive dev diary 61](https://www.paradoxinteractive.com/games/victoria-3/news/victoria-3-dev-diary-61-data-visualization)
- One player on the forum argued Victoria 3 still explains causality poorly compared with Crusader Kings II (a single opinion). — [Paradox forum thread](https://admin-forum.paradoxplaza.com/forum/developer-diary/victoria-3-dev-diary-61-data-visualization.1546730/page-5)
- **Frostpunk (11 bit studios, 2018):**
  - Hope and discontent are two bars permanently at the bottom of the screen. If discontent maxes out or hope empties, the player gets a few days to reverse the trend before game over. — [Slant review](https://slantmagazine.com/games/frostpunk); [PC Gamer review](https://www.pcgamer.com/frostpunk-review/)
  - Laws are irreversible, and players cannot see downstream effects when signing. — [PC Gamer dev interview](https://www.pcgamer.com/frostpunk-developers-on-hope-misery-and-the-ultimately-terrifying-book-of-laws)
  - Short-term effects hit the meters directly. Long-term effects surface through "Vigents": short narrative glimpses into individual citizens' lives. — [Narrative Design Talk](https://narrativedesigntalk.substack.com/p/frostpunk-how-the-cold-changes-us)
  - Laws make the trade-offs explicit, e.g., child labour or 24-hour shifts raise productivity at the cost of discontent. — [Wikipedia](https://Www.wikipedia.org/wiki/Frostpunk)
- Frostpunk critique:
  - One reviewer said hope/discontent swings sometimes mattered little to how the city actually ran. — [Slant](https://slantmagazine.com/games/frostpunk)
  - A Tampere University Playlab essay argued hope became "taken for granted". — [Tuni Playlab](https://blogs.tuni.fi/playlab/features/totalitarianism-in-the-age-of-ice-and-steam/)
- **RimWorld storytellers.** AI "storytellers" (Cassandra, Phoebe, Randy) are drama managers that time raids, weather and quests, and players can switch them mid-game. Event timing depends on colony wealth, number of colonists and animals, recent deaths or injuries, and time since the last major event. — [RimWorld wiki: AI Storytellers](https://rimworldwiki.com/wiki/Difficulties); [RimWorld wiki: Events](https://www.rimworldwiki.com/wiki/Event)
- Players complain that threats scale with wealth and time rather than the colony's current ability to cope, which can make a raid feel unfair. — [Ludeon forum](https://ludeon.com/forums/index.php?msg=243215)
- Tynan Sylvester's book *Designing Games* sets out the design philosophy behind RimWorld. — [Wikipedia RimWorld](https://Www.wikipedia.org/wiki/RimWorld)
- Game Developer has an analysis of RimWorld and Dwarf Fortress as procedural storytelling. — [Game Developer](https://gamedeveloper.com/design/rimworld-dwarf-fortress-and-procedurally-generated-story-telling)
- **Dwarf Fortress Legends mode.** The world history becomes a browsable after-the-fact record. Players can export it as an XML dump, and the community tool "Legends Viewer" adds graphs, filtering, sorting and hyperlinks. History can be set to hidden until discovered. — [Dwarf Fortress Wiki: Legends](https://dwarffortresswiki.org/index.php/DF2014:Legend)
- **Into the Breach (Subset Games, 2018).**
  - It telegraphs every enemy's intent before the player acts, turning combat into a deterministic, perfect-information puzzle. Failures trace back to the player's own choices, not hidden dice. — [games-genie overview](https://www.games-genie.com/games/into-the-breach); [Wikipedia mirror](https://ipfs.ssi.eecc.de/ipns/en.wikipedia-on-ipfs.org/wiki/Into_the_Breach)
  - It won GDC Choice Best Design 2019. — [games.gg](https://games.gg/into-the-breach/)
  - Note: these are secondary sources. The developers' 2019 design postmortem was not retrieved.

### Inferences
- For a decision simulator, Frostpunk's two-bar model maps directly onto "cash buffer" and "emotional cost / stress". A small set of permanent vital signs keeps every world readable at a glance.
- Victoria 3's lesson is strong: show trend direction and magnitude, not just green/red values. Do not color a deliberate trade-off (e.g., a planned mortgage deficit in year 1) as "bad". Use neutral color for planned or temporary deficits, and red only for structural problems. This applies directly to buy-vs-rent cash-flow views.
- Cities: Skylines-style overlays suggest a "lens" switcher over the isometric world (cash, time, risk, stress). Each lens recolors the same diorama, so there is no need for separate dashboards.
- Frostpunk's irreversible laws with hidden consequences create tension, which suits entertainment. A decision tool needs the opposite: Into the Breach-style telegraphing that shows the likely consequence before committing, plus an explicit "you can't undo this" label for genuinely irreversible real-world choices.
- RimWorld's storyteller suggests risk events (job loss, repairs, medical bills) should be paced by a tunable "storyteller" profile (e.g., calm vs. stress-test). The forum complaint warns that events must scale with the household's capacity to absorb them, or they will feel arbitrary.
- Dwarf Fortress Legends and Frostpunk Vigents show the value of a narrative log ("Year 3: roof repair $8k, dipped into emergency fund") so causes stay traceable after the fact.

### Gaps
- I could not access the content of the Cities: Skylines GDC talk or the Into the Breach design postmortem (paywalled or not retrieved).
- I found no source on Frostpunk's end-of-game timeline replay or its UI design rationale. The PC Gamer interview body text was not retrieved.
- I did not research SimCity graphs/advisors, Two Point Hospital/Campus dashboards, or Capitalism Lab reports directly. No citations, so no claims.

## 2. Time controls (pause/speed/scrub), what-if and replay

### Takeaway
Pause plus 2–3 speed steps is the near-universal norm in management sims. Real what-if tools (side-by-side branches, scrubbable history) are rare in entertainment games. Where they exist, they come as previews (Islanders score preview, Into the Breach telegraphs, Cities: Skylines overlays at placement time) or as post-hoc history (Dwarf Fortress Legends). In business wargaming, the "what-if" is a structured multi-round game with a quantitative engine, not a UI feature.

### Cited Findings
- **Islanders (Grizzly Games, 2019).** Shows the points a building would earn *before* it is placed, so players can slide it around to find the best spot. Placement is permanent once committed. — [Wikipedia (Islanders)](https://wikipedia.com/wiki/Islanders_(game)); [Into Indie Games review](https://intoindiegames.com/reviews/islanders-review/)
- Reviewers praise how hard it is to confuse its parts, and how minimal it is, but some note precise placement can be tricky or "by feel". — [Retroware review](https://articles.retroware.com/2021/08/19/review-islanders-console-edition/); [Boss Rush review](https://bossrush.net/2021/09/12/islanders-console-edition-review/)
- In Cities: Skylines, the relevant info view opens automatically when placing a service building, effectively a "what-if this goes here" preview. — [BeyondSims Dev Diary 9](https://beyondsims.com/2015/02/skylines-dev-diary-9-info-views/)
- Frostpunk gives a few in-game days of grace once hope or discontent crosses critical thresholds. A delayed fail state gives the player time to react. — [PC Gamer review](https://www.pcgamer.com/frostpunk-review/); [Gamepressure guide](https://www.gamepressure.com/frostpunk/what-happens-when-discontent-or-hope-reach-critical-values/zfad7c)
- RimWorld lets players switch storyteller or difficulty mid-game, a form of changing scenario parameters during the run. — [RimWorld wiki](https://rimworldwiki.com/wiki/Difficulties)
- Business war games run in rounds. Teams playing competitors choose moves each round (e.g., pricing, promotion), and a simple simulation model plus expert input decides the outcome. — [McKinsey "Bias Busters: War games"](https://www.mckinsey.com/capabilities/strategy-and-corporate-finance/our-insights/bias-busters-war-games-heres-what-theyre-good-for)
- ERP sand table courses (沙盘模拟) in China run a multi-year simulated company cycle (e.g., a "7-year business confrontation" module) in yearly decision rounds. — [Nanyang Institute of Technology syllabus](https://flsxy.nyist.edu.cn/info/1693/32499.htm)

### Inferences
- A Major Decision Simulator's natural time model is turn-based (month or year steps) with play/pause/fast-forward, plus a scrubber over the simulated timeline. A scrubber is something entertainment sims rarely offer, which makes it a differentiator. Parallel "worlds" scrubbed in sync would be a direct, novel what-if mechanic.
- Borrow Islanders' "preview before commit": hovering over an option (e.g., a down payment amount) should show the delta on key vital signs before applying it.
- Frostpunk's grace period suggests showing "warning zones" (e.g., cash runway under 3 months) in advance, not only a sudden failure.
- Pause, speed and scrub controls for common sims (SimCity, Cities, Paradox titles) are well known but were not specifically sourced in this research. See Gaps.

### Gaps
- I found no sourced material on games with true timeline scrubbing or branching in management sims. Paradox's speed 1–5 plus pause and SimCity's speed settings are common knowledge but were not cited here.
- I did not find documentation of formal replay features (e.g., Factorio replays, Frostpunk end timeline) in this research pass.

## 3. How financial-literacy serious games structure scenarios, and evidence of learning or behavior change

### Takeaway
Financial-literacy games mostly use one of five structures:
- a life-situation scenario under tight constraints (SPENT: survive a month on ~$1,000)
- choose-your-own-adventure branching around one major decision (PAYBACK: paying for college)
- mission sequences tied to a curriculum (Gen i Revolution, 15 missions)
- quiz-game wrappers (Financial Football)
- board-game income-statement loops (Cashflow)

Evidence shows *knowledge* gains that are real but modest:
- 0.31 SD in a 2,220-student multi-country trial
- roughly 7–8% test-score gains in an Italian randomized trial
- d ≈ 0.28–0.52 for simulation games in workplace training

Evidence on long-term *behavior* change from games specifically is thin. Broader financial education (not games) shows positive behavior effects across 76 randomized trials.

### Cited Findings
- **Scale of evidence for financial education in general.** Kaiser, Lusardi, Menkhoff & Urban (2022, *Journal of Financial Economics* 145:255–272) is a meta-analysis of 76 randomized trials covering 160,000+ people in 33 countries. Financial education has positive causal effects on financial knowledge and on later financial behavior, at least three times the effects documented in earlier work (Fernandes et al. 2014). The results hold up across methods, top-journal-only samples, adequately powered studies and publication-bias corrections. — [GFLEC/NEFE PDF](https://gflec.org/wp-content/uploads/2022/12/Meta_analysis_LusardiUrban-NEFE-final.pdf); [DIW discussion paper](https://www.diw.de/de/diw_01.c.785790.de/publikationen/diskussionspapiere/2020_1864/financial_education_affects_financial_knowledge_and_downstream_behaviors.html)
  - The exact behavior effect size was not retrieved.
  - An earlier Kaiser & Menkhoff meta-analysis reported a behavior effect of about 0.09. — [World Bank paper](https://documents1.worldbank.org/curated/en/874701565806952356/pdf/Does-Financial-Education-Impact-Financial-Literacy-and-Financial-Behavior-and-If-So-When.pdf)
- **Game-based randomized trial.** Cannistrà et al. (2024, *Journal of Comparative Economics*) tested an online "Financial Escape Room" with 2,220 secondary students in 4 countries. Financial literacy rose by 0.313 SD, with large differences between countries (lowest about 0.18 SD). — [Maastricht University record](https://cris.maastrichtuniversity.nl/en/publications/the-impact-of-an-online-game-based-financial-education-course-mul/); [HvA record](https://research.hva.nl/en/publications/the-impact-of-an-online-game-based-financial-education-course-mul/)
- **Trading simulation randomized trial (Italy).** Three arms, 704 undergraduates. The simulation game raised financial-knowledge scores by about 7–8%. The version with behavioral pop-up prompts produced bigger gains in knowledge and in how efficient players' in-game portfolios were. — [Univ. Mainz Discussion Paper 2603](https://download.uni-mainz.de/RePEc/pdf/Discussion_Paper_2603.pdf)
  - Detail came via the search summary. The full paper was not read.
- **Reflection prompts and game mechanics.** A German quasi-experiment with 293 upper-secondary students tested how game mechanics and reflection prompts affected engagement with the game "Moonshot". — [MDPI Education Sciences 15(2):227](https://mdpi.com/2227-7102/15/2/227)
- **Gen i Revolution (Council for Economic Education, 2009).** A 15-mission online game built on CEE's *Learning, Earning and Investing* curriculum. Niederjohn (2012, *Social Studies Research and Practice*) used a pre/post test with a control group on 555 U.S. high-schoolers and a 35-question test. Gains were positive and statistically significant, and exceeded the control group's. — [Emerald abstract](https://www.emeraldinsight.com/insight/content/doi/10.1108/SSRP-01-2012-B0008/full/html); [Scott Niederjohn profile](https://www.bohrium.com/scholar/2v811159/Scott_Niederjohn)
  - CEE slides also claim better "knowledge, comfort and attitude". — [Slideshare CEE presentation](https://de.slideshare.net/DigitecInteractive/sloangenipresentationfinal-101110100955phpapp02)
- **Workplace simulation games (meta-analysis).** Sitzmann (2011, *Personnel Psychology* 64(2):489–528) pooled 65 studies with 6,476 trainees. Compared with control groups, simulation games produced:
  - self-efficacy 20% higher (d≈0.52)
  - declarative knowledge 11% higher (d≈0.28)
  - procedural knowledge 14% higher (d≈0.37)
  - retention 9% higher (d≈0.22)
  - Sitzmann defines simulation games as instruction that "immerses trainees in a decision-making exercise in an artificial environment in order to learn the consequences of their decisions." — [Sitzmann & Ely working paper PDF](https://media.moresteam.com/main/downloads/sitzmann-games2010.pdf); [Karl Kapp summary](https://karlkapp.com/table-key-advantages-of-serious-gamesimmersive-learning-simulations/)
- **SPENT (2011).** Built by the agency McKinney, pro bono, for Urban Ministries of Durham.
  - Structure: the player must make it through a month on about $1,000 by making forced-choice decisions (housing, health, family). Housing costs come from Durham fair-market rents. Scenarios came from focus groups with caseworkers and homeless clients. — [Wikipedia](https://en.wikipedia.org/wiki/Spent_(video_game)); [Marketplace 2011](https://www.marketplace.org/story/2011/02/18/new-game-tests-your-ability-make-it-1000-month)
  - Reach: about 100k visitors and 145k games in the launch days. — [Chronicle of Philanthropy](https://sandbox.philanthropy.com/news/online-game-draws-attention-and-money-for-the-needy/)
  - Later reach claims conflict (about 2M players vs. 4M+ plays in 218 countries) and come from weakly sourced mirrors. — [Wikipedia](https://en.wikipedia.org/wiki/Spent_(video_game)); [IPFS mirror](https://bafybeiemxf5abjwjbikoz4mc3a3dla6ual3jsgpdr4cjr3oz3evfyavhwq.ipfs.4everland.io/wiki/SPENT_(online_game).html)
  - It is also used as an equity-training resource by the Minnesota Department of Health. — [MDH equity library](https://health.state.mn.us/communities/practice/resources/equitylibrary/umd-spent.html)
- **PAYBACK (Next Gen Personal Finance + McKinney, 2017).**
  - Structure: a choose-your-own-adventure about paying for college. You "win" by graduating with student debt below your first-year salary. — [NGPF: Why we built PAYBACK](https://ngpf.org/blog/interactive/why-we-built-the-payback-game-with-mckinney)
  - Reach (NGPF's own figures, inconsistent contexts): 400k+ students played; 100k+ in one contest period. — [NGPF 6th annual challenge](https://www.ngpf.org/blog/paying-for-college/ngpf-announces-winners-of-6th-annual-payback-challenge/)
  - Awards: Webby Awards for Social Impact and Educational game. — [NGPF launch post (2017)](https://dev3.ngpf.org/blog/paying-for-college/ngpf-launches-payback/)
  - Local coverage of students rethinking college choices. — [WUNC](https://www.wunc.org/post/think-you-know-how-much-college-costs-game-has-high-schoolers-thinking-twice)
- **Financial Football (Visa + NFL, since 2006).**
  - Structure: football-themed quiz game with a classroom curriculum. The 2018 version added 3D graphics and topics on budgeting, saving, credit, debt and identity theft. — [PYMNTS 2018](https://www.pymnts.com/consumer-finance/2018/visa-nfl-video-game-financial-literacy-education/); [Visa blog 2018](https://usa.visa.com/visa-everywhere/blog/bdp/2018/10/17/teaming_up_to_tackle-S9Aq.html)
  - Distribution: agreements with 42 states + DC as of 2018; a later Visa fact sheet says 49 + DC. — [Fintech Futures](https://www.fintechfutures.com/wealthtech/blog-tackling-financial-literacy-is-a-team-effort); [Visa fact sheet](https://pmscom.siuat.visa.com/content/dam/financial-literacy/practical-money-skills/presskit/Visa_FactSheet_FinancialFootball.pdf)
  - No independent outcome evaluation was found.
- **Banzai.** A free online financial-literacy platform sponsored by local banks and credit unions. It claims an ESSA-aligned evidence base validated by the third-party firm LXD Research. Actual outcome numbers were not retrieved. — [Banzai districts page](https://banzai.org/solutions/districts); [Banzai ESSA Evidence Packet](https://static-app-misc.teachbanzai.com/toolkit/Banzai-ESSA-Evidence-Packet.pdf); [Banzai blog](https://blog.banzai.org/the-proven-impact-of-banzai-curriculum-earning-research-certifications-for-financial-literacy-excellence/)
- **Cashflow 101 (Robert Kiyosaki).**
  - Structure: players use passive income to escape the inner "Rat Race" loop to the outer "Fast Track", and fill in income statements and balance sheets by hand. — [Wikipedia Cashflow 101](https://en.wikipedia.org/wiki/Cashflow_101); [Hexagamers review](https://hexagamers.com/cashflow-review/)
  - Criticisms:
    - Dice drive too much of the outcome.
    - The Fast Track is anticlimactic: once reached, winning is near-inevitable.
    - The game teaches the upside of leverage with little of the downside.
    - Manual bookkeeping is the biggest friction. — [Hexagamers review](https://hexagamers.com/cashflow-review/)
    - CNN (2004) noted criticism from advocates of conventional mutual-fund and risk-managed investing. — [CNN Money 2004](https://money.cnn.com/2004/10/25/real_estate/investment_prop/cashflow/index.htm)
- **Penn State Clearinghouse for Military Family Readiness:** "no peer-reviewed publications" evaluating the Learning, Earning and Investing program were found. This partly conflicts with Niederjohn 2012, which evaluates the game version. — [Penn State Clearinghouse](https://www.continuum.militaryfamilies.psu.edu/program/fact_sheet_778)

### Inferences
- Scenario patterns worth borrowing:
  - SPENT's grounding in real local data (fair-market rents) and constant small forced trade-offs. This maps to sourcing local rent, mortgage and car costs per city.
  - PAYBACK's single crisp win condition ("debt below first-year salary"). Each decision world could get one plain-language success criterion, e.g., "net worth at year 10 and months of runway never below 3".
  - Cashflow's income-statement and balance-sheet framing, minus the manual bookkeeping and the dice-heavy randomness.
- The Italian trial suggests in-the-moment behavioral nudges (pop-up prompts at decision points) increase learning. Contextual explanations ("why your runway dropped") are therefore likely more effective than separate tutorials.
- Cashflow critique as a pitfall: a sim that shows leverage upside without downside risk becomes propaganda. A decision simulator must model downside scenarios (rate rises, vacancy, job loss) as visibly as upside.
- Evidence is mostly about knowledge in students, not adults' real-life decisions. The product should not claim behavior change without its own measurement. Self-efficacy (Sitzmann d≈0.52) is the largest effect, which fits a "confidence in a big decision" value proposition.

### Gaps
- I found no FINRA or CFPB evaluation of a specific financial-literacy *game*. CFPB/FINRA game evaluations were not located in this pass.
- I did not retrieve the exact behavior effect size from Kaiser et al. 2022.
- Gen i Revolution's numerical score gains, Banzai's LXD outcome data, and any Financial Football evaluation were not retrieved.
- Practical Money Skills' other games (beyond Financial Football) were not reviewed.
- I found no evidence on adult or real-world behavior change from life-decision simulators specifically.

## 4. Corporate sand-table and wargaming practice for decisions: methods, facilitation, outcomes

### Takeaway
Business war games (McKinsey), military sand tables and rehearsal-of-concept drills, and Chinese ERP sand-table courses share one recipe:
- a physical or visual model of the terrain or market
- role-playing teams (including adversaries or competitors)
- multi-round moves resolved by a quantitative "game engine" plus expert judgment
- facilitated debriefs

Their main value is countering biases such as "competitor neglect" and building alignment. They work best under *moderate* uncertainty; scenario planning suits extreme uncertainty. A badly designed game can damage confidence in the decision.

### Cited Findings
- **Design matters.** McKinsey (2011): war games are powerful "only if you get the design right", and work best at moderate uncertainty. Use scenario planning when uncertainty is too high. For alignment games, include leaders of every function involved in execution, and rerun games with the wider implementation group. — [McKinsey "Playing war games to win" (2011)](https://www.mckinsey.com/business-functions/strategy-and-corporate-finance/our-insights/playing-war-games-to-win); [PDF](https://www.mckinsey.com/~/media/McKinsey/Business%20Functions/Strategy%20and%20Corporate%20Finance/Our%20Insights/Playing%20war%20games%20to%20win/Playing%20war%20games%20to%20win.pdf)
- **Bias correction.** McKinsey's "Bias Busters" ties war games to countering "competitor neglect", an "inside view" bias. In the example, teams playing competitors chose pricing and promotion each round, and a simple simulation model plus expert input resolved the outcomes. — [McKinsey Quarterly: Bias Busters](https://www.mckinsey.com/capabilities/strategy-and-corporate-finance/our-insights/bias-busters-war-games-heres-what-theyre-good-for)
- **Innovation example.** A high-tech firm ran a 3-day war game where cross-functional teams (product, marketing/sales, supply chain) played a leading rival's executives. It helped refine a new service. — [McKinsey "Battle-test your innovation strategy"](https://www.mckinsey.com/capabilities/strategy-and-corporate-finance/our-insights/battle-test-your-innovation-strategy)
- **CFO view.** Done well, war gaming is grounded in a quantitative model (a "game engine") that simulates the market rather than relying on guesswork. A poorly run game can undermine confidence in the decision. — [McKinsey "How CFOs can use war gaming"](https://www.mckinsey.com/br/our-insights/how-cfos-can-use-war-gaming-to-support-strategic-decisions)
- **Military sand tables.** U.S. Army Center for Army Lessons Learned (1995) lists the sand table / terrain model as one of five basic rehearsal techniques: map, radio, rock/stick drill, terrain model, and TEWT (tactical exercise without troops). — [CALL via GlobalSecurity](https://www.globalsecurity.org/military/library/report/call/call_2qfy95_ctcchap4.htm)
- **Rehearsal-of-concept drill in practice.** In a drill in Iraq, leaders used a 3-D terrain map to plan a troop handover. Junior leaders talked through courses of action on the table, and units placed their own models. — [DVIDS](https://dvidshub.net/news/68225/roc-drill-prepares-leaders-future-operations)
- **Gulf War.** U.S. Marine commanders in 1990–91 rehearsed phases and decision points on a very large sand table. — [GulfLink USMC history](https://gulflink.health.mil/histories/db/marines/usmcpersiangulfdoc1_144.html)
- **Origins.** Modern tactical wargaming is credited to Prussian officers in the early 19th century (Kriegsspiel, von Reisswitz). Sources are Wikipedia mirrors, so verify before relying on them. — [Wikipedia mirror (Military exercise)](https://webcf.waybackmachine.org/web/20220922064403/https://en.wikipedia.org/wiki/Military_exercise); [WordDisk](https://www.worddisk.com/wiki/War_exercise)
- **ERP sand table (沙盘模拟) in Chinese higher education.**
  - An experiential method distinct from lectures and case teaching. Students take executive roles in a simulated firm over multiple years ("7-year business confrontation"). — [NYIST syllabus](https://flsxy.nyist.edu.cn/info/1693/32499.htm)
  - Common platforms include Yonyou/Xindao (用友新道). — [Atlantis Press 2023/24 paper on Xindao ERP sand table](https://www.atlantis-press.com/proceedings/hwesm-23/125988897)
  - National contests: e.g., the 2012 Yonyou Asia-Pacific contest at SUFE had 38 MBA teams. — [SUFE PDF](https://usercenter.sufe.edu.cn/AttachHouse/UpLoadAttach/file/20140228/20140228135919_5875.pdf)
  - Online versions add role and evaluation modules. — [EUDL/Springer 2024](https://eudl.eu/doi/10.1007/978-3-031-51465-4_17)
  - The physical board makes resource flows inside a company visible. — [Springer chapter](https://springerlink.bibliotecabuap.elogim.com/10.1007/978-3-662-43871-8_259)
  - A paper on ERP sand-table training for engineering students. — [Scientific.net](https://www.scientific.net/AMM.121-126.825)

### Inferences
- The "sand table" lesson for consumer decisions: the main value is *rehearsal* (walking through decision points before committing) and *adversarial stress-testing* (what would go wrong?). A "stress-test round" could play the role of the competitor team, letting a user (or an AI "red team") throw the worst plausible events at each world.
- McKinsey's moderate-uncertainty rule suggests framing outputs as ranges or scenarios when uncertainty is high (e.g., 10-year house-price paths), not single-line forecasts.
- Facilitation and debriefs are central in corporate and military practice. A web product's equivalent is a structured debrief screen ("what drove the difference between World A and World B"). It could also support playing with a spouse or partner, mirroring cross-functional alignment.
- ERP sand tables make cash and resource flows *physical and visible* (tokens moving across a board). This supports animating money moving between buckets in the isometric world rather than showing only numbers.

### Gaps
- No HBR article was surfaced. I found no quantitative outcome studies of corporate war games (e.g., decision quality or ROI), only practitioner claims.
- No published effect sizes for ERP sand-table courses beyond descriptive papers were found.

## 5. Visual style lessons from cozy isometric and diorama games: why they engage, readability tricks

### Takeaway
Cozy diorama games (Townscaper, Islanders, Mini Metro, Dorfromantik) engage through:
- low or no failure pressure ("toy, not game")
- instant, satisfying feedback to each placement
- strong visual simplification: few distinct, unmistakable shapes; abstraction drawn from familiar real-world diagrams; limited palettes with accessibility modes

Their minimalism is costly to design ("graphic design is game design"). Simplification works by removing precision demands, e.g., Mini Metro passengers go to a station *type*, not a specific station.

### Cited Findings
- **Townscaper (Oskar Stålberg).**
  - Stålberg calls it a "toy" rather than a game. It has no explicit objectives. It began as a tech and art demo. It assembles small hand-designed pieces procedurally, using wave function collapse, so any click produces a pleasing building. — [Game Developer: How Townscaper Works](https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making); [XR AI Spotlight interview](https://xraispotlight.substack.com/p/how-to-make-procedural-generation)
  - A wave of "low-stress builders" followed (PC Gamer, Jan 2024). Followers explicitly market "no goals, no pressure". — [PC Gamer 2024](https://pcgamer.com/townscapers-developer-on-how-its-radically-casual-design-is-inspiring-a-new-wave-of-low-stress-builders-to-adapt-the-blueprint)
  - Bloomberg framed it as "the video game where you build an empty town" (2020). — [Bloomberg CityLab](https://www.bloomberg.com/news/articles/2020-07-24/the-video-game-where-you-build-an-empty-town)
- **Mini Metro (Dinosaur Polo Club).**
  - Builds on a simplified transit map most subway riders recognize, which brings the game closer to players. — [Indieorama interview](https://www.indieorama.com/mini-metro-and-robert-curry-the-minimalism-was-one-of-the-things-that-made-the-game-hard-to-make)
  - The art draws on Harry Beck's 1933 London Underground diagram and includes night and colorblind modes. — [games.gg](https://games.gg/mini-metro/)
  - The developers say that in a game this minimal, "graphic design is game design", and that minimalism made the game hard to make. — [Giant Bomb interview](https://www.giantbomb.com/dinosaur-polo-club/3010-10760/forums/interview-peter-curry-co-creator-of-mini-metro-1871069/?page=1); [Indieorama](https://www.indieorama.com/mini-metro-and-robert-curry-the-minimalism-was-one-of-the-things-that-made-the-game-hard-to-make)
  - A free web-playable build helped the studio survive. — [Game Developer postmortem](https://www.gamedeveloper.com/audio/postmortem-dinosaur-polo-club-s-i-mini-metro-i-)
  - Passengers need a station of a *shape type*, not a specific station, which keeps complexity manageable. — [Giant Bomb blog analysis](https://www.giantbomb.com/profile/gamer_152/blog/mind-the-gap-mini-metro-and-complexity/123619/)
  - The sequel Mini Motorways is "a little less clear" but suits a more complex building system. — [Super Jump](https://www.superjumpmagazine.com/from-game-jam-idea-to-mobile-classic/)
- **Islanders.**
  - A deliberate reaction against complicated city builders: streamlined, building only. — [PC Gamer preview](https://pcgamer.com/islanders-is-a-minimal-chilled-city-builder-out-next-month)
  - The score preview gives instant feedback, and it is "almost impossible to confuse parts with one another". — [Retroware review](https://articles.retroware.com/2021/08/19/review-islanders-console-edition/)
  - Metacritic 82. — [Wikipedia](https://wikipedia.com/wiki/Islanders_(game))
- **Dorfromantik (Toukana).**
  - Grew out of a master's thesis at HTW Berlin. Takes inspiration from tile-placement board games (Carcassonne, Catan comparisons).
  - Players wrote during the COVID lockdown that it helped them "quieten down and relax".
  - Won best-debut and game-design awards. — [Galaxus/Digitec interview](https://www.galaxus.de/en/page/dorfromantik-entwickler-der-erfolg-hat-uns-viele-tueren-geoeffnet-23775)

### Inferences
- An isometric "parallel worlds" UI should use a small vocabulary of unmistakable objects (house, car, office, piggy bank, storm cloud for a risk event) and a limited palette. Following Victoria 3, reserve red and green for good and bad only, and include a colorblind mode (as Mini Metro does).
- Townscaper's lesson is that every interaction should produce a visually pleasing result. Changing a variable should animate the diorama (house grows, car appears, clouds gather), which gives the satisfying "toy" feeling even before analysis.
- Mini Metro's borrowing of the subway map suggests borrowing familiar metaphors (bank statement, calendar, weather for risk) so users can read the world without a tutorial.
- Cozy tone helps: big-life-decision users are anxious. A low-pressure "toy" framing lowers stakes while still showing consequences. Tension: the product must not trivialize real risks.
- The free web-playable build was crucial for Mini Metro, which supports a no-signup web demo world.

### Gaps
- I found no first-party source on Dorfromantik's visual readability choices (palette, tile edge clarity).
- I did not retrieve Stålberg's direct quotes on feedback and readability from the PC Gamer 2024 article (truncated).
- No academic study on why isometric or diorama aesthetics are engaging was found.

## 6. Patterns to borrow and pitfalls

### Takeaway
Borrow:
- a persistent small set of vital signs
- lens overlays on one shared diorama
- trend- and magnitude-aware widgets with neutral color for planned trade-offs
- preview before commit (telegraphing)
- tunable event "storytellers" scaled to capacity
- narrative logs explaining causes
- multi-round "red team" stress tests
- grounding in real local data
- one plain-language success criterion per world

Avoid:
- hidden irreversible consequences
- green-number chasing
- upside-only leverage (Cashflow)
- dice-dominated outcomes
- risk events that ignore capacity
- overclaiming behavior change

### Cited Findings
- Players chase green numbers, which distorts intentional decisions; Victoria 3 removed red/green from market balance. — [Victoria 3 Dev Diary 61](https://www.paradoxinteractive.com/games/victoria-3/news/victoria-3-dev-diary-61-data-visualization)
- Neutral (white) for temporary construction deficits; red only for structural trouble. — [Victoria 3 Dev Diary 61](https://www.paradoxinteractive.com/games/victoria-3/news/victoria-3-dev-diary-61-data-visualization)
- Hidden downstream consequences of irreversible laws (Frostpunk) create drama but block informed choice. — [PC Gamer dev interview](https://www.pcgamer.com/frostpunk-developers-on-hope-misery-and-the-ultimately-terrifying-book-of-laws)
- Meters can lose meaning if they rarely bind ("hope taken for granted"). — [Tuni Playlab](https://blogs.tuni.fi/playlab/features/totalitarianism-in-the-age-of-ice-and-steam/); [Slant](https://slantmagazine.com/games/frostpunk)
- Events scaled to wealth or time rather than capacity feel unfair. — [Ludeon forum](https://ludeon.com/forums/index.php?msg=243215)
- Dice-heavy outcomes undercut a skill message; upside-only leverage misleads; manual bookkeeping is friction (Cashflow). — [Hexagamers](https://hexagamers.com/cashflow-review/)
- Perfect-information telegraphing makes failures feel fair and attributable. — [games-genie](https://www.games-genie.com/games/into-the-breach)
- Behavioral pop-up prompts increased learning in a randomized trial. — [Univ. Mainz DP 2603](https://download.uni-mainz.de/RePEc/pdf/Discussion_Paper_2603.pdf)
- Effects vary widely by context (0.18 SD to above 0.31 SD across countries). — [Maastricht record](https://cris.maastrichtuniversity.nl/en/publications/the-impact-of-an-online-game-based-financial-education-course-mul/)
- War games done badly can reduce confidence in decisions, and are a poor fit under extreme uncertainty. — [McKinsey CFO piece](https://www.mckinsey.com/br/our-insights/how-cfos-can-use-war-gaming-to-support-strategic-decisions); [McKinsey 2011](https://www.mckinsey.com/business-functions/strategy-and-corporate-finance/our-insights/playing-war-games-to-win)
- Real local data plus stakeholder focus groups gave SPENT credibility. — [Wikipedia Spent](https://en.wikipedia.org/wiki/Spent_(video_game))
- A free, playable web build drives adoption. — [Game Developer Mini Metro](https://www.gamedeveloper.com/audio/postmortem-dinosaur-polo-club-s-i-mini-metro-i-)

### Inferences
- **Concrete mapping to the Major Decision Simulator:**
  1. **Vital-signs strip per world.** Cash runway, net worth, time (hours per week), risk exposure and stress (emotional cost). Like Frostpunk's bars, with warning zones and a grace-period concept.
  2. **Lens switcher.** One isometric diorama per world recolors by lens (Cities: Skylines info views).
  3. **Synced timeline scrubber across parallel worlds,** plus play/pause/speed. A gap in entertainment sims and a differentiator.
  4. **Preview before commit.** Hovering a choice shows deltas (Islanders, Into the Breach).
  5. **Storyteller presets for risk events.** "Calm", "Realistic" and "Stress test", scaled to each world's buffer (RimWorld), with a narrative event log (DF Legends, Frostpunk Vigents).
  6. **Red-team round** (McKinsey war games): the system plays the adverse case for each world.
  7. **Debrief view** explaining what drove the differences between worlds (military and corporate debrief practice).
  8. **Explicit irreversibility and uncertainty labels.** Show ranges when uncertainty is high.
- **Main pitfalls:**
  - false precision
  - optimism bias (upside-only modeling)
  - gamified "score chasing" that overrides personal values (e.g., always picking the highest net worth while ignoring emotional cost)
  - randomness that feels arbitrary
  - overclaiming educational or behavioral impact

### Gaps
- Two Point Hospital/Campus, Capitalism Lab, SimCity and Victoria-series dashboards were not specifically researched. Their patterns (advisors, finance ledgers, charts) are assumed common but are uncited here.
- No user research on consumers using sims for real personal decisions was found.
