---- MODULE GachaProviderDelivery ----
EXTENDS Integers

Kinds == {"currency", "item", "xp"}
VARIABLES running, inFlight, receipts, grants, acknowledged, restarts
vars == <<running, inFlight, receipts, grants, acknowledged, restarts>>

Init == /\ running = TRUE
        /\ inFlight = {}
        /\ receipts = {}
        /\ grants = [k \in Kinds |-> 0]
        /\ acknowledged = {}
        /\ restarts = 0

Start(k) == /\ running /\ k \notin (inFlight \cup acknowledged)
            /\ inFlight' = inFlight \cup {k}
            /\ UNCHANGED <<running, receipts, grants, acknowledged, restarts>>

\* A provider transaction stores one durable receipt with the reward effect.
Save(k) == /\ k \in inFlight /\ k \notin receipts
           /\ receipts' = receipts \cup {k}
           /\ grants' = [grants EXCEPT ![k] = @ + 1]
           /\ UNCHANGED <<running, inFlight, acknowledged, restarts>>

Ack(k) == /\ k \in (receipts \cap inFlight)
          /\ acknowledged' = acknowledged \cup {k}
          /\ inFlight' = inFlight \ {k}
          /\ UNCHANGED <<running, receipts, grants, restarts>>

Crash == /\ running /\ restarts < 2
         /\ running' = FALSE /\ inFlight' = {}
         /\ restarts' = restarts + 1
         /\ UNCHANGED <<receipts, grants, acknowledged>>

Restart == /\ ~running /\ running' = TRUE
           /\ UNCHANGED <<inFlight, receipts, grants, acknowledged, restarts>>

Next == \/ Crash \/ Restart \/ \E k \in Kinds : Start(k) \/ Save(k) \/ Ack(k)
Spec == /\ Init /\ [][Next]_vars /\ WF_vars(Restart)
        /\ \A k \in Kinds : WF_vars(Start(k)) /\ WF_vars(Save(k)) /\ WF_vars(Ack(k))

AtMostOnce == \A k \in Kinds : grants[k] <= 1
AckRequiresGrant == \A k \in acknowledged : grants[k] = 1
AllRewardsEventuallyArrive == <>(acknowledged = Kinds)
====
