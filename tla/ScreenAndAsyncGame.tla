------------------------- MODULE ScreenAndAsyncGame -------------------------
(***************************************************************************)
(* Formal TLA+ Specification of Big Choice Implicit State Machines:        *)
(*   SM-1: Screen Router, Custom-Submode Multiplexing & Browser History    *)
(*   SM-2: Dual-Clock Playback, Lockstep, Rewind & Bad-Luck Branching      *)
(*   SM-3: Async Worker (start / applyScenario / applyTactic) &            *)
(*         Global previewAsync Coalescer                                   *)
(*                                                                         *)
(* Set CONSTANT Fixed = FALSE to reproduce the exact counterexamples found *)
(* in the original codebase; set Fixed = TRUE to verify the patched logic. *)
(***************************************************************************)
EXTENDS Naturals, Sequences, FiniteSets

CONSTANTS
    Worlds,       \* e.g. {1, 2}
    Horizon,      \* e.g. 2 (abstracted months 0..Horizon)
    MaxSeq,       \* e.g. 3 (bounded monotonic reqSeq for finite TLC model)
    Fixed         \* BOOLEAN: FALSE = buggy original, TRUE = fixed design

Screens == {"home", "setup", "loading", "play", "results", "album"}

VARIABLES
    \* SM-1: Router & custom setup submode
    screen,
    customActive,
    autoDraftArmed,
    scnLoaded,
    savedFinished,
    \* SM-2: Dual-clock playback, lockstep & bad-luck branching
    lockstep,
    clocks,        \* [Worlds -> 0..Horizon]
    playing,       \* [Worlds -> BOOLEAN]
    resume,        \* [Worlds -> BOOLEAN]
    pendingAt,     \* [Worlds -> 0..Horizon] (0 = no pending KM; t >= 1 = KM at month t)
    branchKind,    \* [Worlds -> {"path", "badluck"}]
    stressReturn,  \* [Worlds -> BOOLEAN] (TRUE = archived return branch exists)
    albumHasBadLuck,
    \* SM-3: Async worker & preview coalescer
    reqSeq,
    busy,
    inFlightStart,     \* 0 = none, else seq token
    inFlightScenario,  \* 0 = none, else seq token
    inFlightTactic,    \* 0 = none, else seq token
    uiWeights,         \* 0..1 (version of user weight edits)
    scnWeights,        \* 0..1 (weights stored inside scn)
    inFlightScnW,      \* 0..1 (weights captured when applyScenario started)
    \* Preview coalescer: 2 distinct callers (w=1, w=2)
    previewRunning,    \* BOOLEAN
    previewQueuedFor,  \* 0 = none, else world id of latest queued args
    previewWaiters,    \* SUBSET Worlds waiting on latestPreview
    previewMismatch    \* BOOLEAN: TRUE iff a waiter received another world's delta

vars == <<
    screen, customActive, autoDraftArmed, scnLoaded, savedFinished,
    lockstep, clocks, playing, resume, pendingAt, branchKind, stressReturn, albumHasBadLuck,
    reqSeq, busy, inFlightStart, inFlightScenario, inFlightTactic,
    uiWeights, scnWeights, inFlightScnW,
    previewRunning, previewQueuedFor, previewWaiters, previewMismatch
>>

\* Derived predicates mirroring app/src/state/game.ts:133-158
IsComplete(w) == pendingAt[w] = 0
IsFinished(w) == IsComplete(w) /\ clocks[w] >= Horizon
IsDeciding(w) == pendingAt[w] > 0 /\ clocks[w] >= pendingAt[w] - 1
Reachable(w)  == IF pendingAt[w] > 0 THEN pendingAt[w] - 1 ELSE Horizon

