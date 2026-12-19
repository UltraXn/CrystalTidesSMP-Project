---- MODULE GachaRewardDelivery ----
EXTENDS Integers

CONSTANT MarkBeforeDispatch
VARIABLES phase, credits

Init == /\ phase = "pending"
        /\ credits = 0

\* One row in web_pending_commands. Two credits suffice to falsify the invariant.
ClaimCommand == /\ phase = "pending"
                /\ credits < 2
                /\ phase' = "scheduled"
                /\ UNCHANGED credits

DispatchCommand == /\ phase = "scheduled"
                   /\ credits' = credits + 1
                   /\ phase' = IF MarkBeforeDispatch THEN "done" ELSE "dispatched"

\* Only the mark-after policy has a separate acknowledgment step.
ConfirmDispatch == /\ phase = "dispatched"
                   /\ phase' = "done"
                   /\ UNCHANGED credits

\* A restart loses the scheduled task but preserves the database flag and credits.
Restart == /\ phase \in {"scheduled", "dispatched"}
           /\ phase' = IF MarkBeforeDispatch THEN "done" ELSE "pending"
           /\ UNCHANGED credits

Next == ClaimCommand \/ DispatchCommand \/ ConfirmDispatch \/ Restart
CreditedAtMostOnce == credits <= 1
====
