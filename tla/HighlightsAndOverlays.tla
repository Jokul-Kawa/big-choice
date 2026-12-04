------------------------ MODULE HighlightsAndOverlays ------------------------
(***************************************************************************)
(* Formal TLA+ Specification of:                                           *)
(*   SM-4: Highlight Queue, Single-Canvas FIFO Lock & 450ms Fade-Out Timer *)
(*   SM-7: KeyMomentCard Local State & CustomOption/PlannedEvents Abort    *)
(***************************************************************************)
EXTENDS Naturals, Sequences, FiniteSets

CONSTANTS
    Worlds,      \* {1, 2}
    Fixed        \* FALSE = buggy original, TRUE = fixed design

VARIABLES
    \* SM-4: Highlights
    hlEnabled,
    visible,          \* [Worlds -> BOOLEAN]
    queueLen,         \* [Worlds -> 0..2]
    queueEpoch,       \* [Worlds -> 0..2] (identifies highlight generation)
    lockLine,         \* Sequence of worlds holding/waiting for canvas
    fadeActive,       \* [Worlds -> BOOLEAN]
    fadeEpoch,        \* [Worlds -> 0..2]
    staleDropBug,     \* BOOLEAN
    \* SM-4b: preCard tracking across off-screen / t=1 / branch switch
    preCardPending,   \* [Worlds -> BOOLEAN]
    playedPre,        \* [Worlds -> BOOLEAN]
    postCardDupBug,   \* BOOLEAN
    \* SM-7: CustomOption / PlannedEvents cancel & KeyMomentCard local state
    translateBusy,
    translateAborted,
    cancelErrorBug,
    kmId,             \* 1..2
    kmLocalDirty,     \* BOOLEAN (note/back/custom edited on current KM)
    kmLocalLeakBug,   \* BOOLEAN (TRUE iff stale note/back/custom leaked across KM switch)
    curMonth,         \* 1..3
    draftPlanMonth,   \* 1..3
    pastPlanSavedBug  \* BOOLEAN

vars == <<
    hlEnabled, visible, queueLen, queueEpoch, lockLine, fadeActive, fadeEpoch, staleDropBug,
    preCardPending, playedPre, postCardDupBug,
    translateBusy, translateAborted, cancelErrorBug,
    kmId, kmLocalDirty, kmLocalLeakBug, curMonth, draftPlanMonth, pastPlanSavedBug
>>

