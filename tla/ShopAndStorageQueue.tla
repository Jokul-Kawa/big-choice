------------------------ MODULE ShopAndStorageQueue ------------------------
(***************************************************************************)
(* Formal TLA+ Specification of:                                           *)
(*   SM-12a: IndexedDB Serialized Write Queue vs Concurrent Reads          *)
(*           (saveGame/deleteGame vs listGames; recordEndings vs loadAlbum)*)
(*   SM-12b: Shop Paywall Earned-Gate, Checkout Dismissal & Keepsake Start *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Fixed  \* FALSE = buggy original, TRUE = fixed design

VARIABLES
    \* SM-12a: Storage read-after-write linearizability
    issuedWriteVer,     \* 0..2
    committedWriteVer,  \* 0..2
    staleReadBug,
    \* SM-12b: Shop Paywall & Keepsake
    ctxBlocked,         \* TRUE = earned requirement NOT met
    redeemedWhileBlockedBug,
    paywallOpen,
    payBusy,
    silentSideEffectBug,
    keepsakeStartFailed,
    keepsakeScreenHijackBug

vars == <<
    issuedWriteVer, committedWriteVer, staleReadBug,
    ctxBlocked, redeemedWhileBlockedBug,
    paywallOpen, payBusy, silentSideEffectBug,
    keepsakeStartFailed, keepsakeScreenHijackBug
>>

TypeOK ==
    /\ issuedWriteVer \in 0..2
    /\ committedWriteVer \in 0..2
    /\ committedWriteVer <= issuedWriteVer
    /\ staleReadBug \in BOOLEAN
    /\ ctxBlocked \in BOOLEAN
    /\ redeemedWhileBlockedBug \in BOOLEAN
    /\ paywallOpen \in BOOLEAN
    /\ payBusy \in BOOLEAN
    /\ silentSideEffectBug \in BOOLEAN
    /\ keepsakeStartFailed \in BOOLEAN
    /\ keepsakeScreenHijackBug \in BOOLEAN

Init ==
    /\ issuedWriteVer = 0
    /\ committedWriteVer = 0
    /\ staleReadBug = FALSE
    /\ ctxBlocked = TRUE
    /\ redeemedWhileBlockedBug = FALSE
    /\ paywallOpen = TRUE
    /\ payBusy = FALSE
    /\ silentSideEffectBug = FALSE
    /\ keepsakeStartFailed = FALSE
    /\ keepsakeScreenHijackBug = FALSE

\* ---- SM-12a: Storage Queue ----

IssueWrite ==
    /\ issuedWriteVer < 2
    /\ issuedWriteVer' = issuedWriteVer + 1
    /\ UNCHANGED <<committedWriteVer, staleReadBug, ctxBlocked, redeemedWhileBlockedBug,
                   paywallOpen, payBusy, silentSideEffectBug, keepsakeStartFailed, keepsakeScreenHijackBug>>

CommitWrite ==
    /\ committedWriteVer < issuedWriteVer
    /\ committedWriteVer' = committedWriteVer + 1
    /\ UNCHANGED <<issuedWriteVer, staleReadBug, ctxBlocked, redeemedWhileBlockedBug,
                   paywallOpen, payBusy, silentSideEffectBug, keepsakeStartFailed, keepsakeScreenHijackBug>>

ReadStorage ==
    \* Bug in storage.ts:67,88: listGames() & loadAlbum() bypassed gamesQueue/albumQueue!
    /\ IF Fixed THEN
         \* Fixed: reads await the write queue before reading IndexedDB
         /\ committedWriteVer = issuedWriteVer
         /\ UNCHANGED staleReadBug
       ELSE
         /\ staleReadBug' = staleReadBug \/ (committedWriteVer < issuedWriteVer)
    /\ UNCHANGED <<issuedWriteVer, committedWriteVer, ctxBlocked, redeemedWhileBlockedBug,
                   paywallOpen, payBusy, silentSideEffectBug, keepsakeStartFailed, keepsakeScreenHijackBug>>

\* ---- SM-12b: Paywall & Keepsake ----

RedeemCode ==
    /\ paywallOpen
    \* Bug in PaywallSheet.tsx:101-102: redeem button ignored ctx.blocked!
    /\ (Fixed => ~ctxBlocked)
    /\ redeemedWhileBlockedBug' = redeemedWhileBlockedBug \/ ctxBlocked
    /\ UNCHANGED <<issuedWriteVer, committedWriteVer, staleReadBug, ctxBlocked,
                   paywallOpen, payBusy, silentSideEffectBug, keepsakeStartFailed, keepsakeScreenHijackBug>>

StartCheckout ==
    /\ paywallOpen /\ ~ctxBlocked /\ ~payBusy
    /\ payBusy' = TRUE
    /\ UNCHANGED <<issuedWriteVer, committedWriteVer, staleReadBug, ctxBlocked, redeemedWhileBlockedBug,
                   paywallOpen, silentSideEffectBug, keepsakeStartFailed, keepsakeScreenHijackBug>>

EarnRequirement ==
    /\ ctxBlocked
    /\ ctxBlocked' = FALSE
    /\ UNCHANGED <<issuedWriteVer, committedWriteVer, staleReadBug, redeemedWhileBlockedBug,
                   paywallOpen, payBusy, silentSideEffectBug, keepsakeStartFailed, keepsakeScreenHijackBug>>

DismissPaywall ==
    /\ paywallOpen
    /\ paywallOpen' = FALSE
    /\ UNCHANGED <<issuedWriteVer, committedWriteVer, staleReadBug, ctxBlocked, redeemedWhileBlockedBug,
                   payBusy, silentSideEffectBug, keepsakeStartFailed, keepsakeScreenHijackBug>>

CheckoutSettles ==
    /\ payBusy
    /\ payBusy' = FALSE
    \* Bug in PaywallSheet.tsx:85-90: settling after modal dismissed still triggers afterUnlock()!
    /\ IF ~Fixed /\ ~paywallOpen THEN
         silentSideEffectBug' = TRUE
       ELSE
         UNCHANGED silentSideEffectBug
    /\ UNCHANGED <<issuedWriteVer, committedWriteVer, staleReadBug, ctxBlocked, redeemedWhileBlockedBug,
                   paywallOpen, keepsakeStartFailed, keepsakeScreenHijackBug>>

KeepsakePickGameFails ==
    /\ ~keepsakeStartFailed
    /\ keepsakeStartFailed' = TRUE
    \* Bug in KeepsakeBook.tsx:35: start().then(() => go('keepsake')) ran even when start() failed!
    /\ keepsakeScreenHijackBug' = IF Fixed THEN FALSE ELSE TRUE
    /\ UNCHANGED <<issuedWriteVer, committedWriteVer, staleReadBug, ctxBlocked, redeemedWhileBlockedBug,
                   paywallOpen, payBusy, silentSideEffectBug>>

Next ==
    \/ IssueWrite
    \/ CommitWrite
    \/ ReadStorage
    \/ RedeemCode
    \/ EarnRequirement
    \/ StartCheckout
    \/ DismissPaywall
    \/ CheckoutSettles
    \/ KeepsakePickGameFails

\* ---- Safety Invariants ----

ReadAfterWriteLinearizable == ~staleReadBug
RedeemRespectsEarnedGate == ~redeemedWhileBlockedBug
NoSilentCheckoutSideEffect == ~silentSideEffectBug
NoKeepsakeHijackOnFailure == ~keepsakeScreenHijackBug

Safety ==
    /\ TypeOK
    /\ ReadAfterWriteLinearizable
    /\ RedeemRespectsEarnedGate
    /\ NoSilentCheckoutSideEffect
    /\ NoKeepsakeHijackOnFailure

Spec == Init /\ [][Next]_vars
=============================================================================
