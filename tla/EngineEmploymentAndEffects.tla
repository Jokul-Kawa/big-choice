--------------------- MODULE EngineEmploymentAndEffects ---------------------
(***************************************************************************)
(* Formal TLA+ Specification of Simulation Engine Implicit State Machines: *)
(*   SM-8:  Employment Lifecycle (Employed / Unemployed / Out / Civil)     *)
(*   SM-11: Burnout Flag, Risk Exposure, Negative Outflow/Hours,           *)
(*          FamilyNet Debt Masking, C3/C4 Wait Spacing & Month-1 View      *)
(***************************************************************************)
EXTENDS Naturals, Integers

CONSTANTS
    Fixed  \* FALSE = buggy original, TRUE = fixed design

Packs == {"job", "study", "custom"}
EmpStatuses == {"employed", "unemployed", "out"}
JobKinds == {"private", "civil", "contract"}

VARIABLES
    pack,
    status,
    jobKind,
    layoffShield,       \* BOOLEAN: civil/contract reduced layoff riskScale active
    bonusKmQueued,
    phantomBonusBug,
    startAfterGeH,      \* TRUE iff startAfter >= horizon on custom world
    startedEmployedBug,
    burnout,
    rechargeCleared,    \* BOOLEAN: recharge flag(burnout, FALSE) applied
    outflow,            \* -5..10
    otherHours,         \* -5..10
    cash,               \* -5..10
    anyDebt,
    liveDebtSeen,
    probationEnded,
    probationInExposure,
    c3WaitDue,          \* 0 = none, 3 = delayed by 3 months
    c3PausedForPlayer,
    c3AutoCappedBug

vars == <<
    pack, status, jobKind, layoffShield, bonusKmQueued, phantomBonusBug,
    startAfterGeH, startedEmployedBug, burnout, rechargeCleared,
    outflow, otherHours, cash, anyDebt, liveDebtSeen,
    probationEnded, probationInExposure, c3WaitDue, c3PausedForPlayer, c3AutoCappedBug
>>

TypeOK ==
    /\ pack \in Packs
    /\ status \in EmpStatuses
    /\ jobKind \in JobKinds
    /\ layoffShield \in BOOLEAN
    /\ bonusKmQueued \in BOOLEAN
    /\ phantomBonusBug \in BOOLEAN
    /\ startAfterGeH \in BOOLEAN
    /\ startedEmployedBug \in BOOLEAN
    /\ burnout \in BOOLEAN
    /\ rechargeCleared \in BOOLEAN
    /\ outflow \in -5..10
    /\ otherHours \in -5..10
    /\ cash \in -5..10
    /\ anyDebt \in BOOLEAN
    /\ liveDebtSeen \in BOOLEAN
    /\ probationEnded \in BOOLEAN
    /\ probationInExposure \in BOOLEAN
    /\ c3WaitDue \in {0, 3}
    /\ c3PausedForPlayer \in BOOLEAN
    /\ c3AutoCappedBug \in BOOLEAN

Init ==
    /\ pack \in Packs
    /\ status = IF pack = "custom" THEN "out" ELSE "employed"
    /\ jobKind = IF pack = "study" THEN "civil" ELSE "private"
    /\ layoffShield = (jobKind = "civil")
    /\ bonusKmQueued = FALSE
    /\ phantomBonusBug = FALSE
    /\ startAfterGeH = (pack = "custom")
    /\ startedEmployedBug = FALSE
    /\ burnout = TRUE
    /\ rechargeCleared = FALSE
    /\ outflow = 5
    /\ otherHours = 2
    /\ cash = 5
    /\ anyDebt = FALSE
    /\ liveDebtSeen = FALSE
    /\ probationEnded = FALSE
    /\ probationInExposure = TRUE
    /\ c3WaitDue = 0
    /\ c3PausedForPlayer = FALSE
    /\ c3AutoCappedBug = FALSE

\* ---- SM-8: Civil Exit, Phantom Bonus, Custom startAfter ----

