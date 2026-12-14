# Recursos que ya existían en GCP antes de gestionarlos con este módulo.
locals {
  run_service_prefix = "projects/${var.project_id}/locations/${var.region}/services"
  deployer_email     = "${var.github_deployer_sa_name}@${var.project_id}.iam.gserviceaccount.com"
}

import {
  to = google_artifact_registry_repository.crystaltides_repo
  id = "projects/${var.project_id}/locations/${var.region}/repositories/${var.artifact_repo_name}"
}

import {
  to = google_cloud_run_v2_service.backend
  id = "${local.run_service_prefix}/${var.backend_service_name}"
}

import {
  to = google_cloud_run_v2_service.frontend
  id = "${local.run_service_prefix}/${var.frontend_service_name}"
}

import {
  for_each = var.enable_public_access ? toset(["0"]) : toset([])
  to       = google_cloud_run_v2_service_iam_member.backend_public[0]
  id       = "${local.run_service_prefix}/${var.backend_service_name} roles/run.invoker allUsers"
}

import {
  for_each = var.enable_public_access ? toset(["0"]) : toset([])
  to       = google_cloud_run_v2_service_iam_member.frontend_public[0]
  id       = "${local.run_service_prefix}/${var.frontend_service_name} roles/run.invoker allUsers"
}

import {
  for_each = var.create_github_deployer_sa ? toset(["0"]) : toset([])
  to       = google_service_account.github_deployer[0]
  id       = "projects/${var.project_id}/serviceAccounts/${local.deployer_email}"
}

import {
  for_each = var.create_github_deployer_sa ? toset(["0"]) : toset([])
  to       = google_project_iam_member.deployer_run_admin[0]
  id       = "${var.project_id} roles/run.admin serviceAccount:${local.deployer_email}"
}

import {
  for_each = var.create_github_deployer_sa ? toset(["0"]) : toset([])
  to       = google_project_iam_member.deployer_artifact_writer[0]
  id       = "${var.project_id} roles/artifactregistry.writer serviceAccount:${local.deployer_email}"
}

import {
  for_each = var.create_github_deployer_sa ? toset(["0"]) : toset([])
  to       = google_project_iam_member.deployer_sa_user[0]
  id       = "${var.project_id} roles/iam.serviceAccountUser serviceAccount:${local.deployer_email}"
}

import {
  to = google_billing_budget.monthly_alert
  id = "billingAccounts/${var.billing_account}/budgets/ba099174-707b-4118-a2e8-c3e468fa6d07"
}

# El estado en gs://crystaltides-prod-tfstate/gcp lo creó el módulo infra/gcp (ya integrado aquí).
moved {
  from = google_artifact_registry_repository.crystaltides
  to   = google_artifact_registry_repository.crystaltides_repo
}

moved {
  from = google_project_service.required
  to   = google_project_service.enabled_apis
}