TypeOK ==
    /\ screen \in Screens
    /\ customActive \in BOOLEAN
    /\ autoDraftArmed \in BOOLEAN
    /\ scnLoaded \in BOOLEAN
    /\ savedFinished \in BOOLEAN
    /\ lockstep \in BOOLEAN
    /\ clocks \in [Worlds -> 0..Horizon]
    /\ playing \in [Worlds -> BOOLEAN]
    /\ resume \in [Worlds -> BOOLEAN]
    /\ pendingAt \in [Worlds -> 0..Horizon]
    /\ branchKind \in [Worlds -> {"path", "badluck"}]
    /\ stressReturn \in [Worlds -> BOOLEAN]
    /\ albumHasBadLuck \in BOOLEAN
    /\ reqSeq \in 0..MaxSeq
    /\ busy \in BOOLEAN
    /\ inFlightStart \in 0..MaxSeq
    /\ inFlightScenario \in 0..MaxSeq
    /\ inFlightTactic \in 0..MaxSeq
    /\ uiWeights \in 0..1
    /\ scnWeights \in 0..1
    /\ inFlightScnW \in 0..1
    /\ previewRunning \in BOOLEAN
    /\ previewQueuedFor \in ({0} \cup Worlds)
    /\ previewWaiters \subseteq Worlds
    /\ previewMismatch \in BOOLEAN

Init ==
    /\ screen = "home"
    /\ customActive = FALSE
    /\ autoDraftArmed = FALSE
    /\ scnLoaded = FALSE
    /\ savedFinished = FALSE
    /\ lockstep = FALSE
    /\ clocks = [w \in Worlds |-> 0]
    /\ playing = [w \in Worlds |-> FALSE]
    /\ resume = [w \in Worlds |-> FALSE]
    /\ pendingAt = [w \in Worlds |-> 0]
    /\ branchKind = [w \in Worlds |-> "path"]
    /\ stressReturn = [w \in Worlds |-> FALSE]
    /\ albumHasBadLuck = FALSE
    /\ reqSeq = 0
    /\ busy = FALSE
    /\ inFlightStart = 0
    /\ inFlightScenario = 0
    /\ inFlightTactic = 0
    /\ uiWeights = 0
    /\ scnWeights = 0
    /\ inFlightScnW = 0
    /\ previewRunning = FALSE
    /\ previewQueuedFor = 0
    /\ previewWaiters = {}
    /\ previewMismatch = FALSE

\* ---- SM-1 Actions: Setup & Navigation ----

OpenCustomFromHome ==
    /\ screen = "home"
    /\ screen' = "setup"
    /\ customActive' = TRUE
    \* Bug in customSetupStore.ts:100: autoDraftPending = !s.active
    /\ autoDraftArmed' = IF Fixed THEN TRUE ELSE ~customActive
    /\ UNCHANGED <<scnLoaded, savedFinished, lockstep, clocks, playing, resume,
                   pendingAt, branchKind, stressReturn, albumHasBadLuck,
                   reqSeq, busy, inFlightStart, inFlightScenario, inFlightTactic,
                   uiWeights, scnWeights, inFlightScnW,
                   previewRunning, previewQueuedFor, previewWaiters, previewMismatch>>

StartGame ==
    /\ screen \in {"home", "setup"}
    /\ reqSeq < MaxSeq
    /\ reqSeq' = reqSeq + 1
    /\ inFlightStart' = reqSeq + 1
    /\ screen' = "loading"
    /\ busy' = TRUE
    \* Fixed: leaving setup closes customActive
    /\ customActive' = IF Fixed THEN FALSE ELSE customActive
    /\ autoDraftArmed' = FALSE
    /\ playing' = [w \in Worlds |-> FALSE]
    /\ resume' = [w \in Worlds |-> FALSE]
    /\ UNCHANGED <<scnLoaded, savedFinished, lockstep, clocks, pendingAt,
                   branchKind, stressReturn, albumHasBadLuck,
                   inFlightScenario, inFlightTactic, uiWeights, scnWeights, inFlightScnW,
                   previewRunning, previewQueuedFor, previewWaiters, previewMismatch>>

