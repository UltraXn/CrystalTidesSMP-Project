---- MODULE GachaBenefit ----
EXTENDS Integers, FiniteSets

CONSTANTS LegacyFallback, RestoreOnUnknownCommit
VARIABLES available, attempt, committed

Workers == 1..2

\* One free-roll eligibility window. The legacy path checks eligibility
\* without writing a durable claim. Event unlocks are consumed in MySQL.
Init == /\ available = TRUE
        /\ attempt = [i \in Workers |-> "idle"]
        /\ committed = {}

Reserve(i) == /\ attempt[i] = "idle"
              /\ available
              /\ (~LegacyFallback \/ committed = {})
              /\ attempt' = [attempt EXCEPT ![i] = "reserved"]
              /\ available' = LegacyFallback
              /\ UNCHANGED committed

CommitRoll(i) == /\ attempt[i] = "reserved"
                 /\ attempt' = [attempt EXCEPT ![i] = "awaitingCommitReply"]
                 /\ committed' = committed \cup {i}
                 /\ UNCHANGED available

ReceiveCommitReply(i) == /\ attempt[i] = "awaitingCommitReply"
                         /\ attempt' = [attempt EXCEPT ![i] = "finished"]
                         /\ UNCHANGED <<available, committed>>

RestoreBenefit(i) == /\ attempt' = [attempt EXCEPT ![i] = "failed"]
                     /\ available' = TRUE
                     /\ UNCHANGED committed

RollbackFailedRoll(i) == /\ attempt[i] = "reserved"
                         /\ RestoreBenefit(i)

LoseCommitReply(i) == /\ attempt[i] = "awaitingCommitReply"
                      /\ attempt' = [attempt EXCEPT ![i] = "failed"]
                      /\ available' = (available \/ RestoreOnUnknownCommit)
                      /\ UNCHANGED committed

CrashBeforeCommit(i) == /\ attempt[i] = "reserved"
                        /\ attempt' = [attempt EXCEPT ![i] = "failed"]
                        /\ UNCHANGED <<available, committed>>

Next == \E i \in Workers : Reserve(i) \/ CommitRoll(i) \/ ReceiveCommitReply(i)
                           \/ RollbackFailedRoll(i) \/ LoseCommitReply(i)
                           \/ CrashBeforeCommit(i)

BenefitCommittedAtMostOnce == Cardinality(committed) <= 1
UnusedBenefitRecoverable == \/ committed # {} \/ available
                            \/ \E i \in Workers : attempt[i] = "reserved"
====
