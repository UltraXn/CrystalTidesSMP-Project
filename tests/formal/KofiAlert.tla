---- MODULE KofiAlert ----
EXTENDS Integers

VARIABLES donations, alerts, pending, retried

\* One public donation and one retry with the same message_id. Only the
\* handler that inserts the row gets the chance to dispatch the alert.
Init == /\ donations = 0 /\ alerts = 0
        /\ pending = FALSE /\ retried = FALSE

InsertDonation == /\ donations = 0
                  /\ donations' = donations + 1
                  /\ pending' = TRUE
                  /\ UNCHANGED <<alerts, retried>>

SendAlert == /\ pending
             /\ alerts' = alerts + 1
             /\ pending' = FALSE
             /\ UNCHANGED <<donations, retried>>

LoseAlertAttempt == /\ pending
                    /\ pending' = FALSE
                    /\ UNCHANGED <<donations, alerts, retried>>

RetryWebhook == /\ donations = 1 /\ ~retried
                /\ retried' = TRUE
                /\ UNCHANGED <<donations, alerts, pending>>

Next == InsertDonation \/ SendAlert \/ LoseAlertAttempt \/ RetryWebhook
NoDuplicateDonationOrAlert == donations <= 1 /\ alerts <= 1
RetryDoesNotLeaveDonationWithoutAlert == ~retried \/ alerts = 1 \/ pending
====
