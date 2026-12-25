---- MODULE PollVoting ----
EXTENDS Integers, FiniteSets

VARIABLES open, options, checked, votes, tallies, lateVote

Users == 1..2
OriginalOptions == {1, 2}
ReplacementOptions == {3, 4}
AllOptions == OriginalOptions \cup ReplacementOptions

\* API validation and database commit are separate steps. The trigger, the
\* edit RPC, and close serialize their committed effects on the parent row.
Init == /\ open = TRUE
        /\ options = OriginalOptions
        /\ checked = {}
        /\ votes = {}
        /\ tallies = [o \in AllOptions |-> 0]
        /\ lateVote = FALSE

Precheck(u, o) == /\ open /\ o \in options /\ <<u, o>> \notin checked
                 /\ checked' = checked \cup {<<u, o>>}
                 /\ UNCHANGED <<open, options, votes, tallies, lateVote>>

CommitVote(u, o) == /\ <<u, o>> \in checked
                   /\ open /\ o \in options
                   /\ \A previous \in AllOptions : <<u, previous>> \notin votes
                   /\ votes' = votes \cup {<<u, o>>}
                   /\ tallies' = [tallies EXCEPT ![o] = @ + 1]
                   /\ lateVote' = (lateVote \/ ~open)
                   /\ UNCHANGED <<open, options, checked>>

ReplaceOptions == /\ options = OriginalOptions
                  /\ votes = {}
                  /\ options' = ReplacementOptions
                  /\ UNCHANGED <<open, checked, votes, tallies, lateVote>>

CloseOrExpire == /\ open /\ open' = FALSE
                 /\ UNCHANGED <<options, checked, votes, tallies, lateVote>>

Next == \/ ReplaceOptions \/ CloseOrExpire
        \/ \E u \in Users, o \in AllOptions : Precheck(u, o) \/ CommitVote(u, o)

OneVotePerUser == \A u \in Users : Cardinality({o \in AllOptions : <<u, o>> \in votes}) <= 1
VotesReferenceCurrentOptions == \A vote \in votes : vote[2] \in options
TalliesMatchVotes == \A o \in AllOptions : tallies[o] = Cardinality({u \in Users : <<u, o>> \in votes})
NoVotesAfterClose == ~lateVote
====