QuitCivilViaKS2 ==
    /\ status = "employed" /\ jobKind = "civil"
    /\ status' = "unemployed"
    \* Bug in job.ts:52 / sim.ts:671-687: quitting civil job did NOT clear jobKind or layoffShield!
    /\ jobKind' = IF Fixed THEN "private" ELSE jobKind
    /\ layoffShield' = IF Fixed THEN FALSE ELSE layoffShield
    /\ UNCHANGED <<pack, bonusKmQueued, phantomBonusBug, startAfterGeH, startedEmployedBug,
                   burnout, rechargeCleared, outflow, otherHours, cash, anyDebt, liveDebtSeen,
                   probationEnded, probationInExposure, c3WaitDue, c3PausedForPlayer, c3AutoCappedBug>>

QueueBonusAndLoseJobSameMonth ==
    /\ status = "employed" /\ ~bonusKmQueued
    /\ bonusKmQueued' = TRUE
    /\ status' = "unemployed"
    \* Fixed: ANY unemployment transition in sim.ts clears civil jobKind & layoffShield
    /\ jobKind' = IF Fixed /\ jobKind = "civil" THEN "private" ELSE jobKind
    /\ layoffShield' = IF Fixed THEN FALSE ELSE layoffShield
    /\ UNCHANGED <<pack, phantomBonusBug, startAfterGeH, startedEmployedBug,
                   burnout, rechargeCleared, outflow, otherHours, cash, anyDebt, liveDebtSeen,
                   probationEnded, probationInExposure, c3WaitDue, c3PausedForPlayer, c3AutoCappedBug>>

ResolveQueuedBonusKm ==
    /\ bonusKmQueued
    /\ bonusKmQueued' = FALSE
    \* Bug in housing.ts:56: H3 lacked requires:'employed' -> opens when unemployed!
    /\ IF ~Fixed /\ status # "employed" THEN
         phantomBonusBug' = TRUE
       ELSE
         UNCHANGED phantomBonusBug
    /\ UNCHANGED <<pack, status, jobKind, layoffShield, startAfterGeH, startedEmployedBug,
                   burnout, rechargeCleared, outflow, otherHours, cash, anyDebt, liveDebtSeen,
                   probationEnded, probationInExposure, c3WaitDue, c3PausedForPlayer, c3AutoCappedBug>>

BuildCustomStartAfterGeH ==
    /\ pack = "custom" /\ startAfterGeH /\ ~startedEmployedBug
    \* Bug in custom.ts:691: startsLater = startAfter > 0 && startAfter < H (FALSE when startAfter >= H!)
    /\ IF Fixed THEN
         /\ status' = "out"
         /\ UNCHANGED startedEmployedBug
       ELSE
         /\ status' = "employed"
         /\ startedEmployedBug' = TRUE
    /\ UNCHANGED <<pack, jobKind, layoffShield, bonusKmQueued, phantomBonusBug, startAfterGeH,
                   burnout, rechargeCleared, outflow, otherHours, cash, anyDebt, liveDebtSeen,
                   probationEnded, probationInExposure, c3WaitDue, c3PausedForPlayer, c3AutoCappedBug>>

\* ---- SM-11: Burnout Flag, Negative Bounds, FamilyNet, Exposure, C3 Wait ----

ApplyRechargeTactic ==
    /\ burnout /\ ~rechargeCleared
    /\ rechargeCleared' = TRUE
    \* Bug in sim.ts:479-486: flag(burnout, FALSE) was ignored!
    /\ burnout' = IF Fixed THEN FALSE ELSE burnout
    /\ UNCHANGED <<pack, status, jobKind, layoffShield, bonusKmQueued, phantomBonusBug,
                   startAfterGeH, startedEmployedBug, outflow, otherHours, cash, anyDebt, liveDebtSeen,
                   probationEnded, probationInExposure, c3WaitDue, c3PausedForPlayer, c3AutoCappedBug>>

ApplyLargeExpenseAndHourReduction ==
    /\ outflow = 5 /\ otherHours = 2
    \* Bug in sim.ts:1104-1149, 1154-1175: no >= 0 floor on outflow or otherHours
    /\ outflow' = IF Fixed THEN 0 ELSE -2
    /\ otherHours' = IF Fixed THEN 0 ELSE -3
    /\ UNCHANGED <<pack, status, jobKind, layoffShield, bonusKmQueued, phantomBonusBug,
                   startAfterGeH, startedEmployedBug, burnout, rechargeCleared, cash, anyDebt, liveDebtSeen,
                   probationEnded, probationInExposure, c3WaitDue, c3PausedForPlayer, c3AutoCappedBug>>