CompleteStart(hasPending) ==
    /\ inFlightStart > 0
    /\ inFlightStart' = 0
    /\ IF inFlightStart = reqSeq THEN
         /\ screen' = "play"
         /\ scnLoaded' = TRUE
         /\ busy' = FALSE
         /\ clocks' = [w \in Worlds |-> 0]
         /\ pendingAt' = [w \in Worlds |-> IF hasPending THEN 1 ELSE 0]
         /\ branchKind' = [w \in Worlds |-> "path"]
         /\ stressReturn' = [w \in Worlds |-> FALSE]
         /\ savedFinished' = FALSE
         /\ scnWeights' = uiWeights
       ELSE
         /\ UNCHANGED <<screen, scnLoaded, busy, clocks, pendingAt, branchKind,
                        stressReturn, savedFinished, scnWeights>>
    /\ UNCHANGED <<customActive, autoDraftArmed, lockstep, playing, resume,
                   albumHasBadLuck, reqSeq, inFlightScenario, inFlightTactic,
                   uiWeights, inFlightScnW,
                   previewRunning, previewQueuedFor, previewWaiters, previewMismatch>>

NavigateGo(target) ==
    /\ target \in {"home", "setup", "results", "album"}
    /\ target # screen
    /\ (target = "results" => scnLoaded)
    \* Bug in game.ts:223: originally only incremented reqSeq & cleared busy on target="home"
    /\ LET cancelAsync == IF Fixed THEN (screen = "loading" \/ target \in {"home", "setup"}) ELSE (target = "home")
           canBump     == cancelAsync /\ reqSeq < MaxSeq
           nextSeq     == IF canBump THEN reqSeq + 1 ELSE reqSeq
           \* Fixed finishStress requires finished clocks and never leaks badluck to album
           allFin      == \A w \in Worlds : IsFinished(w)
           badLeaks    == target = "results" /\ \E w \in Worlds :
                            branchKind[w] = "badluck" /\ IsComplete(w) /\ ~stressReturn[w]
       IN
       /\ (~cancelAsync \/ reqSeq < MaxSeq)
       /\ screen' = target
       /\ reqSeq' = nextSeq
       /\ busy' = IF cancelAsync THEN FALSE ELSE busy
       /\ customActive' = IF Fixed /\ target # "setup" THEN FALSE ELSE customActive
       /\ playing' = [w \in Worlds |-> FALSE]
       /\ resume' = [w \in Worlds |-> FALSE]
       /\ savedFinished' = IF target = "results"
                           THEN (IF Fixed THEN allFin ELSE TRUE)
                           ELSE savedFinished
       /\ albumHasBadLuck' = IF badLeaks /\ ~Fixed THEN TRUE ELSE albumHasBadLuck
       /\ branchKind' = [w \in Worlds |->
            IF target = "results" /\ branchKind[w] = "badluck" /\
               (IF Fixed THEN IsFinished(w) ELSE IsComplete(w)) /\ stressReturn[w]
            THEN "path" ELSE branchKind[w]]
       /\ stressReturn' = [w \in Worlds |->
            IF target = "results" /\ branchKind[w] = "badluck" /\
               (IF Fixed THEN IsFinished(w) ELSE IsComplete(w))
            THEN FALSE ELSE stressReturn[w]]
    /\ UNCHANGED <<autoDraftArmed, scnLoaded, lockstep, clocks, pendingAt,
                   inFlightStart, inFlightScenario, inFlightTactic,
                   uiWeights, scnWeights, inFlightScnW,
                   previewRunning, previewQueuedFor, previewWaiters, previewMismatch>>

\* ---- SM-2 Actions: Lockstep, Rewind & BadLuck ----

ToggleLockstep ==
    /\ screen = "play" /\ scnLoaded
    /\ lockstep' = ~lockstep
    /\ playing' = [w \in Worlds |-> FALSE]
    /\ resume' = [w \in Worlds |-> FALSE]
    /\ UNCHANGED <<screen, customActive, autoDraftArmed, scnLoaded, savedFinished,
                   clocks, pendingAt, branchKind, stressReturn, albumHasBadLuck,
                   reqSeq, busy, inFlightStart, inFlightScenario, inFlightTactic,
                   uiWeights, scnWeights, inFlightScnW,
                   previewRunning, previewQueuedFor, previewWaiters, previewMismatch>>

