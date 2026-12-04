------------------------- MODULE AiSettingsAndRelay -------------------------
(***************************************************************************)
(* Formal TLA+ Specification of:                                           *)
(*   SM-5: Client AiSettings, Auto-Enable Memoization, Parent Re-render    *)
(*         Abort Storm, Concurrent Status Probes & Pro Pass Preservation   *)
(*   SM-6: Cloudflare Pages Relay (/api/ai/*) Quota TOCTOU, UTC Midnight   *)
(*         Split-Day Bug & Un-rate-limited Pass Oracle                     *)
(***************************************************************************)
EXTENDS Naturals, FiniteSets

CONSTANTS
    DailyLimit,   \* e.g. 2
    MaxFails,     \* e.g. 2
    Workers,      \* e.g. {1, 2, 3} (concurrent HTTP requests to relay)
    Fixed         \* FALSE = buggy original, TRUE = fixed design

VARIABLES
    \* SM-5: Client AI Settings
    aiEnabled,
    proKeySaved,
    explicitOff,
    autoInitDone,
    toastCount,
    verifyActive,
    verifyAbortedByRerender,
    probeInFlightFree,   \* stale unauthenticated probe in flight
    quotaPro,
    staleDowngradeBug,
    \* SM-6: Cloudflare Relay
    utcDay,              \* 0..1
    dayCount,            \* [0..1 -> 0..(DailyLimit + Cardinality(Workers))]
    reqPhase,            \* [Workers -> {"idle", "checked", "done"}]
    reqDay,              \* [Workers -> 0..1]
    reqReadCount,        \* [Workers -> 0..(DailyLimit + Cardinality(Workers))]
    servedPerDay,        \* [0..1 -> 0..(DailyLimit + Cardinality(Workers))]
    failCount,           \* 0..(MaxFails + 2)
    oracleAttempts       \* un-rate-limited /status pass probes

vars == <<
    aiEnabled, proKeySaved, explicitOff, autoInitDone, toastCount,
    verifyActive, verifyAbortedByRerender, probeInFlightFree, quotaPro, staleDowngradeBug,
    utcDay, dayCount, reqPhase, reqDay, reqReadCount, servedPerDay, failCount, oracleAttempts
>>

TypeOK ==
    /\ aiEnabled \in BOOLEAN
    /\ proKeySaved \in BOOLEAN
    /\ explicitOff \in BOOLEAN
    /\ autoInitDone \in BOOLEAN
    /\ toastCount \in 0..2
    /\ verifyActive \in BOOLEAN
    /\ verifyAbortedByRerender \in BOOLEAN
    /\ probeInFlightFree \in BOOLEAN
    /\ quotaPro \in BOOLEAN
    /\ staleDowngradeBug \in BOOLEAN
    /\ utcDay \in 0..1
    /\ dayCount \in [0..1 -> 0..(DailyLimit + Cardinality(Workers))]
    /\ reqPhase \in [Workers -> {"idle", "checked", "done"}]
    /\ reqDay \in [Workers -> 0..1]
    /\ reqReadCount \in [Workers -> 0..(DailyLimit + Cardinality(Workers))]
    /\ servedPerDay \in [0..1 -> 0..(DailyLimit + Cardinality(Workers))]
    /\ failCount \in 0..(MaxFails + 2)
    /\ oracleAttempts \in 0..3

Init ==
    /\ aiEnabled = FALSE
    /\ proKeySaved = FALSE
    /\ explicitOff = FALSE
    /\ autoInitDone = FALSE
    /\ toastCount = 0
    /\ verifyActive = FALSE
    /\ verifyAbortedByRerender = FALSE
    /\ probeInFlightFree = FALSE
    /\ quotaPro = FALSE
    /\ staleDowngradeBug = FALSE
    /\ utcDay = 0
    /\ dayCount = [d \in 0..1 |-> 0]
    /\ reqPhase = [w \in Workers |-> "idle"]
    /\ reqDay = [w \in Workers |-> 0]
    /\ reqReadCount = [w \in Workers |-> 0]
    /\ servedPerDay = [d \in 0..1 |-> 0]
    /\ failCount = 0
    /\ oracleAttempts = 0

\* ---- SM-5: Client Actions ----

HomeMountAutoEnable ==
    /\ IF ~autoInitDone /\ ~explicitOff /\ ~aiEnabled THEN
         /\ aiEnabled' = TRUE
         /\ autoInitDone' = TRUE
         /\ toastCount' = IF toastCount < 2 THEN toastCount + 1 ELSE toastCount
       ELSE IF autoInitDone /\ ~Fixed THEN
         \* Bug in settings.ts:294: autoInitPromise stays resolved to TRUE forever -> re-toasts on every Home mount!
         /\ toastCount' = IF toastCount < 2 THEN toastCount + 1 ELSE toastCount
         /\ UNCHANGED <<aiEnabled, autoInitDone>>
       ELSE
         /\ UNCHANGED <<aiEnabled, autoInitDone, toastCount>>
    /\ UNCHANGED <<proKeySaved, explicitOff, verifyActive, verifyAbortedByRerender,
                   probeInFlightFree, quotaPro, staleDowngradeBug,
                   utcDay, dayCount, reqPhase, reqDay, reqReadCount, servedPerDay, failCount, oracleAttempts>>

OpenSettingsAndVerify ==
    /\ ~verifyActive
    /\ verifyActive' = TRUE
    /\ probeInFlightFree' = TRUE
    /\ UNCHANGED <<aiEnabled, proKeySaved, explicitOff, autoInitDone, toastCount,
                   verifyAbortedByRerender, quotaPro, staleDowngradeBug,
                   utcDay, dayCount, reqPhase, reqDay, reqReadCount, servedPerDay, failCount, oracleAttempts>>

ParentRerender ==
    /\ verifyActive
    \* Bug in AiSettings.tsx:59-69, 444: inline onClose re-runs useEffect and aborts pingAbort!
    /\ IF Fixed THEN
         /\ UNCHANGED <<verifyActive, verifyAbortedByRerender>>
       ELSE
         /\ verifyActive' = FALSE
         /\ verifyAbortedByRerender' = TRUE
    /\ UNCHANGED <<aiEnabled, proKeySaved, explicitOff, autoInitDone, toastCount,
                   probeInFlightFree, quotaPro, staleDowngradeBug,
                   utcDay, dayCount, reqPhase, reqDay, reqReadCount, servedPerDay, failCount, oracleAttempts>>

ActivateProPass ==
    /\ verifyActive
    /\ verifyActive' = FALSE
    /\ aiEnabled' = TRUE
    /\ proKeySaved' = TRUE
    /\ quotaPro' = TRUE
    /\ UNCHANGED <<explicitOff, autoInitDone, toastCount, verifyAbortedByRerender,
                   probeInFlightFree, staleDowngradeBug,
                   utcDay, dayCount, reqPhase, reqDay, reqReadCount, servedPerDay, failCount, oracleAttempts>>

StaleFreeProbeCompletes ==
    /\ probeInFlightFree
    /\ probeInFlightFree' = FALSE
    \* Bug in settings.ts:78-120: no monotonic probeSeq -> older free probe overwrites Pro quota!
    /\ IF ~Fixed /\ quotaPro THEN
         /\ quotaPro' = FALSE
         /\ staleDowngradeBug' = TRUE
       ELSE
         /\ UNCHANGED <<quotaPro, staleDowngradeBug>>
    /\ UNCHANGED <<aiEnabled, proKeySaved, explicitOff, autoInitDone, toastCount,
                   verifyActive, verifyAbortedByRerender,
                   utcDay, dayCount, reqPhase, reqDay, reqReadCount, servedPerDay, failCount, oracleAttempts>>

TurnOffAndReenableBuiltin ==
    /\ aiEnabled /\ proKeySaved
    /\ explicitOff' = TRUE
    \* Bug in AiSettings.tsx:106: enableBuiltin passes "" when !usingBuiltin, wiping saved Pro key!
    /\ proKeySaved' = IF Fixed THEN proKeySaved ELSE FALSE
    /\ UNCHANGED <<aiEnabled, autoInitDone, toastCount, verifyActive, verifyAbortedByRerender,
                   probeInFlightFree, quotaPro, staleDowngradeBug,
                   utcDay, dayCount, reqPhase, reqDay, reqReadCount, servedPerDay, failCount, oracleAttempts>>

\* ---- SM-6: Cloudflare Relay Actions ----

RelayBeginRequest(w) ==
    /\ reqPhase[w] = "idle"
    /\ dayCount[utcDay] < DailyLimit
    /\ reqPhase' = [reqPhase EXCEPT ![w] = "checked"]
    /\ reqDay' = [reqDay EXCEPT ![w] = utcDay]
    /\ reqReadCount' = [reqReadCount EXCEPT ![w] = dayCount[utcDay]]
    \* Fixed: reserve slot BEFORE upstream LLM call (eliminates TOCTOU concurrency bypass!)
    /\ dayCount' = IF Fixed THEN [dayCount EXCEPT ![utcDay] = dayCount[utcDay] + 1] ELSE dayCount
    /\ UNCHANGED <<aiEnabled, proKeySaved, explicitOff, autoInitDone, toastCount,
                   verifyActive, verifyAbortedByRerender, probeInFlightFree, quotaPro, staleDowngradeBug,
                   utcDay, servedPerDay, failCount, oracleAttempts>>

AdvanceUtcMidnight ==
    /\ utcDay = 0
    /\ utcDay' = 1
    /\ UNCHANGED <<aiEnabled, proKeySaved, explicitOff, autoInitDone, toastCount,
                   verifyActive, verifyAbortedByRerender, probeInFlightFree, quotaPro, staleDowngradeBug,
                   dayCount, reqPhase, reqDay, reqReadCount, servedPerDay, failCount, oracleAttempts>>

RelayCommitSuccess(w) ==
    /\ reqPhase[w] = "checked"
    /\ reqPhase' = [reqPhase EXCEPT ![w] = "done"]
    /\ servedPerDay' = [servedPerDay EXCEPT ![reqDay[w]] = servedPerDay[reqDay[w]] + 1]
    /\ IF Fixed THEN
         \* Fixed: slot already reserved on reqDay[w]; nothing written to utcDay!
         /\ UNCHANGED dayCount
       ELSE
         \* Bug in [[path]].ts:204,237,255-258: writes reqReadCount+1 into CURRENT utcDay!
         /\ dayCount' = [dayCount EXCEPT ![utcDay] = reqReadCount[w] + 1]
    /\ UNCHANGED <<aiEnabled, proKeySaved, explicitOff, autoInitDone, toastCount,
                   verifyActive, verifyAbortedByRerender, probeInFlightFree, quotaPro, staleDowngradeBug,
                   utcDay, reqDay, reqReadCount, failCount, oracleAttempts>>

RelayBruteForceStatusOracle ==
    /\ oracleAttempts < 3
    /\ IF Fixed THEN
         \* Fixed: invalid bearer token on /status or /chat/completions counts toward failCount & blocks at MaxFails!
         /\ failCount < MaxFails
         /\ failCount' = failCount + 1
         /\ oracleAttempts' = oracleAttempts + 1
       ELSE
         \* Bug in [[path]].ts:290,351: zero rate limit on /status pass verification!
         /\ oracleAttempts' = oracleAttempts + 1
         /\ UNCHANGED failCount
    /\ UNCHANGED <<aiEnabled, proKeySaved, explicitOff, autoInitDone, toastCount,
                   verifyActive, verifyAbortedByRerender, probeInFlightFree, quotaPro, staleDowngradeBug,
                   utcDay, dayCount, reqPhase, reqDay, reqReadCount, servedPerDay>>

Next ==
    \/ HomeMountAutoEnable
    \/ OpenSettingsAndVerify
    \/ ParentRerender
    \/ ActivateProPass
    \/ StaleFreeProbeCompletes
    \/ TurnOffAndReenableBuiltin
    \/ \E w \in Workers : RelayBeginRequest(w)
    \/ AdvanceUtcMidnight
    \/ \E w \in Workers : RelayCommitSuccess(w)
    \/ RelayBruteForceStatusOracle

\* ---- Safety Invariants ----

NoDuplicateAutoToast == toastCount <= 1
RerenderNeverAbortsVerify == ~verifyAbortedByRerender
NoStaleProbeDowngrade == ~staleDowngradeBug
ProPassPreservedOnToggle == ~(aiEnabled /\ explicitOff /\ ~proKeySaved)
RelayQuotaStrictlyBounded == \A d \in 0..1 : servedPerDay[d] <= DailyLimit
NoSplitDayPollution ==
    (utcDay = 1 /\ (\A w \in Workers : reqPhase[w] = "idle" \/ reqDay[w] = 0) /\ servedPerDay[1] = 0) => (dayCount[1] = 0)
OracleRateLimited == oracleAttempts <= MaxFails

Safety ==
    /\ TypeOK
    /\ NoDuplicateAutoToast
    /\ RerenderNeverAbortsVerify
    /\ NoStaleProbeDowngrade
    /\ ProPassPreservedOnToggle
    /\ RelayQuotaStrictlyBounded
    /\ NoSplitDayPollution
    /\ OracleRateLimited

Spec == Init /\ [][Next]_vars
=============================================================================
