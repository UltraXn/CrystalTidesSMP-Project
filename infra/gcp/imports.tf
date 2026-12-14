# Recursos que ya existían antes de pasar a Terraform.
import {
  to = google_artifact_registry_repository.crystaltides
  id = "projects/${var.project_id}/locations/${var.region}/repositories/crystaltides-repo"
}

import {
  to = google_billing_budget.monthly_alert
  id = "billingAccounts/${var.billing_account}/budgets/ba099174-707b-4118-a2e8-c3e468fa6d07"
}