PlayAll ==
    /\ screen = "play" /\ scnLoaded /\ ~busy
    /\ LET asking == \E w \in Worlds : ~IsFinished(w) /\ IsDeciding(w)
       IN IF lockstep THEN
            /\ playing' = [w \in Worlds |-> ~asking /\ ~IsFinished(w)]
            /\ resume' = [w \in Worlds |-> asking /\ ~IsFinished(w)]
          ELSE
            /\ playing' = [w \in Worlds |-> ~IsDeciding(w) /\ ~IsFinished(w)]
            /\ resume' = [w \in Worlds |-> IsDeciding(w) /\ ~IsFinished(w)]
    /\ UNCHANGED <<screen, customActive, autoDraftArmed, scnLoaded, savedFinished,
                   lockstep, clocks, pendingAt, branchKind, stressReturn, albumHasBadLuck,
                   reqSeq, busy, inFlightStart, inFlightScenario, inFlightTactic,
                   uiWeights, scnWeights, inFlightScnW,
                   previewRunning, previewQueuedFor, previewWaiters, previewMismatch>>

RewindWorld(w) ==
    /\ screen \in {"play", "results"} /\ scnLoaded
    /\ branchKind[w] = "path"
    /\ pendingAt' = [pendingAt EXCEPT ![w] = 1]
    /\ clocks' = [clocks EXCEPT ![w] = 0]
    /\ screen' = "play"
    \* Bug in game.ts:457: only updates world w, leaving other worlds playing in lockstep!
    /\ IF Fixed /\ lockstep THEN
         /\ playing' = [u \in Worlds |-> FALSE]
         /\ resume' = [u \in Worlds |-> ~IsFinished(u)]
       ELSE
         /\ playing' = [playing EXCEPT ![w] = FALSE]
         /\ resume' = [resume EXCEPT ![w] = TRUE]
    /\ UNCHANGED <<customActive, autoDraftArmed, scnLoaded, savedFinished,
                   lockstep, branchKind, stressReturn, albumHasBadLuck,
                   reqSeq, busy, inFlightStart, inFlightScenario, inFlightTactic,
                   uiWeights, scnWeights, inFlightScnW,
                   previewRunning, previewQueuedFor, previewWaiters, previewMismatch>>

StartBadLuckWorld(w) ==
    /\ screen \in {"play", "results"} /\ scnLoaded
    /\ branchKind[w] = "path"
    \* Fixed: only allow bad-luck from a completed path (or keep return snapshot safely)
    /\ (Fixed => IsComplete(w))
    /\ branchKind' = [branchKind EXCEPT ![w] = "badluck"]
    /\ stressReturn' = [stressReturn EXCEPT ![w] = IsComplete(w)]
    /\ pendingAt' = [pendingAt EXCEPT ![w] = 0]
    /\ clocks' = [clocks EXCEPT ![w] = 0]
    /\ playing' = [u \in Worlds |-> IF Fixed /\ lockstep THEN FALSE ELSE IF u = w THEN FALSE ELSE playing[u]]
    /\ resume' = [u \in Worlds |-> IF Fixed /\ lockstep THEN FALSE ELSE IF u = w THEN FALSE ELSE resume[u]]
    /\ screen' = "play"
    /\ UNCHANGED <<customActive, autoDraftArmed, scnLoaded, savedFinished,
                   lockstep, albumHasBadLuck,
                   reqSeq, busy, inFlightStart, inFlightScenario, inFlightTactic,
                   uiWeights, scnWeights, inFlightScnW,
                   previewRunning, previewQueuedFor, previewWaiters, previewMismatch>>

\* ---- SM-3 Actions: applyScenario / applyTactic / setWeights / previewAsync ----

