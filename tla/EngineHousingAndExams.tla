----------------------- MODULE EngineHousingAndExams -----------------------
(***************************************************************************)
(* Formal TLA+ Specification of Domain Pack Lifecycle State Machines:      *)
(*   SM-9:  Housing & Mortgage Lifecycle (buy/sell/eviction/tax/endings)   *)
(*   SM-10: Study & Exam Track Lifecycle (written/interview/adjust/        *)
(*          withdraw/grad-school flag isolation)                           *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Fixed  \* FALSE = buggy original, TRUE = fixed design

VARIABLES
    \* SM-9: Housing
    startedOwner,
    owns,
    everOwned,
    boughtLater,
    hasLoan,
    forcedMoveTag,
    h2Evicted,
    taxMode,          \* "rent" | "mortgage" | "none"
    roomMoodActive,
    overlapUntil,     \* -1 or > 0
    pendingPrepay,    \* 0..1
    \* SM-10: Exams & Study
    isPostgradWorld,
    examStage,        \* "written" | "interview" | "done"
    examFailCount,    \* 0..3
    examActive,
    examPassed,
    withdrawn,
    hasPassTag,
    writtenAdjustBug,
    customStudyingFlag,
    gradRiskFiredOnNonGrad,
    ending            \* "none" | "finally_bought" | "free_renter" | "eternal_candidate" | "made_it_in"

vars == <<
    startedOwner, owns, everOwned, boughtLater, hasLoan, forcedMoveTag, h2Evicted,
    taxMode, roomMoodActive, overlapUntil, pendingPrepay,
    isPostgradWorld, examStage, examFailCount, examActive, examPassed, withdrawn,
    hasPassTag, writtenAdjustBug, customStudyingFlag, gradRiskFiredOnNonGrad, ending
>>

TypeOK ==
    /\ startedOwner \in BOOLEAN
    /\ owns \in BOOLEAN
    /\ everOwned \in BOOLEAN
    /\ boughtLater \in BOOLEAN
    /\ hasLoan \in BOOLEAN
    /\ forcedMoveTag \in BOOLEAN
    /\ h2Evicted \in BOOLEAN
    /\ taxMode \in {"rent", "mortgage", "none"}
    /\ roomMoodActive \in BOOLEAN
    /\ overlapUntil \in {-1, 3}
    /\ pendingPrepay \in 0..1
    /\ isPostgradWorld \in BOOLEAN
    /\ examStage \in {"written", "interview", "done"}
    /\ examFailCount \in 0..3
    /\ examActive \in BOOLEAN
    /\ examPassed \in BOOLEAN
    /\ withdrawn \in BOOLEAN
    /\ hasPassTag \in BOOLEAN
    /\ writtenAdjustBug \in BOOLEAN
    /\ customStudyingFlag \in BOOLEAN
    /\ gradRiskFiredOnNonGrad \in BOOLEAN
    /\ ending \in {"none", "finally_bought", "free_renter", "eternal_candidate", "made_it_in"}

Init ==
    /\ startedOwner \in BOOLEAN
    /\ owns = startedOwner
    /\ everOwned = startedOwner
    /\ boughtLater = FALSE
    /\ hasLoan = startedOwner
    /\ forcedMoveTag = FALSE
    /\ h2Evicted = FALSE
    /\ taxMode = IF startedOwner THEN "mortgage" ELSE "rent"
    /\ roomMoodActive = FALSE
    /\ overlapUntil = IF startedOwner THEN 3 ELSE -1
    /\ pendingPrepay = 0
    /\ isPostgradWorld \in BOOLEAN
    /\ examStage = "written"
    /\ examFailCount = 0
    /\ examActive = isPostgradWorld
    /\ examPassed = FALSE
    /\ withdrawn = FALSE
    /\ hasPassTag = FALSE
    /\ writtenAdjustBug = FALSE
    /\ customStudyingFlag = FALSE
    /\ gradRiskFiredOnNonGrad = FALSE
    /\ ending = "none"

\* ---- SM-9: Housing Transitions ----

RentOutRoom ==
    /\ owns /\ ~roomMoodActive
    /\ roomMoodActive' = TRUE
    /\ UNCHANGED <<startedOwner, owns, everOwned, boughtLater, hasLoan, forcedMoveTag, h2Evicted,
                   taxMode, overlapUntil, pendingPrepay,
                   isPostgradWorld, examStage, examFailCount, examActive, examPassed, withdrawn,
                   hasPassTag, writtenAdjustBug, customStudyingFlag, gradRiskFiredOnNonGrad, ending>>

QueuePrepay ==
    /\ owns /\ hasLoan /\ pendingPrepay = 0
    /\ pendingPrepay' = 1
    /\ UNCHANGED <<startedOwner, owns, everOwned, boughtLater, hasLoan, forcedMoveTag, h2Evicted,
                   taxMode, roomMoodActive, overlapUntil,
                   isPostgradWorld, examStage, examFailCount, examActive, examPassed, withdrawn,
                   hasPassTag, writtenAdjustBug, customStudyingFlag, gradRiskFiredOnNonGrad, ending>>

SellHome ==
    /\ owns
    /\ owns' = FALSE
    /\ hasLoan' = FALSE
    \* Bug in housing.ts:283-300 & housing.ts:266: sell did not update taxMode, overlapUntil, pendingPrepay, or cancel roomMood
    /\ taxMode' = IF Fixed THEN "rent" ELSE taxMode
    /\ roomMoodActive' = IF Fixed THEN FALSE ELSE roomMoodActive
    /\ overlapUntil' = IF Fixed THEN -1 ELSE overlapUntil
    /\ pendingPrepay' = IF Fixed THEN 0 ELSE pendingPrepay
    /\ UNCHANGED <<startedOwner, everOwned, boughtLater, forcedMoveTag, h2Evicted,
                   isPostgradWorld, examStage, examFailCount, examActive, examPassed, withdrawn,
                   hasPassTag, writtenAdjustBug, customStudyingFlag, gradRiskFiredOnNonGrad, ending>>

BuyHomeLater ==
    /\ ~owns
    /\ owns' = TRUE
    /\ hasLoan' = TRUE
    \* Bug in housing.ts:278: boughtLater set even when everOwned was already TRUE (initial buyer who sold & rebought)!
    /\ boughtLater' = IF Fixed THEN (boughtLater \/ ~everOwned) ELSE TRUE
    /\ everOwned' = TRUE
    /\ taxMode' = IF Fixed THEN "mortgage" ELSE taxMode
    /\ overlapUntil' = 3
    /\ UNCHANGED <<startedOwner, forcedMoveTag, h2Evicted, roomMoodActive, pendingPrepay,
                   isPostgradWorld, examStage, examFailCount, examActive, examPassed, withdrawn,
                   hasPassTag, writtenAdjustBug, customStudyingFlag, gradRiskFiredOnNonGrad, ending>>

H2BuyFailsAndEvicts ==
    /\ ~owns /\ ~h2Evicted
    /\ h2Evicted' = TRUE
    \* Bug in housing.ts:323-325: failed H2:buy calls move() without adding forced_move tag!
    /\ forcedMoveTag' = IF Fixed THEN TRUE ELSE forcedMoveTag
    /\ UNCHANGED <<startedOwner, owns, everOwned, boughtLater, hasLoan,
                   taxMode, roomMoodActive, overlapUntil, pendingPrepay,
                   isPostgradWorld, examStage, examFailCount, examActive, examPassed, withdrawn,
                   hasPassTag, writtenAdjustBug, customStudyingFlag, gradRiskFiredOnNonGrad, ending>>

\* ---- SM-10: Exam & Study Transitions ----

PassWritten ==
    /\ isPostgradWorld /\ examActive /\ examStage = "written"
    /\ examStage' = "interview"
    /\ UNCHANGED <<startedOwner, owns, everOwned, boughtLater, hasLoan, forcedMoveTag, h2Evicted,
                   taxMode, roomMoodActive, overlapUntil, pendingPrepay,
                   isPostgradWorld, examFailCount, examActive, examPassed, withdrawn,
                   hasPassTag, writtenAdjustBug, customStudyingFlag, gradRiskFiredOnNonGrad, ending>>

FailCurrentStage ==
    /\ isPostgradWorld /\ examActive /\ examFailCount < 3
    /\ examActive' = FALSE
    /\ examFailCount' = examFailCount + 1
    /\ UNCHANGED <<startedOwner, owns, everOwned, boughtLater, hasLoan, forcedMoveTag, h2Evicted,
                   taxMode, roomMoodActive, overlapUntil, pendingPrepay,
                   isPostgradWorld, examStage, examPassed, withdrawn,
                   hasPassTag, writtenAdjustBug, customStudyingFlag, gradRiskFiredOnNonGrad, ending>>

RetakeExam ==
    /\ isPostgradWorld /\ ~examActive /\ ~examPassed /\ examFailCount < 3
    \* Bug in exams.ts:109: withdraw cleared active & passed without blocking future retake!
    /\ (Fixed => ~withdrawn)
    /\ examActive' = TRUE
    /\ examStage' = "written"
    /\ UNCHANGED <<startedOwner, owns, everOwned, boughtLater, hasLoan, forcedMoveTag, h2Evicted,
                   taxMode, roomMoodActive, overlapUntil, pendingPrepay,
                   isPostgradWorld, examFailCount, examPassed, withdrawn,
                   hasPassTag, writtenAdjustBug, customStudyingFlag, gradRiskFiredOnNonGrad, ending>>

AdjustAdmit ==
    /\ isPostgradWorld /\ ~examActive /\ ~examPassed /\ examFailCount > 0 /\ ~withdrawn
    \* Bug in study.ts:28-31: failing written (Feb) still offered adjust (impossibly early July enrollment)!
    /\ (Fixed => examStage = "interview")
    /\ examPassed' = TRUE
    /\ examStage' = "done"
    /\ writtenAdjustBug' = writtenAdjustBug \/ (examStage = "written")
    \* Bug in exams.ts:145-151: admit omitted exam_pass/postgrad_pass tags!
    /\ hasPassTag' = IF Fixed THEN TRUE ELSE hasPassTag
    /\ UNCHANGED <<startedOwner, owns, everOwned, boughtLater, hasLoan, forcedMoveTag, h2Evicted,
                   taxMode, roomMoodActive, overlapUntil, pendingPrepay,
                   isPostgradWorld, examFailCount, examActive, withdrawn,
                   customStudyingFlag, gradRiskFiredOnNonGrad, ending>>

WithdrawExam ==
    /\ isPostgradWorld /\ ~withdrawn /\ (examActive \/ examPassed)
    /\ examActive' = FALSE
    /\ examPassed' = FALSE
    /\ withdrawn' = TRUE
    /\ UNCHANGED <<startedOwner, owns, everOwned, boughtLater, hasLoan, forcedMoveTag, h2Evicted,
                   taxMode, roomMoodActive, overlapUntil, pendingPrepay,
                   isPostgradWorld, examStage, examFailCount, hasPassTag, writtenAdjustBug,
                   customStudyingFlag, gradRiskFiredOnNonGrad, ending>>

ApplyCustomStudyingFlagOnNonGrad ==
    /\ ~isPostgradWorld /\ ~customStudyingFlag
    /\ customStudyingFlag' = TRUE
    \* Bug in study.ts:169-181: grad-school risks gated only by flag:'studying' (not postgrad enrollment)!
    /\ gradRiskFiredOnNonGrad' = IF Fixed THEN FALSE ELSE TRUE
    /\ UNCHANGED <<startedOwner, owns, everOwned, boughtLater, hasLoan, forcedMoveTag, h2Evicted,
                   taxMode, roomMoodActive, overlapUntil, pendingPrepay,
                   isPostgradWorld, examStage, examFailCount, examActive, examPassed, withdrawn,
                   hasPassTag, writtenAdjustBug, ending>>

EvaluateEnding ==
    /\ ending = "none"
    /\ ending' =
         IF examPassed /\ ~hasPassTag /\ examFailCount >= 3 THEN "eternal_candidate"
         ELSE IF examPassed /\ hasPassTag THEN "made_it_in"
         ELSE IF boughtLater /\ owns THEN "finally_bought"
         ELSE IF ~everOwned /\ ~forcedMoveTag /\ h2Evicted THEN "free_renter"
         ELSE "none"
    /\ UNCHANGED <<startedOwner, owns, everOwned, boughtLater, hasLoan, forcedMoveTag, h2Evicted,
                   taxMode, roomMoodActive, overlapUntil, pendingPrepay,
                   isPostgradWorld, examStage, examFailCount, examActive, examPassed, withdrawn,
                   hasPassTag, writtenAdjustBug, customStudyingFlag, gradRiskFiredOnNonGrad>>

Next ==
    \/ RentOutRoom
    \/ QueuePrepay
    \/ SellHome
    \/ BuyHomeLater
    \/ H2BuyFailsAndEvicts
    \/ PassWritten
    \/ FailCurrentStage
    \/ RetakeExam
    \/ AdjustAdmit
    \/ WithdrawExam
    \/ ApplyCustomStudyingFlagOnNonGrad
    \/ EvaluateEnding

\* ---- Safety Invariants ----

EvictedNeverFreeRenter ==
    h2Evicted => (forcedMoveTag /\ ending # "free_renter")

FinallyBoughtOnlyForInitialRenter ==
    (ending = "finally_bought") => ~startedOwner

TaxModeMatchesOwnership ==
    (owns /\ hasLoan => taxMode = "mortgage") /\ (~owns => taxMode = "rent")

SellCleansArtifacts ==
    ~owns => (~roomMoodActive /\ overlapUntil = -1 /\ pendingPrepay = 0)

WithdrawnNeverResurrects ==
    withdrawn => ~examActive

NoWrittenAdjust == ~writtenAdjustBug

AdmittedGradNeverEternalCandidate ==
    examPassed => (hasPassTag /\ ending # "eternal_candidate")

GradRisksIsolatedToPostgrad ==
    ~gradRiskFiredOnNonGrad

Safety ==
    /\ TypeOK
    /\ EvictedNeverFreeRenter
    /\ FinallyBoughtOnlyForInitialRenter
    /\ TaxModeMatchesOwnership
    /\ SellCleansArtifacts
    /\ WithdrawnNeverResurrects
    /\ NoWrittenAdjust
    /\ AdmittedGradNeverEternalCandidate
    /\ GradRisksIsolatedToPostgrad

Spec == Init /\ [][Next]_vars
=============================================================================