InSeq(s, x) == \E i \in 1..Len(s) : s[i] = x
RemoveFromSeq(s, x) == SelectSeq(s, LAMBDA y : y # x)

TypeOK ==
    /\ hlEnabled \in BOOLEAN
    /\ visible \in [Worlds -> BOOLEAN]
    /\ queueLen \in [Worlds -> 0..2]
    /\ queueEpoch \in [Worlds -> 0..2]
    /\ Len(lockLine) <= Cardinality(Worlds)
    /\ fadeActive \in [Worlds -> BOOLEAN]
    /\ fadeEpoch \in [Worlds -> 0..2]
    /\ staleDropBug \in BOOLEAN
    /\ preCardPending \in [Worlds -> BOOLEAN]
    /\ playedPre \in [Worlds -> BOOLEAN]
    /\ postCardDupBug \in BOOLEAN
    /\ translateBusy \in BOOLEAN
    /\ translateAborted \in BOOLEAN
    /\ cancelErrorBug \in BOOLEAN
    /\ kmId \in 1..2
    /\ kmLocalDirty \in BOOLEAN
    /\ kmLocalLeakBug \in BOOLEAN
    /\ curMonth \in 1..3
    /\ draftPlanMonth \in 1..3
    /\ pastPlanSavedBug \in BOOLEAN

Init ==
    /\ hlEnabled = TRUE
    /\ visible = [w \in Worlds |-> (w = 1)]
    /\ queueLen = [w \in Worlds |-> 0]
    /\ queueEpoch = [w \in Worlds |-> 0]
    /\ lockLine = <<>>
    /\ fadeActive = [w \in Worlds |-> FALSE]
    /\ fadeEpoch = [w \in Worlds |-> 0]
    /\ staleDropBug = FALSE
    /\ preCardPending = [w \in Worlds |-> FALSE]
    /\ playedPre = [w \in Worlds |-> FALSE]
    /\ postCardDupBug = FALSE
    /\ translateBusy = FALSE
    /\ translateAborted = FALSE
    /\ cancelErrorBug = FALSE
    /\ kmId = 1
    /\ kmLocalDirty = FALSE
    /\ kmLocalLeakBug = FALSE
    /\ curMonth = 1
    /\ draftPlanMonth = 2
    /\ pastPlanSavedBug = FALSE

\* ---- SM-4: Highlights ----

EnqueueHighlight(w) ==
    /\ hlEnabled /\ visible[w] /\ queueLen[w] = 0 /\ queueEpoch[w] < 2
    /\ queueLen' = [queueLen EXCEPT ![w] = 1]
    /\ queueEpoch' = [queueEpoch EXCEPT ![w] = queueEpoch[w] + 1]
    /\ lockLine' = IF InSeq(lockLine, w) THEN lockLine ELSE Append(lockLine, w)
    /\ UNCHANGED <<hlEnabled, visible, fadeActive, fadeEpoch, staleDropBug,
                   preCardPending, playedPre, postCardDupBug,
                   translateBusy, translateAborted, cancelErrorBug,
                   kmId, kmLocalDirty, kmLocalLeakBug, curMonth, draftPlanMonth, pastPlanSavedBug>>

StartFadeOut(w) ==
    /\ Len(lockLine) > 0 /\ lockLine[1] = w /\ queueLen[w] > 0 /\ ~fadeActive[w]
    /\ fadeActive' = [fadeActive EXCEPT ![w] = TRUE]
    /\ fadeEpoch' = [fadeEpoch EXCEPT ![w] = queueEpoch[w]]
    /\ UNCHANGED <<hlEnabled, visible, queueLen, queueEpoch, lockLine, staleDropBug,
                   preCardPending, playedPre, postCardDupBug,
                   translateBusy, translateAborted, cancelErrorBug,
                   kmId, kmLocalDirty, kmLocalLeakBug, curMonth, draftPlanMonth, pastPlanSavedBug>>

SwipeAway(w) ==
    /\ visible[w]
    /\ visible' = [visible EXCEPT ![w] = FALSE]
    /\ queueLen' = [queueLen EXCEPT ![w] = 0]
    /\ lockLine' = RemoveFromSeq(lockLine, w)
    \* Fixed: unmount cleanup cancels the 450ms fade-out timer
    /\ fadeActive' = IF Fixed THEN [fadeActive EXCEPT ![w] = FALSE] ELSE fadeActive
    /\ UNCHANGED <<hlEnabled, queueEpoch, fadeEpoch, staleDropBug,
                   preCardPending, playedPre, postCardDupBug,
                   translateBusy, translateAborted, cancelErrorBug,
                   kmId, kmLocalDirty, kmLocalLeakBug, curMonth, draftPlanMonth, pastPlanSavedBug>>

SwipeBack(w) ==
    /\ ~visible[w]
    /\ visible' = [visible EXCEPT ![w] = TRUE]
    /\ UNCHANGED <<hlEnabled, queueLen, queueEpoch, lockLine, fadeActive, fadeEpoch, staleDropBug,
                   preCardPending, playedPre, postCardDupBug,
                   translateBusy, translateAborted, cancelErrorBug,
                   kmId, kmLocalDirty, kmLocalLeakBug, curMonth, draftPlanMonth, pastPlanSavedBug>>

FireFadeTimer(w) ==
    /\ fadeActive[w]
    /\ fadeActive' = [fadeActive EXCEPT ![w] = FALSE]
    /\ IF queueLen[w] > 0 /\ fadeEpoch[w] # queueEpoch[w] THEN
         \* Stale timer fired after swipe-away + new highlight enqueue!
         /\ staleDropBug' = TRUE
         /\ queueLen' = [queueLen EXCEPT ![w] = queueLen[w] - 1]
         /\ lockLine' = IF queueLen[w] = 1 THEN RemoveFromSeq(lockLine, w) ELSE lockLine
       ELSE IF queueLen[w] > 0 THEN
         /\ staleDropBug' = staleDropBug
         /\ queueLen' = [queueLen EXCEPT ![w] = queueLen[w] - 1]
         /\ lockLine' = IF queueLen[w] = 1 THEN RemoveFromSeq(lockLine, w) ELSE lockLine
       ELSE
         /\ UNCHANGED <<staleDropBug, queueLen, lockLine>>
    /\ UNCHANGED <<hlEnabled, visible, queueEpoch, fadeEpoch,
                   preCardPending, playedPre, postCardDupBug,
                   translateBusy, translateAborted, cancelErrorBug,
                   kmId, kmLocalDirty, kmLocalLeakBug, curMonth, draftPlanMonth, pastPlanSavedBug>>

ToggleHighlightsOff ==
    /\ hlEnabled
    /\ hlEnabled' = FALSE
    \* Bug in useWorldHighlights.ts:47: clock unchanged -> queue & lock never cleared!
    /\ IF Fixed THEN
         /\ queueLen' = [w \in Worlds |-> 0]
         /\ lockLine' = <<>>
         /\ fadeActive' = [w \in Worlds |-> FALSE]
       ELSE
         /\ UNCHANGED <<queueLen, lockLine, fadeActive>>
    /\ UNCHANGED <<visible, queueEpoch, fadeEpoch, staleDropBug,
                   preCardPending, playedPre, postCardDupBug,
                   translateBusy, translateAborted, cancelErrorBug,
                   kmId, kmLocalDirty, kmLocalLeakBug, curMonth, draftPlanMonth, pastPlanSavedBug>>

TriggerOffScreenPreCard(w) ==
    /\ ~visible[w] /\ ~preCardPending[w]
    /\ preCardPending' = [preCardPending EXCEPT ![w] = TRUE]
    \* Fixed: record playedPre even when skipped off-screen so it never plays post-decision!
    /\ playedPre' = IF Fixed THEN [playedPre EXCEPT ![w] = TRUE] ELSE playedPre
    /\ UNCHANGED <<hlEnabled, visible, queueLen, queueEpoch, lockLine, fadeActive, fadeEpoch, staleDropBug,
                   postCardDupBug, translateBusy, translateAborted, cancelErrorBug,
                   kmId, kmLocalDirty, kmLocalLeakBug, curMonth, draftPlanMonth, pastPlanSavedBug>>

DecideAndStepAfterPreCard(w) ==
    /\ preCardPending[w]
    /\ preCardPending' = [preCardPending EXCEPT ![w] = FALSE]
    /\ postCardDupBug' = postCardDupBug \/ (~playedPre[w])
    /\ UNCHANGED <<hlEnabled, visible, queueLen, queueEpoch, lockLine, fadeActive, fadeEpoch, staleDropBug,
                   playedPre, translateBusy, translateAborted, cancelErrorBug,
                   kmId, kmLocalDirty, kmLocalLeakBug, curMonth, draftPlanMonth, pastPlanSavedBug>>

\* ---- SM-7: CustomOption/PlannedEvents Abort & KeyMomentCard ----

StartTranslate ==
    /\ ~translateBusy
    /\ translateBusy' = TRUE
    /\ translateAborted' = FALSE
    /\ UNCHANGED <<hlEnabled, visible, queueLen, queueEpoch, lockLine, fadeActive, fadeEpoch, staleDropBug,
                   preCardPending, playedPre, postCardDupBug,
                   cancelErrorBug, kmId, kmLocalDirty, kmLocalLeakBug, curMonth, draftPlanMonth, pastPlanSavedBug>>

CancelTranslate ==
    /\ translateBusy
    /\ translateAborted' = TRUE
    /\ translateBusy' = FALSE
    \* Bug in CustomOption.tsx:47 & PlannedEvents.tsx:62: aborted promise enters catch & shows error!
    /\ cancelErrorBug' = IF Fixed THEN cancelErrorBug ELSE TRUE
    /\ UNCHANGED <<hlEnabled, visible, queueLen, queueEpoch, lockLine, fadeActive, fadeEpoch, staleDropBug,
                   preCardPending, playedPre, postCardDupBug,
                   kmId, kmLocalDirty, kmLocalLeakBug, curMonth, draftPlanMonth, pastPlanSavedBug>>

EditKmLocal ==
    /\ ~kmLocalDirty
    /\ kmLocalDirty' = TRUE
    /\ UNCHANGED <<hlEnabled, visible, queueLen, queueEpoch, lockLine, fadeActive, fadeEpoch, staleDropBug,
                   preCardPending, playedPre, postCardDupBug,
                   translateBusy, translateAborted, cancelErrorBug,
                   kmId, kmLocalLeakBug, curMonth, draftPlanMonth, pastPlanSavedBug>>

ExternalKmSwitch ==
    /\ kmId = 1
    /\ kmId' = 2
    \* Bug in Play.tsx:287: KeyMomentCard lacked key prop -> stale note/back/custom leaked!
    /\ kmLocalDirty' = IF Fixed THEN FALSE ELSE kmLocalDirty
    /\ kmLocalLeakBug' = kmLocalLeakBug \/ (~Fixed /\ kmLocalDirty)
    /\ UNCHANGED <<hlEnabled, visible, queueLen, queueEpoch, lockLine, fadeActive, fadeEpoch, staleDropBug,
                   preCardPending, playedPre, postCardDupBug,
                   translateBusy, translateAborted, cancelErrorBug,
                   curMonth, draftPlanMonth, pastPlanSavedBug>>

AdvanceClockWhilePlanOpen ==
    /\ curMonth < 3
    /\ curMonth' = curMonth + 1
    /\ UNCHANGED <<hlEnabled, visible, queueLen, queueEpoch, lockLine, fadeActive, fadeEpoch, staleDropBug,
                   preCardPending, playedPre, postCardDupBug,
                   translateBusy, translateAborted, cancelErrorBug,
                   kmId, kmLocalDirty, kmLocalLeakBug, draftPlanMonth, pastPlanSavedBug>>

SavePlannedEvent ==
    /\ LET effectiveAt == IF Fixed /\ draftPlanMonth <= curMonth THEN (IF curMonth < 3 THEN curMonth + 1 ELSE 3) ELSE draftPlanMonth
       IN pastPlanSavedBug' = pastPlanSavedBug \/ (effectiveAt <= curMonth /\ curMonth < 3)
    /\ UNCHANGED <<hlEnabled, visible, queueLen, queueEpoch, lockLine, fadeActive, fadeEpoch, staleDropBug,
                   preCardPending, playedPre, postCardDupBug,
                   translateBusy, translateAborted, cancelErrorBug,
                   kmId, kmLocalDirty, kmLocalLeakBug, curMonth, draftPlanMonth>>

Next ==
    \/ \E w \in Worlds : EnqueueHighlight(w)
    \/ \E w \in Worlds : StartFadeOut(w)
    \/ \E w \in Worlds : SwipeAway(w)
    \/ \E w \in Worlds : SwipeBack(w)
    \/ \E w \in Worlds : FireFadeTimer(w)
    \/ ToggleHighlightsOff
    \/ \E w \in Worlds : TriggerOffScreenPreCard(w)
    \/ \E w \in Worlds : DecideAndStepAfterPreCard(w)
    \/ StartTranslate
    \/ CancelTranslate
    \/ EditKmLocal
    \/ ExternalKmSwitch
    \/ AdvanceClockWhilePlanOpen
    \/ SavePlannedEvent

\* ---- Safety Invariants ----

DisabledClearsHighlights ==
    ~hlEnabled => (Len(lockLine) = 0 /\ \A w \in Worlds : queueLen[w] = 0)

NoStaleFadeDrop == ~staleDropBug
NoPostCardDuplicate == ~postCardDupBug
CancelNeverErrors == ~cancelErrorBug
KmLocalResetOnSwitch == ~kmLocalLeakBug
PlanNeverSavedInPast == ~pastPlanSavedBug

Safety ==
    /\ TypeOK
    /\ DisabledClearsHighlights
    /\ NoStaleFadeDrop
    /\ NoPostCardDuplicate
    /\ CancelNeverErrors
    /\ KmLocalResetOnSwitch
    /\ PlanNeverSavedInPast

Spec == Init /\ [][Next]_vars
=============================================================================