ApplyScenarioStart ==
    /\ screen \in {"play", "results"} /\ scnLoaded /\ ~busy
    /\ reqSeq < MaxSeq
    /\ reqSeq' = reqSeq + 1
    /\ inFlightScenario' = reqSeq + 1
    /\ busy' = TRUE
    /\ inFlightScnW' = scnWeights
    /\ playing' = [w \in Worlds |-> FALSE]
    /\ resume' = [w \in Worlds |-> FALSE]
    /\ UNCHANGED <<screen, customActive, autoDraftArmed, scnLoaded, savedFinished,
                   lockstep, clocks, pendingAt, branchKind, stressReturn, albumHasBadLuck,
                   inFlightStart, inFlightTactic, uiWeights, scnWeights,
                   previewRunning, previewQueuedFor, previewWaiters, previewMismatch>>

ApplyScenarioFinish ==
    /\ inFlightScenario > 0
    /\ inFlightScenario' = 0
    /\ IF inFlightScenario = reqSeq THEN
         /\ busy' = FALSE
         \* Fixed: merge latest cur.weights instead of overwriting with captured stale scn
         /\ scnWeights' = IF Fixed THEN uiWeights ELSE inFlightScnW
       ELSE
         /\ UNCHANGED <<busy, scnWeights>>
    /\ UNCHANGED <<screen, customActive, autoDraftArmed, scnLoaded, savedFinished,
                   lockstep, clocks, playing, resume, pendingAt, branchKind, stressReturn, albumHasBadLuck,
                   reqSeq, inFlightStart, inFlightTactic, uiWeights, inFlightScnW,
                   previewRunning, previewQueuedFor, previewWaiters, previewMismatch>>

ApplyTacticStart ==
    /\ screen = "play" /\ scnLoaded
    /\ (Fixed => ~busy)
    /\ reqSeq < MaxSeq
    /\ reqSeq' = reqSeq + 1
    /\ inFlightTactic' = reqSeq + 1
    \* Bug in game.ts:388: bumping reqSeq without busy guard orphans inFlightScenario's busy=TRUE!
    /\ UNCHANGED <<screen, customActive, autoDraftArmed, scnLoaded, savedFinished,
                   lockstep, clocks, playing, resume, pendingAt, branchKind, stressReturn, albumHasBadLuck,
                   busy, inFlightStart, inFlightScenario, uiWeights, scnWeights, inFlightScnW,
                   previewRunning, previewQueuedFor, previewWaiters, previewMismatch>>

ApplyTacticFinish ==
    /\ inFlightTactic > 0
    /\ inFlightTactic' = 0
    /\ UNCHANGED <<screen, customActive, autoDraftArmed, scnLoaded, savedFinished,
                   lockstep, clocks, playing, resume, pendingAt, branchKind, stressReturn, albumHasBadLuck,
                   reqSeq, busy, inFlightStart, inFlightScenario, uiWeights, scnWeights, inFlightScnW,
                   previewRunning, previewQueuedFor, previewWaiters, previewMismatch>>

SetWeights ==
    /\ scnLoaded
    /\ uiWeights = 0
    /\ uiWeights' = 1
    /\ scnWeights' = 1
    /\ UNCHANGED <<screen, customActive, autoDraftArmed, scnLoaded, savedFinished,
                   lockstep, clocks, playing, resume, pendingAt, branchKind, stressReturn, albumHasBadLuck,
                   reqSeq, busy, inFlightStart, inFlightScenario, inFlightTactic, inFlightScnW,
                   previewRunning, previewQueuedFor, previewWaiters, previewMismatch>>

