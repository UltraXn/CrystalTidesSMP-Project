---- MODULE GachaRollRetry ----
EXTENDS Integers, FiniteSets

CONSTANTS DeduplicateRolls, RecoverableDelivery
VARIABLES balance, request, rows

Attempts == 1..2
QueuedRows == {i \in Attempts : rows[i] # "absent"}
Credits == {i \in Attempts : rows[i] = "credited"}

\* One paid, quantity-one roll, sufficient balance for both attempts, and a
\* command-producing outcome on both attempts. The linked account is stable.
Init == /\ balance = 2
        /\ request = "first"
        /\ rows = [i \in Attempts |-> "absent"]

CommitRoll(i) == /\ rows[i] = "absent"
                 /\ balance > 0
                 /\ (i = 1 \/ ~DeduplicateRolls)
                 /\ request = IF i = 1 THEN "first" ELSE "retry"
                 /\ balance' = balance - 1
                 /\ rows' = [rows EXCEPT ![i] = "pending"]
                 /\ request' = IF i = 1 THEN "awaitingReply" ELSE "finished"

LoseFirstReply == /\ request = "awaitingReply"
                  /\ request' = "retry"
                  /\ UNCHANGED <<balance, rows>>

ReceiveFirstReply == /\ request = "awaitingReply"
                     /\ request' = "finished"
                     /\ UNCHANGED <<balance, rows>>

ReplayReceipt == /\ request = "retry" /\ DeduplicateRolls
                 /\ request' = "finished"
                 /\ UNCHANGED <<balance, rows>>

ClaimCommand(i) == /\ rows[i] = "pending"
                   /\ rows' = [rows EXCEPT ![i] = "claimed"]
                   /\ UNCHANGED <<balance, request>>

DispatchCommand(i) == /\ rows[i] = "claimed"
                      /\ rows' = [rows EXCEPT ![i] = "credited"]
                      /\ UNCHANGED <<balance, request>>

BridgeRestart == /\ \E i \in Attempts : rows[i] = "claimed"
                 /\ rows' = [i \in Attempts |->
                       IF rows[i] # "claimed" THEN rows[i]
                       ELSE IF RecoverableDelivery THEN "pending" ELSE "lost"]
                 /\ UNCHANGED <<balance, request>>

Next == \/ LoseFirstReply \/ ReceiveFirstReply \/ ReplayReceipt \/ BridgeRestart
        \/ \E i \in Attempts : CommitRoll(i) \/ ClaimCommand(i) \/ DispatchCommand(i)

BalanceMatchesQueue == 2 - balance = Cardinality(QueuedRows)
OneChargeAndOneQueueRow == 2 - balance <= 1 /\ Cardinality(QueuedRows) <= 1
OneRewardCredit == Cardinality(Credits) <= 1
NoLostReward == \A i \in Attempts : rows[i] # "lost"
====
