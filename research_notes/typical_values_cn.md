# Typical values for the CN locale (`cn-2026.11`): sourced figures

Researched 2026-11-18 for the typical-values table in `docs/product-manual-v2.md` §6.15.1 and the Job change pack (§7.4). Housing prices, LPR and 公积金 loan rates are in `Decision simulation market research/china_market.md` and are not repeated here.

**Status labels.** `cited` = I read the figure in a primary release or in a named report or press reprint of it. `to_verify` = only a secondary mention (a news summary of a report I could not open, or a source that disagrees with another). `not_found` = nothing usable found. `assumption` / `extrapolated` = the number in the proposed table is my construction; the reason is given.

**Mean vs median, offered vs actual.** NBS wage figures are **means of actual annual pay** (wages, bonuses and allowances, before the employee's tax, social insurance and housing fund). Recruitment-platform figures (智联招聘) are **posted offer pay per month**, usually excluding year-end bonus, and lean toward white-collar postings in big cities. 麦可思 graduate figures are **actual mean monthly income six months after graduation**.

---

## Summary: what's well-sourced and what's weak

**Well-sourced (primary, recent):**
- National average wages for 2025: non-private, private and 规模以上企业, by occupation, region and industry (NBS, May 2026).
- Hours: 48.3 h/week in enterprises, October 2026 (NBS monthly release).
- Unemployment: 5.1% in October 2026. The 30–59 age group was 3.9% in Q3 2026 (NBS).
- Urban per-capita consumption for 2025, total and by category (NBS).
- Rent per ㎡ for 319 cities, October 2026 (中国房价行情 creprice.cn). 中指研究院 rent levels for the top cities, Sep–Oct 2026.
- Social insurance contribution bases for 2026 in Beijing, Shanghai and Sichuan/Chengdu (official notices, as reprinted). Shanghai housing-fund rate bands.
- Graduate starting pay by city tier for the class of 2025 (麦可思, via 第一财经).
- Raise budgets: 51job (2025 actual and 2026 forecast, by industry), Mercer and WTW (secondary press).

**Weak or missing:**
- **Salary by age band:** no Chinese source found that publishes pay by 25–29 / 30–34 / … bands. The proposed table uses 麦可思 for 22–25 and assumed multipliers for the other bands.
- **Salary by city tier, 2025–26:** 智联's quarterly 38-city salary report has not been seen in coverage since 2024 Q3. City-tier P50 values combine 2024 智联 city figures, 2025 city average wages (from social-insurance base notices) and the 智联 percentile ratios.
- **Months of pay per year:** no survey gives "number of months" by employer type. There are only year-end-bonus amount surveys and single-company anecdotes.
- **Big-tech hours, layoff rates, involuntary job-loss rates:** no credible survey found. Defaults are assumptions anchored to the national hours figure, unemployment rates and 51job turnover.
- **Savings by age:** no national source gives savings by age. Only a convenience-sample online survey and household-level medians of unclear date.
- **Commute for tier-2/3 cities:** the 中规院 commute report covers only 45 cities with metro systems. Tier-3 values are extrapolated.
- **Hangzhou and Wuhan contribution bases:** not found for 2025 or 2026.

---

## 1. Gross monthly salary

### 1a. NBS 2025 average annual wages (means, actual pay)

| Value | Unit | Measures | Period | Source | Status |
|---|---|---|---|---|---|
| 129,441 (+4.3% nominal) | CNY/yr | Urban **non-private** units, mean | 2025 | NBS, 2025年城镇单位就业人员平均工资, released 2026-05-15 — https://www.stats.gov.cn/sj/zxfbhjd/202605/t20260515_1963706.html | cited |
| 71,590 (+3.0%) | CNY/yr | Urban **private** units, mean | 2025 | same | cited |
| 106,080 (+3.5%) | CNY/yr | 规模以上企业 (all occupations), mean | 2025 | same | cited |
| 210,016 / 155,491 / 94,936 / 79,857 / 80,739 | CNY/yr | 规模以上企业 by occupation: middle+ managers / professional-technical / clerical / production-and-life services / production-manufacturing | 2025 | same | cited |
| 149,902 / 102,645 / 114,989 / 103,803 | CNY/yr | Non-private by region: East / Central / West / Northeast | 2025 | NBS tables — https://www.stats.gov.cn/xxgk/sjfb/zxfb2020/202605/t20260515_1963707.html | cited |
| 80,149 / 58,627 / 60,923 / 54,430 | CNY/yr | Private by region: East / Central / West / Northeast | 2025 | same | cited |
| 248,752 / 128,166 | CNY/yr | 信息传输、软件和信息技术服务业: non-private / private | 2025 | same | cited |
| 211,164 / 140,451 | CNY/yr | 金融业: non-private / private | 2025 | same | cited |
| 242,019; managers 472,496; professionals 275,504 | CNY/yr | 规模以上企业, IT/software industry, all / by occupation | 2025 | same (table 7) | cited |
| 117,017 / 83,745 / 95,942 / 91,712 | CNY/yr | 规模以上企业 all occupations: East / Central / West / Northeast | 2025 | same | cited |

Note: NBS "wage" includes the employee's own social insurance, housing fund and tax, so it is gross pay. Coverage is legal-person units with 5+ employees. 个体户 and flexible workers are excluded.

### 1b. City-level average wages (means, actual pay; derived from social-insurance base notices)

| Value | Unit | Measures | Period | Source | Status |
|---|---|---|---|---|---|
| 12,577 | CNY/month | Shanghai 全口径城镇单位就业人员月平均工资 (cap 37,731 = 3×) | 2025 | Shanghai notice 2026-08-18, as reprinted by Kaizen 啓源 — https://www.kaizencpa.com/download/china/2026%20Shanghai%20New%20Social%20Security%20&%20HPF%20Base%20Rules(CHS).pdf | cited (consultancy reprint) |
| ≈12,116 | CNY/month | Beijing 全口径 mean, **derived** as 2026 SI cap 36,348 ÷ 3 | 2025 | 北京日报 reprint of 北京市人社局等 notice, 2026-08-21 — https://news.bjd.com.cn/2026/08/21/11925637.shtml | derived from cited |
| 14,755 | CNY/month | Shenzhen 在岗职工月平均工资 (basis of the housing-fund cap 44,265 = 3×) | 2024 | 深圳本地宝 summary of 公积金中心 notice — https://m.bendibao.com/ (search result) | to_verify |
| 7,831 | CNY/month | Sichuan province 全口径 mean (basis for flexible workers' medical contributions) | 2025 | 成都发布 via 澎湃, 2026-09-11 — https://m.thepaper.cn/newsDetail_forward_34052402 | cited |
| 7,073 | CNY/month | Shanxi province 全口径 mean | 2025 | 新京报 via 新浪, 2026-09-14 — https://news.sina.cn/2026-09-14/detail-iniruxus9364486.d.html | cited (press) |
| Anhui 21,772 / Shandong 22,863 / Liaoning 22,665 SI caps → ≈7,257 / 7,621 / 7,555 | CNY/month | Provincial 全口径 mean, **derived** as cap ÷ 3 | 2025 | same 新京报 article | derived |

### 1c. Recruitment-platform offer pay (智联招聘《中国企业招聘薪酬报告》)

| Value | Unit | Measures | Period | Source | Status |
|---|---|---|---|---|---|
| Mean 10,058; **P25 6,000 / P50 8,000 / P75 11,665** | CNY/month | 38-city offered pay | 2024 Q3 | 智联 report text, mirrored at https://www.sdyanbao.com/detail/823611 | cited |
| Hangzhou mean 11,662 / median 9,500; Guangzhou mean 10,998 / median 9,000; SH/BJ/SZ mean >12,000 and median >10,000 | CNY/month | Offered pay by city | 2024 Q3 | same | cited |
| Shanghai 13,617; Beijing 13,316; Shenzhen 12,751 (means) | CNY/month | Offered pay | 2024 Q1 | 第一财经 — https://www.yicai.com/news/102050714.html | to_verify (search summary) |
| Shanghai 13,888; Beijing 13,552; Shenzhen 13,067; Hangzhou 12,143; Chengdu 9,881; 38-city mean 10,420, median 8,166 | CNY/month | Offered pay | 2023 Q4 | 网易 reprint — https://www.163.com/dy/article/INFLD0B4051492T3.html | to_verify |
| 2025 / 2026 city-level editions | — | — | — | Only "人才市场热点快报" found for 2025 Q4 and 2026 Q3, with no city table | not_found |

**Ratios used later:** P25/P50 = 0.75 and P75/P50 = 1.46 (38-city, 2024 Q3). Median/mean = 0.80 (38-city), 0.81–0.82 (Hangzhou, Guangzhou).

### 1d. Graduate starting pay (麦可思, actual mean, 6 months after graduation)

| Value | Unit | Measures | Period | Source | Status |
|---|---|---|---|---|---|
| 6,435 | CNY/month | All bachelor's graduates, mean | Class of 2025 (2026 report) | 第一财经 — https://www.yicai.com/news/103278110.html | cited |
| 8,051 / 6,622 | CNY/month | Bachelor's graduates working in tier-1 / new tier-1 cities | Class of 2025 | 第一财经 — https://www.yicai.com/news/103328302.html | cited |
| 15% / 26% / 59% | share | Bachelor's grads working in tier-1 / new tier-1 / tier-2-3-and-below cities | Class of 2025 | same | cited |
| ≈5,940 | CNY/month | Bachelor's grads in tier 2/3 and below, **derived**: (6,435 − 0.15×8,051 − 0.26×6,622) / 0.59 | Class of 2025 | derived from the two rows above | extrapolated |
| 6,199; tier-1 7,885; new tier-1 6,543 | CNY/month | Same measures, previous class | Class of 2024 | 第一财经 — https://www.yicai.com/news/102728417.html | to_verify (search summary) |
| 4,595 | CNY/month | 高职 (vocational) graduates | Class of 2022 | 界面 (search summary) | to_verify (old) |
| Top majors +130–133% after 5 years | growth | Pay growth from graduation to 5 years on, best majors (能源动力类, 电子信息类) | Class of 2020 | https://www.yicai.com/news/103269694.html | cited (upper bound only, not the average) |

### 1e. Salary by age band

| Item | Status |
|---|---|
| Pay by age band (18–21 … 40–45) from NBS, 智联, 猎聘, BOSS直聘 or CFPS summaries | **not_found**. NBS publishes no age split in its wage releases; platform age splits were not found in 2024–26 coverage. |
| Closest proxies | 22–25: 麦可思 graduate pay above. Shape: 麦可思 five-year growth (top majors +130%) as an upper bound. Workforce average age ≈ 38–40 (中央财经大学《中国人力资本报告2025》, secondary). |

---

## 2. Months of pay per year (13th month / year-end bonus)

| Value | Unit | Measures | Period | Source | Status |
|---|---|---|---|---|---|
| 58.6% expect a bonus; mean ≈ 9,171 CNY (2024: 37.8%, 6,091 CNY) | share, CNY | 智联 white-collar winter survey: share expecting a year-end bonus, and its average amount | 2025 vs 2024 | 新京报 coverage — https://www.bjnews.com.cn/detail-1770818117129040.html | to_verify (dates in coverage inconsistent) |
| 26% got no bonus; ~half of bonuses = 1–2 months' pay | share | Unnamed HR-agency survey, 2025 | 2025 | Secondary summary (Outsight China Daily / SCMP) — https://www.scmp.com/economy/china-economy/article/3342055/chinas-companies-cut-back-year-end-bonuses-profit-margins-narrow | to_verify |
| JD: 92% got a full or above-target bonus; some 采销 staff ≈ 25 months; ByteDance bonus pool +35% | anecdote | Single big-tech companies | 2025 | The Star / Yahoo Finance — https://www.thestar.com.my/business/business-news/2026/01/09/massive-year-end-bonuses-at-chinese-internet-tech-companies | to_verify (single firms, not typical) |
| Civil servants: 年终一次性奖金 ≈ one month of basic salary | months | Policy norm | — | not seen this session | to_verify |
| Survey of "months per year" by employer type (private / big tech / SOE) | — | — | — | — | **not_found** |

---

## 3. Annual raise

| Value | Unit | Measures | Period | Source | Status |
|---|---|---|---|---|---|
| 4.3% → 4.1% → 4.0% (est.) | % | 51job average raise, 2024 → 2025 → 2026 forecast | 2024–2026 | 51job《2026离职与调薪调研报告》, via China Briefing — https://www.china-briefing.com/news/chinas-labor-market-in-2026-wage-mobility-talent-map/ | cited (secondary table) |
| **42.8%** (2024: 44.8%) | share of firms | Firms that gave any raise in 2025 | 2025 | same | cited (secondary) |
| High tech 4.9%; pharma 4.4%; manufacturing 4.3%; finance 3.5%; real estate 2.9% (2026 est.: 4.9 / 4.3 / 4.3 / 3.2 / 2.8) | % | 51job raise by industry, 2025 | 2025 | same | cited (secondary) |
| R&D / professional roles 5.3%; frontline 4.1%; new tier-1 cities ≈ 4.1% (≈ tier 1) | % | 51job by role and city tier | 2025 | same | cited (secondary) |
| 3.8% actual 2025; 4.0% forecast 2026; high tech 4.9%; 91% of firms plan raises | % | Mercer China Total Remuneration Survey (≈4,000 firms) | 2025–26 | Mercer press release via barchart — https://www.barchart.com/story/news/35746646/mercer-reveals-average-salary-in-china-set-to-increase-by-4-in-2026 | to_verify (page did not render; search summary) |
| 4.5% (2025) / 4.3% (2026) / 4.5% budget (2027) | % median | WTW Salary Budget Planning, 938 firms surveyed in Q2 2026 | 2025–27 | SCMP — https://www.scmp.com/economy/china-economy/article/3362254/chinas-hi-tech-boom-pushes-firms-boost-pay-2027-keeping-talent-priority | to_verify |
| 4.3% | % | Korn Ferry China 2026 forecast; 98% plan raises | 2026 | https://www.kornferry.com/zh/insights/articles/4- | to_verify |
| +3.0% private / +4.3% non-private | % nominal | NBS change in average annual wage (includes job changes and composition) | 2025 | NBS (row 1a) | cited |
| 44% of professionals expect no raise in 2026 | share | Hays Asia salary guide, China | 2026 | SCMP (search summary) | to_verify |

Caution: consultancy surveys (Mercer, WTW, Korn Ferry) over-sample large and multinational employers. 51job's "42.8% of firms raised pay" suggests the median employee at a typical private firm gets **0%** in many years.

---

## 4. Working hours

| Value | Unit | Measures | Period | Source | Status |
|---|---|---|---|---|---|
| **48.3** | h/week | 全国企业就业人员周平均工作时间 | Oct 2026 | NBS, 10月份国民经济运行 (2026-11-16) — https://www.stats.gov.cn/sj/zxfb/202611/t20261116_1965844.html | cited |
| 48.0 | h/week | Same, Jan–Apr 2026 | 2026 | NBS press briefing (via 经济观察报) | to_verify |
| 48.6 (2024: 49.0; 2023: 49.0) | h/week | Same, full-year average | 2025 | 经济观察报 — https://www.eeo.com.cn/2026/0122/781993.shtml; hk01 | to_verify (two consistent secondary sources) |
| 44 | h/week | Legal standard (劳动法 art. 36) | — | as cited by the coverage above | to_verify |
| Hours for internet / big tech, or by industry from 《中国劳动统计年鉴》 | — | — | — | Only "996 = 72 h" descriptions and a 2019 crowd-sourced spreadsheet (The China Project) | **not_found** |

Scope: the NBS hours series covers urban enterprise employees only (no flexible workers, no government bodies).

---

## 5. Commute

| Value | Unit | Measures | Period | Source | Status |
|---|---|---|---|---|---|
| 77% | share | Commuters within 45 min one way, average of 45 major (metro) cities | 2024 | 中国城市规划设计研究院《2025年中国主要城市通勤监测报告》(published 2025-12-29), via 第一财经 — https://www.yicai.com/news/102978803.html and 新华网 — https://www.news.cn/local/20260113/577d500f307f4fcbb606e72cd1c853af/c.html | cited |
| **47** | min one way | Beijing average commute (longest in China); 29% commute >60 min; average distance 11.6 km | 2024 | same (第一财经) | cited |
| ≈33 | min one way | Shenzhen average commute; 81% within 45 min | 2024 | China Daily — https://govt.chinadaily.com.cn/s/202601/21/WS697045de498e23165e06cf00/shenzhen-leads-chinas-megacities-in-commuting-efficiency.html | cited (press) |
| 9.6 km (Shanghai 9.8, Chongqing 9.7) | km | Average commute distance in 超大城市 | 2024 | 第一财经 | cited |
| 36 / 40 / 36 | min one way | Average of all major cities / 超大城市 / 特大城市 | 2022 | Same report series (2023 edition), via 界面 — https://www.jiemian.com/article/9949227.html | to_verify (older edition) |
| 35 | min | Hangzhou (shortest of the 14 特大城市) | 2022 | 杭州网 — https://hznews.hangzhou.com.cn/chengshi/content/2023-04/12/content_8511424.htm | to_verify |
| 153 min, 52.6 km | min one way | Cross-city "心到心" commuters (≈10% of the ~4% who commute between cities) | 2024 | 第一财经 | cited |
| Minutes for cities without metro (tier 3 and below) | — | — | — | — | **not_found** |

---

## 6. Rent

| Value | Unit | Measures | Period | Source | Status |
|---|---|---|---|---|---|
| Shanghai 93.13; Beijing 92.21; Shenzhen 77.15; Hangzhou 54.34; Guangzhou 50.01; Nanjing 41.74; Wuhan 37.50; Chengdu 33.92; Tianjin 33.64; Suzhou 31.98; Changsha 26.78; Xi'an 26.15; Chongqing 24.32; Zhengzhou 21.57 | CNY/㎡/month | Average residential listing rent | Oct 2026 | 中国房价行情 creprice.cn city rent ranking, 319 cities — https://m.creprice.cn/?statType=lease | cited |
| 1,800 | CNY/month | National median rent per listing | Oct 2026 | same | cited |
| Group stats (my calculation from the 319-city list): tier 1 (BJ/SH/SZ/GZ) mean 78.1, median 84.7; new tier 1 (15 cities) mean 31.2, median 26.8; tier 2 (30 cities) mean 23.1, median 22.4; all other 270 cities median 15.3 (P25 13.6, P75 17.8) | CNY/㎡/month | Average rent by tier | Oct 2026 | derived from creprice | extrapolated (tier lists = 第一财经 新一线 grouping from memory; replace with the game's city→tier list) |
| Shanghai 85.04; Shenzhen 83.21; Beijing 80.78; Guangzhou 47.31; 50-city average 33.87 (−2.02% YoY) | CNY/㎡/month | 中指研究院 50-city residential rent | Oct 2026 | via 21经济网 / 搜狐 — https://m.21jingji.com/article/20261109/herald/1b5fb9fa7ee078c4ec9c5ab89dc989ab.html | to_verify (secondary) |
| SH/SZ/BJ >80; HZ/GZ 45–50; 8 cities 30–40; 27 cities 20–30; 10 cities <20 | CNY/㎡/month | 中指 50-city distribution | Sep 2026 | 中指《2026三季度中国住房租赁市场总结》 — https://www.sohu.com/a/1088479976_415900 | cited |
| Whole flat 5,000–5,500; shared room 2,000–2,500 | CNY/month | Average rent paid by young renters in Shanghai (自如 and others) | 2024 | 南方都市报 via 东方财富 — https://finance.eastmoney.com/a/202507103453167444.html | to_verify |
| One-bedroom / shared-room rent by city tier as a published table | — | — | — | — | **not_found** (built from ㎡ rents below) |

---

## 7. Living costs (excluding rent)

| Value | Unit | Measures | Period | Source | Status |
|---|---|---|---|---|---|
| 35,869 (居住 8,095) | CNY/person/yr | Urban per-capita consumption spending (居住 = housing, including imputed rent) | 2025 | NBS 2025年居民收入和消费支出情况 (2026-01-19) — https://www.stats.gov.cn/xxgk/sjfb/zxfb2020/202601/t20260119_1962321.html | cited |
| **27,774 → 2,315/month** | CNY | Urban per-capita consumption **excluding 居住** (35,869 − 8,095) | 2025 | derived from NBS | derived from cited |
| Food 10,155; clothing 1,941; household goods 2,033; transport & communication 5,251; education, culture & recreation 4,298; health 2,932; other 1,164 | CNY/person/yr | Urban breakdown | 2025 | same | cited |
| 29,476 / 20,259 | CNY/person/yr | National / rural per-capita consumption | 2025 | same | cited |
| 56,502 (median 51,115) | CNY/person/yr | Urban per-capita disposable income | 2025 | same | cited |
| Beijing 50,667 (居住 19,433 → excl. housing 31,234 = 2,603/month); Shanghai 54,765; Zhejiang 47,551; Tianjin 37,147; Fujian 35,631; Tibet 20,501 (lowest) | CNY/person/yr | Per-capita consumption by province (all residents) | 2025 | 《中国统计年鉴2026》 via 虎嗅 — https://m.huxiu.com/article/4901979.html | to_verify (press, original table not seen) |
| City-level consumption for Shenzhen, Hangzhou, Chengdu, Wuhan | — | — | — | — | not_found (use municipal 统计公报) |

Caveat: per-capita figures average over children and retirees. A working single adult's own spending is likely higher, which is why the proposed defaults apply an uplift.

---

## 8. Savings

| Value | Unit | Measures | Period | Source | Status |
|---|---|---|---|---|---|
| 62.3% (Q2: 63.8%; 2024 Q3 peak 64%) | share | Urban depositors who "prefer more saving" | 2025 Q3 | PBoC 城镇储户问卷调查, via 第一财经 — https://www.yicai.com/news/102888536.html | to_verify |
| ≈118,000 | CNY/person | Household deposits per capita (mean, all ages); household deposits +14.64 trillion in 2025 | end-2025 | PBoC 2025 financial statistics, via 界面 — https://m.jiemian.com/article/13897252.html | to_verify |
| 36.5% | share | Urban saving rate implied by NBS: 1 − 35,869 / 56,502 | 2025 | derived from NBS | derived from cited |
| 87,000 | CNY | Household deposit median (CHFS, 西南财大) | year unclear | hk01 — https://global.hk01.com/即时中国/60395152/ | to_verify (likely old) |
| Median 200–300k; 30% above 500k; "savings rise with income and years worked, not clearly with age" | CNY | Young adults (00后 to 85后), 1,825 online respondents, skewed to big cities | 2025 | DT商业观察 × 第一财经《2025年轻人存钱小调研》 — https://www.digitaling.com/articles/1378236.html | to_verify (convenience sample, biased upward) |
| Savings by age band from a national probability survey | — | — | — | — | **not_found** |

---

## 9. Layoff / job-loss risk

| Value | Unit | Measures | Period | Source | Status |
|---|---|---|---|---|---|
| 5.1% (Jan–Oct average 5.2%) | % | 全国城镇调查失业率 | Oct 2026 | NBS — https://www.stats.gov.cn/sj/zxfb/202611/t20261116_1965844.html | cited |
| 3.9% each month of Q3; Q1–Q3 average 4.1% | % | Urban 30–59 unemployment | Q3 2026 | NBS 解读 (2026-10-20) — https://www.stats.gov.cn/xxgk/jd/sjjd2020/202610/t20261019_1965632.html | cited |
| 14.9% / 7.1% / 4.0% | % | 16–24 / 25–29 / 30–59 (excluding students) | Jun 2026 | 澎湃 — https://www.thepaper.cn/newsDetail_forward_33621182 | to_verify |
| 16.9% / 7.7% | % | 16–24 / 25–29 (25–29 highest since the series began in Dec 2023) | Mar 2026 | 澎湃 / hk01 | to_verify |
| 16.5% / 6.9% | % | 16–24 / 25–29 | Dec 2025 | hk01 / 界面 | to_verify |
| 5.2% | % | Full-year average unemployment | 2025 | 经济观察报 | to_verify |
| 14.8% (2024 15.3%; 2023 16.6%) | % | 51job overall employee turnover (all reasons, voluntary + involuntary); catering/hotel 16.5%, manufacturing 15.7%, real estate 15.4% | 2025 | 51job via 新京报 / Deep News — https://www.itiger.com/news/1105331058 | cited (secondary) |
| 12.7% | % | 51job **voluntary** turnover | 2022 | 界面 — https://m.jiemian.com/article/8687299.html | to_verify (old) |
| Annual involuntary job-loss (layoff) rate, overall or by employer type | — | — | — | — | **not_found**. Proxies: 30–59 unemployment (a stock, not a flow) and 51job total turnover minus voluntary turnover (2022 ≈ 3–5 pp, not confirmed) |

---

## 10. Social insurance and housing fund

### Employee rates

| Item | Value | Source | Status |
|---|---|---|---|
| Pension, employee | 8% (employer 16%) | 国办发〔2019〕13号《降低社会保险费率综合方案》, as quoted; Guangzhou gov page shows 8% / 16% for 2025-07 to 2026-06 — https://www.gz.gov.cn/zwfw/zxfw/sbfw/content/post_10510453.html | cited |
| Medical, employee | 2% | not seen in a 2025–26 source this session | to_verify |
| Unemployment, employee | 0.5% (Beijing, Shanghai are commonly 0.5%); **Shenzhen 0.2%** (employer 0.8%) | Shenzhen: 深圳本地宝 summary; Beijing/Shanghai: not seen | to_verify |
| Housing fund | Minimum 5% each side (住房公积金管理条例 art. 18). Shanghai basic rate 5–7% plus supplementary 1–5%. Shenzhen 5–12% | 条例 art. 18 via search; Shanghai: Kaizen PDF above; Shenzhen: bendibao | 5% floor cited; 12% cap to_verify (建金管〔2005〕5号 not seen) |
| Flexible-worker reference (Beijing) | Pension 20%, unemployment 1% of the chosen base | 北京日报, 2026-08-21 | cited |

### Contribution base caps and floors (CNY/month)

| City | Year (effective) | SI cap | SI floor | Housing-fund cap / floor | Source | Status |
|---|---|---|---|---|---|---|
| Beijing | 2026 (from 2026-07) | 36,348 | 7,270 | — | 北京日报 — https://news.bjd.com.cn/2026/08/21/11925637.shtml | cited |
| Beijing | 2025 (from 2025-07) | 35,811 | 7,162 | — | same | cited |
| Shanghai | 2026 (2026-07 to 2027-06) | 37,731 | 7,546 | 37,731 / 2,740 | Kaizen PDF (above); 新京报 | cited |
| Shenzhen | 2025 (from 2025-07) | Pension 27,549; medical 33,666 | Pension 4,775; medical 6,733 | 44,265 / 2,360 (staff hired before 2025-03) or 2,520 (after) | Guangdong 人社厅 figures via 深圳本地宝 — https://m.bendibao.com/bsy617886.html | to_verify; 2026 not found |
| Chengdu (Sichuan rule) | 2026 | 23,493 | 4,699 | — | 成都发布 via 澎湃 (page also shows 22,938 once, inconsistent) | cited |
| Chengdu (Sichuan rule) | 2025 | 22,555 | 4,511 | — | 惠城律师 site | to_verify |
| Hangzhou (Zhejiang rule) | 2025 / 2026 | — | — | — | Zhejiang 2025 rule = floor 60% of the 2023 wage, cap 300% of the 2024 wage (经济观察报); no amounts found | not_found |
| Wuhan (Hubei rule) | 2025 / 2026 | — | — | — | Only "floor rose 4 CNY in 2025" | not_found |

General rule: cap = 300% and floor = 60% of the previous year's 全口径 average wage. Housing-fund floor = local minimum wage.

---

## Proposed default table (`locales/cn.json` → `typical`)

Conventions:
- **Gross monthly salary** = base monthly pay before deductions, **excluding** year-end bonus. Annual pay = monthly × months per year.
- P50 is the default. min / max = P25 / P75 unless noted.
- City tiers: T1 北上广深 · N1 new tier 1 (杭州 成都 武汉 南京 苏州 西安 重庆 天津 长沙 郑州 东莞 无锡 宁波 青岛 合肥) · T2 other provincial capitals and large prefecture cities · T3 tier 3 and below.

### A. Salary, city tier × age band (CNY/month, P50 [P25–P75])

| Age | T1 | N1 | T2 | T3 |
|---|---|---|---|---|
| 18–21 | 5,200 [3,900–7,600] | 4,300 [3,200–6,300] | 3,500 [2,600–5,100] | 2,600 [2,000–3,800] |
| 22–25 | 7,600 [5,700–11,100] | 6,200 [4,700–9,100] | 5,000 [3,800–7,300] | 3,800 [2,900–5,500] |
| 26–29 | 9,500 [7,100–13,900] | 7,800 [5,900–11,400] | 6,300 [4,700–9,200] | 4,800 [3,600–7,000] |
| 30–34 | 10,900 [8,200–15,900] | 9,000 [6,800–13,100] | 7,200 [5,400–10,500] | 5,500 [4,100–8,000] |
| 35–39 | 11,400 [8,600–16,600] | 9,400 [7,100–13,700] | 7,600 [5,700–11,100] | 5,800 [4,400–8,500] |
| 40–45 | 10,900 [8,200–15,900] | 9,000 [6,800–13,100] | 7,200 [5,400–10,500] | 5,500 [4,100–8,000] |

Status: **extrapolated** throughout. How each part was built:
- **26–29 anchor per tier.** T1 9,500: 2025 city means (SH 12,577, BJ ≈12,116, including bonus) × 0.80 median/mean (智联) ≈ 9,900, net of a 13th month ≈ 9,200. 智联 SH/BJ/SZ offer medians were >10,000 in 2024. N1 7,800: 智联 Hangzhou median 9,500 is the top of the band; Chengdu/Wuhan offer means ≈9,900–10,000 × 0.8. T2 6,300: provincial 全口径 means ≈7,100–7,800 × 0.8, plus capital-city uplift. T3 4,800: 2025 private-unit means of 4,900–6,700/month by region (NBS).
- **Age multipliers (assumption):** 0.55 / 0.80 / 1.00 / 1.15 / 1.20 / 1.15. The 22–25 band is checked against 麦可思 class-of-2025 pay (T1 8,051, N1 6,622, T2/T3 ≈5,940 for bachelor's graduates only; the band also includes vocational and non-graduate workers, so it sits a little lower). The 30+ multipliers have no source and need a real age–earnings profile (for example CFPS or CHIP microdata).
- **P25/P75:** P50 × 0.75 and × 1.46, from 智联 38-city 2024 Q3 offer-pay percentiles, applied to every cell (extrapolated).

### B. Industry trait (applies on top of the salary table)

| Trait | Salary multiplier | Months/yr (default, min–max) | Raise/yr triangular (min, mode, max) | Hours/week (default, min–max) | Layoff probability/yr (default, min–max) | Probation (months) | Status and reason |
|---|---|---|---|---|---|---|---|
| `other` (typical private) | ×1.0 | 13 (12–14) | (0%, 2%, 6%) | 48 (44–55) | 5% (2–8%) | 3 | Hours: NBS 48.3 h (cited). Raise: 51job 2025 shows 4.1% average but only 42.8% of firms raised, and NBS private wages grew 3.0% → mode 2%. Months: 智联 2025 average bonus ≈ 9k ≈ 1 month, with ~40% getting none. Layoff: assumption, 30–59 unemployment 3.9–4.1% and 51job turnover 14.8%. |
| `big_company` (大厂 / internet) | ×1.4 | 15 (13–18) | (0%, 4%, 10%) | 55 (48–66) | 8% (4–15%) | 6 | Multiplier: NBS IT private / all private = 128,166 / 71,590 = 1.79, but that includes composition effects, so 1.4 is used (assumption). Raise: 51job/Mercer high tech 4.9%. Months, hours and layoff: **assumption**; no survey found ("996" = 72 h is the upper tail). |
| `state_job` (SOE / 事业单位 / civil service) | ×0.9 | 13 (13–14) | (1%, 3%, 5%) | 42 (40–48) | 1% (0.5–2%) | 6 (civil service 12) | Raise: NBS non-private 2025 +4.3%, education +5.8%. Months: 年终一次性奖金 ≈ 1 month (to_verify). Hours and layoff: assumption. Probation: 公务员法 one-year probation (to_verify). |
| `startup` | ×1.1 | 12 (12–13) | (0%, 3%, 12%) | 52 (45–66) | 12% (6–25%) | 3 | All assumption. Layoff includes the firm failing. |

Probation caps under 劳动合同法 art. 19 (to_verify): contract 3 months–1 year → ≤1 month; 1–3 years → ≤2 months; ≥3 years or open-ended → ≤6 months.

### C. City tier: rent, living costs, commute

| Key | T1 | N1 | T2 | T3 | Status and reason |
|---|---|---|---|---|---|
| Rent, one-bedroom (CNY/month) | 4,200 (2,800–7,000) | 1,800 (1,100–3,000) | 1,100 (700–1,700) | 800 (500–1,200) | **Extrapolated**: creprice Oct 2026 tier ㎡ rents (T1 ≈85, N1 ≈27–31, T2 ≈23, T3 ≈15) × 40 ㎡ × 1.2 small-unit premium (assumption). T1 cross-checked against 自如 Shanghai whole-flat 5,000–5,500 (to_verify). Guangzhou (50/㎡) sits near the T1 min. Hangzhou (54/㎡) sits near the N1 max. |
| Rent, room in a shared flat (CNY/month) | 2,000 (1,400–3,200) | 900 (600–1,500) | 600 (400–900) | 450 (300–700) | **Extrapolated**: ≈0.45–0.5 × one-bedroom, from the 自如 Shanghai ratio (2,000–2,500 shared vs 5,000–5,500 whole flat). |
| Living costs excluding rent (CNY/month, one working adult) | 3,500 (2,500–5,500) | 2,800 (2,000–4,500) | 2,300 (1,600–3,500) | 1,800 (1,200–2,800) | **Extrapolated**: NBS 2025 urban per-capita consumption excluding 居住 = 2,315/month (cited). Beijing = 2,603 (to_verify). ×1.3 working-adult uplift for T1 and N1 (assumption). T2 ≈ the national urban figure. T3 ≈ between the urban non-housing figure (2,315) and total rural spending (20,259 / 12 = 1,688, including housing). |
| Commute, one way (min, P50) | 42 (25–75) | 36 (20–60) | 30 (15–50) | 22 (10–40) | T1: Beijing 47, Shenzhen 33 (2024, cited); 超大城市 40 (2022, to_verify). N1: 特大城市 36 (2022), Hangzhou 35. T2/T3: **extrapolated** (not covered by the report). Monthly time ≈ minutes × 2 × 21.7 workdays. |

### D. Age band: savings, used only when the player skips the savings question (CNY, liquid savings)

| Age | P50 | P25–P75 | Tap-question bucket at P50 |
|---|---|---|---|
| 18–21 | 5,000 | 0–20,000 | <¥50k |
| 22–25 | 30,000 | 10,000–80,000 | <¥50k |
| 26–29 | 80,000 | 30,000–180,000 | ¥50–200k |
| 30–34 | 150,000 | 50,000–350,000 | ¥50–200k |
| 35–39 | 200,000 | 70,000–450,000 | ¥200–500k |
| 40–45 | 250,000 | 80,000–550,000 | ¥200–500k |

Status: **assumption**. Reasoning: the urban saving rate is ≈36% of disposable income (NBS 2025, derived). A T2 worker at the table A salary saves roughly ¥1.5–2.5k/month after rent. Savings are drained around age 28–35 by home down payments and weddings, so liquid savings flatten after 30. Upper anchors: the DT商业观察 2025 sample median of 200–300k (biased toward big-city white-collar workers) and PBoC household deposits ≈118k per capita (all ages, mean). Replace this table with CHFS microdata if it becomes available.

### E. Other parameters touched by this research (update to §6.15)

| Parameter | Current manual value | Proposed | Status |
|---|---|---|---|
| Salary raise, Stay | triangular(0%, 3%, 6%) | Per trait, table B (`other` = (0%, 2%, 6%)) | Informed by 51job and NBS (cited) |
| Employee SI pension / medical / unemployment | 8% / 2% / 0.5% | Keep. Shenzhen unemployment 0.2% | 8% cited; 2% and 0.5% to_verify |
| Housing fund | 7% (5–12%) | Keep. Shanghai basic is capped at 7%; above that is supplementary | 5% floor cited; 12% cap to_verify |
| Contribution base cap / floor | City table | BJ 36,348 / 7,270; SH 37,731 / 7,546; Chengdu 23,493 / 4,699 (2026). Shenzhen pension 27,549 / 4,775 (2025). Hangzhou and Wuhan: use cap = 3 × and floor = 0.6 × the provincial 全口径 average | BJ, SH, Chengdu cited; SZ to_verify; HZ and WH not_found |
| Expense growth | 1%/yr | Keep. CPI Jan–Oct 2026 +0.9% YoY; October +0.7% (NBS) | cited |

---

## 11. Pack 2: 考研 / 考公 / 直接工作 (added 2026-11-19)

**Honesty note.** Two web-research attempts for this pack were cut off by network errors, so no new figures were read this session. Everything below that is not from §1d is an **assumption** until checked, and the app labels it that way (`locale-cn.ts` section E). Values to research first are marked "(to research)".

| Key (`locale-cn.ts`) | Value | Status | Basis |
|---|---|---|---|
| `FRESH_GRAD_PAY` T1 / N1 | 8,050 / 6,620 CNY/month | cited | 麦可思 class of 2025, §1d above |
| `FRESH_GRAD_PAY` T2 / T3 | 5,940 / 4,800 | assumption (T2 derived in §1d; T3 extrapolated) | §1d |
| Ranges for fresh-grad pay | ×0.75 … ×1.4 | assumption | Same spread idea as table A |
| `MASTER_PREMIUM` | ×1.25 (1.1–1.45) | assumption (to research: 麦可思 / 教育部 master's pay) | No source read this session |
| `CIVIL_PAY` by tier | 9,000 / 6,500 / 5,500 / 4,500 | assumption (to research) | No national table of new civil-servant pay is published; press anecdotes only |
| Contract post pay | 0.8 × civil (0.7–0.9) | assumption | Manual 7.5 S2 |
| `EXAM_PASS.postgradWritten` | 35% (20–50%) per attempt | assumption (to research: 考研 报名 vs 录取 counts by year) | "Prepared candidate" chance of clearing the line; national admissions are often reported as roughly a quarter to a third of registrations (to verify) |
| `EXAM_PASS.postgradInterview` | 80% (65–90%) | assumption | 复试 差额 ratios around 120% (to verify) |
| `EXAM_PASS.civilWritten` | 12% (5–25%) per yearly cycle | assumption (to research: 国考 招录 / 过审 / 参考 counts) | One yearly cycle covers 国考 + 省考 together; per-post ratios are far higher, but many registrants don't sit or don't prepare |
| `EXAM_PASS.civilInterview` | 35% (25–50%) | assumption | 面试 ratio usually 1:3 (to verify) |
| `GRAD_SCHOOL.tuitionPerYear` | 12,000 (8,000–25,000) | assumption | 学硕 ≈8,000; 专硕 often higher (to verify) |
| `GRAD_SCHOOL.stipendMonthly` | 600 (500–1,000) | to_verify | 研究生国家助学金 硕士 6,000/yr (policy, not re-read) plus top-ups |
| `GRAD_SCHOOL.months` | 33 (Sept → June of year 3) | to_verify | 学硕 3 years; 专硕 2–3 years |
| `PREP_COST` | 考研 6,000 (2,000–15,000); 考公 8,000 (3,000–20,000) | assumption | Course + books per attempt |
| `STUDENT_LIVING` | 2,000 / 1,700 / 1,500 / 1,300 | assumption | Campus spending excl. rent |
| `FAMILY_SUPPORT` | none 0 / some 0.8× / yes 1.4× student living | assumption (the band itself is the player's answer) | Allowance while studying, preparing and hunting for the first job |
| Exam calendar | 考研 初试 Dec, result Feb, 复试 result Apr, enrol Sept; 公考 笔试 Nov/Dec, result Jan, interview result Mar, start July | to_verify | Usual national calendars; provincial calendars differ |
| Rent after graduation | shared-room table C (`RENT_SHARED_ROOM`) | assumption | Fresh graduates usually share |

**Still to research:** 考研 registration and admission numbers 2024–2027; 国考 2025–2027 招录 / 过审 / competition ratios; master's vs bachelor's starting pay; new civil-servant pay by city tier; 事业单位 / 编外 pay; 16–24 unemployment for context.

## 12. Housing (Pack 3), researched 2026-11-19

Used in `app/src/content/locale-cn.ts` §F (`HOUSING_CITIES`, `HOUSING_DEFAULTS`, `FIRST_HOME_SUBSIDY`, …).

### 12a. Second-hand listing price per ㎡

| Value | Unit | Period | Source | Status |
|---|---|---|---|---|
| 深圳 67,326; 上海 60,392; 北京 53,849; 广州 38,171; 杭州 34,229; 南京 22,055 (also 厦门 31,264, 三亚 26,724, 福州 19,221, 东莞 18,996) | CNY/㎡ | Oct 2026 | creprice.cn city sale ranking — https://www.creprice.cn/rank/cityforsale.html | cited |
| 百城 average 12,376 (−0.61% MoM, −6.72% YoY); September 12,452 | CNY/㎡ | Oct 2026 | 中指研究院 via press — https://www.caiwennews.com/article/1703987.shtml | to_verify |
| 成都, 武汉, 西安, 重庆, 长沙, 郑州 | — | — | The creprice full list loads by script; not read | not_found |

**Proposed:** cited values for the six cities above. 成都 14,500, 武汉 13,500, 西安 14,000, 重庆 11,000, 长沙 10,000, 郑州 10,500, "其他二线" 11,000 and "三四线" 6,500 are **our estimates** (assumption), anchored on the 百城 average. Replace them when a city list is read (manual Q29). The flat size is 89㎡ (assumption).

### 12b. Rent per ㎡

From §6 above (creprice Oct 2026, cited): 上海 93.13, 北京 92.21, 深圳 77.15, 杭州 54.34, 广州 50.01, 南京 41.74, 武汉 37.50, 成都 33.92, 长沙 26.78, 西安 26.15, 重庆 24.32, 郑州 21.57. The tier-2 group mean is 23.1 and the median of the other 270 cities is 15.3 (derived, extrapolated). Monthly rent of the comparable flat = area × rent/㎡.

### 12c. Rates, down payment, taxes, fees

| Parameter | Value | Source | Status |
|---|---|---|---|
| LPR 1y / 5y+ | 3.0% / 3.5% (2026-10-20; next print 2026-11-20) | https://wallstreetcn.com/articles/3783979 | cited ([R-cn §5]) |
| Average new mortgage rate | ≈3.1% (Sep 2026, all new housing loans) | PBoC 2026 Q3 monetary policy report via https://news.bjd.com.cn/2026/11/12/12028039.shtml | cited (press quote) |
| Commercial spread used | LPR + 0 bp | — | assumption (actual new loans ≈ 3.1%, so 3.5% is conservative) |
| 公积金 first home >5y | 2.6% | [R-cn §5] | cited |
| Down payment | template 20%; national floor 15% | 2024-09-29 PBoC/NFRA notice [R-cn §5] | floor cited; 20% assumption |
| Deed tax (契税), individuals, since 2024-12-01 | ≤140㎡: 1% (any home); >140㎡: 1.5% only home / 2% second home | 财政部 税务总局 住建部 2024年第16号公告 — https://shanghai.chinatax.gov.cn/zcfw/zcfgk/qs/202411/t474016.html | cited |
| Agent fee (second-hand) | 北京链家 2% split 1%/1% since 2023-09; 广州 1.5% each side; reports of a 0.8% cap in some cities (no document) | https://www.jiemian.com/article/10164347.html | to_verify; buyer share 2% used (assumption, conservative) |
| Property fee | 20-city average ¥2.72/㎡/month (Dec 2025); tier 1 Jun 2026: 北京 ≈4.02, 深圳 4.00, 上海 3.55, 广州 2.88 | 中指 via https://www.cls.cn/detail/2243444; sina | to_verify; used 2.7 (tier 2–4) and 3.6 (tier 1) |
| **First-home interest subsidy** | State pays 1 pp/yr of interest on new commercial first-home loans, up to 5 years. Loan ≤ ¥1M, home ≤ 120㎡ and ≤ ¥1.5M; new and second-hand; 公积金 excluded; from 2026-10-01 for one year | 财金〔2026〕95号 — https://www.news.cn/fortune/20260929/3f405911d2f245529eb8c02687430034/c.html | cited |

### 12d. Assumptions kept from manual 6.15

Appreciation triangular(−6%, −1%, +3%)/yr (informed by NBS July 2026 second-hand YoY: tier-1 −3.7%, tier-2 −5.1%, tier-3 −5.8%). Rent change at renewal triangular(−3%, 0%, +3%) (中指 50-city rent −2.02% YoY in Oct 2026, to_verify). LPR January Δ table. Selling cost 3%. Maintenance 0.3%/yr. Renovation by tier ¥60k–¥120k. Moving ¥5,000. 公积金 household caps per city (only Shenzhen ¥1.3M is cited).

### 12e. Published payment examples (T10 cross-check)

See `app/src/engine/__tests__/parity.md`. ¥1M over 30 years: 2.6% → ¥4,003.40; 3.05% → ¥4,243.05; 3.85% → ¥4,688.08. All match the published figures.

## 13. Custom pack templates and the richer setups (added 2026-11-19)

Values used by `CUSTOM_TEMPLATES` (`app/src/content/packs/customTemplates.ts`) and the new rows in `locale-cn.ts` §G. No new primary sources were read for this round; everything below is an **assumption** unless marked, to be researched with Q1 / Q21.

| Value | Used | Reasoning | Status |
|---|---|---|---|
| Child cost per month (0–6) | tier 1 ¥4,500 (3,000–8,000); tier 2 ¥3,200; tier 3 ¥2,700; tier 4 ¥2,200 | 育娲人口《中国生育成本报告》: raising a child to 17 ≈ ¥54万 nationally, ≈ ¥94万 (北京) – ¥101万 (上海), i.e. ≈ ¥2,500 and ≈ ¥4,500/month | to_verify (figures from memory of the report; not re-read) |
| Child care time | 15 h/week (8–25); second child ×1.6 | Manual Q21 planned-event template | assumption |
| Birth one-off | ¥20,000 (8,000–50,000) | Manual Q21; 生育保险 reimbursement not modelled | assumption |
| Child deduction | ¥2,000/month per child | 国发〔2023〕13号 (子女教育 / 3岁以下婴幼儿照护) | to_verify |
| Owned home, no loan | ¥300–600/month by tier | Property fee 2.7–3.6 ¥/㎡ × 89㎡ (§12c) + small repairs | assumption |
| Mortgage payment when not given | 1.5 × one-bedroom rent | Placeholder only | assumption |
| Stability → yearly loss of income | 稳定 0.5–2%, 一般 2–8%, 不稳定 6–25% | The job traits `state_job`, `other`, `startup` (§9, §B) | assumption |
| Unstable income spread | 30%–250% of the stated level; 25%/yr 4-month drop to 40–80%; 12%/yr rise ×1.1–1.6 | Wide on purpose: start-up and freelance outcomes are skewed | assumption |
| Feeling | ±2.5, fading to 60% (开心) / 70% (压力大), half-life 8 months | Incomplete adaptation (manual 6.6.2), stronger for stress | assumption |
| 回老家 | tier-4 typical pay and living; no rent; commute 15 min; moving ¥5,000; "离家人近" +2.5 | §A / §C tier 4; moving as §12d | assumption |
| 创业 | capital ¥100,000; 6 months without income; then 1.2 × typical; 60 h/week | Small shop or team; long hours | assumption |
| 裸辞 | 6 months rest; ¥10,000 travel; search 1–6 months at ×0.85–1.05 | Job-search length as the job pack (§9) | assumption |
| 出国读研 | one-year taught master: tuition + applications ¥250,000 (UK / HK commonly ¥20万–40万); rent ¥6,000 and living ¥4,000 per month abroad; family support ¥350,000 covering tuition and most living costs abroad (switchable; was ¥250,000 = tuition only until 2026-11-20); returnee pay 1.3 × typical | Premium in line with `MASTER_PREMIUM` (1.1–1.45) | assumption |
| 转行 | course ¥20,000; 4 months of study; restart at 0.85 × typical; raise 8%/yr | Bootcamp-style switch | assumption |
| 买车 (2026-11-20) | ¥12万 car (the most common price band for young buyers); ¥4.5万 down incl. purchase tax and first-year insurance; loan ¥8.5万 over 3 years ≈ ¥2,500/month (≈4%/yr); upkeep ¥1,200/month (tier-1 parking often pushes it to ¥2,000); resale 40% after 5 years, counted as cash in the last month | Was ¥16万 cash with no resale value: 94–100% of futures went into debt | assumption |
| Default rent (2026-11-20) | with a partner: ½ one-bedroom; single ≤29: shared room (table C); single ≥30: one-bedroom | A one-bedroom alone (¥4,200 tier 1) ≈ the whole take-home of a typical 22–25 tier-1 salary; most young renters there share (自如 Shanghai figures, §C) | assumption |
| 年终奖 in custom options (2026-11-20) | typical / template pay: `TRAIT_DEFAULTS.mpy` (13 for 一般); typed or unstable income: 12 | Same default as the job pack | assumption |

---

## 14. Common-sense pass: gaps, start-ups, bonuses, moving in (added 2026-11-26, D51)

Values added after a player read the 裸辞 option as "earning ¥10,900 while resting". Two web searches this session; nothing below was read from an official rate table, so the statuses are honest about that.

### 14a. 社保 paid oneself as 灵活就业 (`FLEX_SI` in `locale-cn.ts`)

Used while an option is not yet in work (裸辞 rest and job hunt, 转行 study, 创业 start-up phase); a switchable line in those templates, and it stops with the first job.

| Tier | Value (range) CNY/month | Arithmetic | Source | Status |
|---|---|---|---|---|
| 1 | 1,600 (1,450–2,100) | Beijing 2026 floor ¥7,270 (cited in §10) × (20% pension + 1% unemployment, cited in §10) ≈ ¥1,530 before medical. Shenzhen: pension floor ¥4,775 × 20% (非深户) ≈ ¥955 + 职工医保一档 floor ¥6,727 × 8% ≈ ¥538 ≈ ¥1,490 | Beijing: 北京日报 2026-08-21 (§10); Shenzhen floors and rates as quoted by 深圳本地宝 — https://m.bendibao.com/bsy636914.html, and 深圳市社保局 flexible-worker guide (pension and unemployment only; medical "另行规定") — https://www.sz.gov.cn/ztfw/shbz/wyk_183996/content/post_12956470.html | to_verify (secondary sources; medical rate for Beijing not seen) |
| 2 | 1,300 (1,000–1,600) | Chengdu pension floor ¥4,588 × 20% ≈ ¥920 + medical. Sichuan's 2026 flexible-worker medical base is ¥7,831 (official notice as quoted), but the rate was not found, so medical is guessed at ¥300–600 | 惠城律师 — https://www.huichenglawyer.com/pufaku/122.html; 澎湃 — https://m.thepaper.cn/newsDetail_forward_34052402 | assumption |
| 3 | 1,100 (850–1,400) | Floor ≈ ¥4,000 × 20% ≈ ¥800 + medical | General rule: floor = 60% of the provincial average wage (§10) | assumption |
| 4 | 950 (700–1,250) | Lower floors; some switch medical to 城乡居民医保 (a few hundred yuan a year) | — | assumption |

Notes:
- **失业金:** a voluntary quit (裸辞) does not qualify (失业保险条例 art. 14 requires 非因本人意愿中断就业; to verify the 2026 wording), so the 裸辞 option has no benefit income. Laid-off workers in the job pack would qualify; not modelled yet (manual Q44).
- Many people let 社保 lapse during a short gap; the line is on by default (it is the cautious reading) and can be switched off.

### 14b. Other assumptions in D51

| Value | Used | Reasoning | Status |
|---|---|---|---|
| Year-end bonus for a new hire | Share = months in this job during the year the bonus is for (last calendar year when paid in Feb) ÷ 12 | A January hire is not paid a bonus for the previous year by the new employer; mid-year hires commonly get a pro-rated one | assumption |
| Move-in delay after buying | 3 months of rent on the old place (`MOVE_IN_MONTHS`) | 二手房 过户 and loan ≈ 1–2 months; light renovation 1–3 months | assumption |
| 副业 tax | ¥2,000/month → about ¥1,800 after tax | 劳务报酬 withholding (2,000 − 800) × 20% = ¥240; rounded down to ¥200 because it is partly reclaimed in 汇算清缴 | assumption |
| 买车 commute money | 0 (fuel and parking are in 养车 ¥1,200) | The default commute money (¥12 per minute one way) is a public-transport proxy and was counted on top of the car costs | assumption |
| 回老家 | A new job from month 1 (found before moving) | The option previously kept 12 months of tenure and a full first bonus | assumption |