RequestPreview(w) ==
    /\ screen \in {"play", "results"} /\ scnLoaded
    /\ IF ~previewRunning THEN
         /\ previewRunning' = TRUE
         /\ previewQueuedFor' = w
         /\ previewWaiters' = {w}
         /\ UNCHANGED previewMismatch
       ELSE IF previewQueuedFor = 0 THEN
         /\ previewQueuedFor' = w
         /\ previewWaiters' = {w}
         /\ UNCHANGED <<previewRunning, previewMismatch>>
       ELSE
         \* Bug in worker/client.ts:113-116: global slot overwrites args for w while keeping other worlds in waiters!
         /\ IF Fixed THEN
              \* Fixed: coalesce per world key; distinct worlds do not share waiters
              /\ UNCHANGED <<previewRunning, previewQueuedFor, previewWaiters, previewMismatch>>
            ELSE
              /\ previewQueuedFor' = w
              /\ previewWaiters' = previewWaiters \cup {w}
              /\ UNCHANGED <<previewRunning, previewMismatch>>
    /\ UNCHANGED <<screen, customActive, autoDraftArmed, scnLoaded, savedFinished,
                   lockstep, clocks, playing, resume, pendingAt, branchKind, stressReturn, albumHasBadLuck,
                   reqSeq, busy, inFlightStart, inFlightScenario, inFlightTactic,
                   uiWeights, scnWeights, inFlightScnW>>

CompletePreview ==
    /\ previewRunning
    /\ previewMismatch' = previewMismatch \/ (\E w \in previewWaiters : w # previewQueuedFor)
    /\ previewRunning' = FALSE
    /\ previewQueuedFor' = 0
    /\ previewWaiters' = {}
    /\ UNCHANGED <<screen, customActive, autoDraftArmed, scnLoaded, savedFinished,
                   lockstep, clocks, playing, resume, pendingAt, branchKind, stressReturn, albumHasBadLuck,
                   reqSeq, busy, inFlightStart, inFlightScenario, inFlightTactic,
                   uiWeights, scnWeights, inFlightScnW>>

Next ==
    \/ OpenCustomFromHome
    \/ StartGame
    \/ CompleteStart(FALSE)
    \/ CompleteStart(TRUE)
    \/ \E s \in {"home", "setup", "results", "album"} : NavigateGo(s)
    \/ ToggleLockstep
    \/ PlayAll
    \/ \E w \in Worlds : RewindWorld(w)
    \/ \E w \in Worlds : StartBadLuckWorld(w)
    \/ ApplyScenarioStart
    \/ ApplyScenarioFinish
    \/ ApplyTacticStart
    \/ ApplyTacticFinish
    \/ SetWeights
    \/ \E w \in Worlds : RequestPreview(w)
    \/ CompletePreview

\* ---- Safety Invariants ----

NoBusyDeadlock ==
    busy => (inFlightStart = reqSeq \/ inFlightScenario = reqSeq)

CustomSubmodeSynced ==
    screen # "setup" => ~customActive

AutoDraftArmedOnFreshCustom ==
    (screen = "setup" /\ customActive) => autoDraftArmed

WeightsConsistent ==
    scnLoaded => (scnWeights = uiWeights)

LockstepDecisionStopsAll ==
    (lockstep /\ \E w \in Worlds : ~IsFinished(w) /\ IsDeciding(w)) =>
        (\A u \in Worlds : ~playing[u])

NoFalseFinishedSave ==
    savedFinished => (\A w \in Worlds : IsFinished(w))

NoBadLuckLeakToAlbum ==
    ~albumHasBadLuck

PreviewWorldIsolation ==
    ~previewMismatch

Safety ==
    /\ TypeOK
    /\ NoBusyDeadlock
    /\ CustomSubmodeSynced
    /\ AutoDraftArmedOnFreshCustom
    /\ WeightsConsistent
    /\ LockstepDecisionStopsAll
    /\ NoFalseFinishedSave
    /\ NoBadLuckLeakToAlbum
    /\ PreviewWorldIsolation

\* Temporal Liveness: any busy state eventually clears under weak fairness of worker completions
Liveness ==
    [](busy => <>~busy)

Spec ==
    Init /\ [][Next]_vars
    /\ WF_vars(CompleteStart(FALSE))
    /\ WF_vars(CompleteStart(TRUE))
    /\ WF_vars(ApplyScenarioFinish)
    /\ WF_vars(ApplyTacticFinish)
    /\ WF_vars(CompletePreview)
=============================================================================