SpendIntoDebtWhileOut ==
    /\ status = "out" /\ cash >= 0
    /\ cash' = -2
    /\ liveDebtSeen' = TRUE
    \* Bug in sim.ts:1223: familyNet lacked (pack = "study"), hiding 18% APR debt on custom worlds!
    /\ LET isFamilyNet == IF Fixed THEN (pack = "study") ELSE TRUE
       IN anyDebt' = IF ~isFamilyNet THEN TRUE ELSE anyDebt
    /\ UNCHANGED <<pack, status, jobKind, layoffShield, bonusKmQueued, phantomBonusBug,
                   startAfterGeH, startedEmployedBug, burnout, rechargeCleared, outflow, otherHours,
                   probationEnded, probationInExposure, c3WaitDue, c3PausedForPlayer, c3AutoCappedBug>>

PassProbationWindow ==
    /\ ~probationEnded
    /\ probationEnded' = TRUE
    \* Bug in sim.ts:1235-1242: exposure ignores windowMonths / duringProbationOnly / requiresHousing
    /\ probationInExposure' = IF Fixed THEN FALSE ELSE TRUE
    /\ UNCHANGED <<pack, status, jobKind, layoffShield, bonusKmQueued, phantomBonusBug,
                   startAfterGeH, startedEmployedBug, burnout, rechargeCleared, outflow, otherHours,
                   cash, anyDebt, liveDebtSeen, c3WaitDue, c3PausedForPlayer, c3AutoCappedBug>>

ChooseC3Wait ==
    /\ pack = "custom" /\ c3WaitDue = 0 /\ ~c3PausedForPlayer /\ ~c3AutoCappedBug
    /\ c3WaitDue' = 3
    /\ UNCHANGED <<pack, status, jobKind, layoffShield, bonusKmQueued, phantomBonusBug,
                   startAfterGeH, startedEmployedBug, burnout, rechargeCleared, outflow, otherHours,
                   cash, anyDebt, liveDebtSeen, probationEnded, probationInExposure,
                   c3PausedForPlayer, c3AutoCappedBug>>

ResolveC3Wait ==
    /\ c3WaitDue = 3
    /\ c3WaitDue' = 0
    \* Bug in custom.ts:48-49 vs locale-cn.ts:18: delay=3 < pauseSpacing=4 -> always auto-capped!
    /\ IF Fixed THEN
         /\ c3PausedForPlayer' = TRUE
         /\ UNCHANGED c3AutoCappedBug
       ELSE
         /\ c3AutoCappedBug' = TRUE
         /\ UNCHANGED c3PausedForPlayer
    /\ UNCHANGED <<pack, status, jobKind, layoffShield, bonusKmQueued, phantomBonusBug,
                   startAfterGeH, startedEmployedBug, burnout, rechargeCleared, outflow, otherHours,
                   cash, anyDebt, liveDebtSeen, probationEnded, probationInExposure>>

Next ==
    \/ QuitCivilViaKS2
    \/ QueueBonusAndLoseJobSameMonth
    \/ ResolveQueuedBonusKm
    \/ BuildCustomStartAfterGeH
    \/ ApplyRechargeTactic
    \/ ApplyLargeExpenseAndHourReduction
    \/ SpendIntoDebtWhileOut
    \/ PassProbationWindow
    \/ ChooseC3Wait
    \/ ResolveC3Wait

\* ---- Safety Invariants ----

CivilExitClearsKindAndShield ==
    (status = "unemployed") => (jobKind # "civil" /\ ~layoffShield)

NoPhantomBonus == ~phantomBonusBug
StartAfterRespected == ~startedEmployedBug
RechargeClearsBurnout == rechargeCleared => ~burnout
NonNegativeBounds == outflow >= 0 /\ otherHours >= 0
CustomDebtNeverHidden == (pack = "custom" /\ liveDebtSeen) => anyDebt
ExpiredProbationZeroExposure == probationEnded => ~probationInExposure
DelayedWaitCanPause == ~c3AutoCappedBug

Safety ==
    /\ TypeOK
    /\ CivilExitClearsKindAndShield
    /\ NoPhantomBonus
    /\ StartAfterRespected
    /\ RechargeClearsBurnout
    /\ NonNegativeBounds
    /\ CustomDebtNeverHidden
    /\ ExpiredProbationZeroExposure
    /\ DelayedWaitCanPause

Spec == Init /\ [][Next]_vars
=============================================================================
