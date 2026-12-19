# =========================================================================
# 🏗️ Terraform Google Cloud Platform (GCP) Specification for CrystalTides
# Cloud Run & Artifact Registry Disaster Recovery & Automation
# =========================================================================

terraform {
  required_version = ">= 1.9"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = ">= 6.0"
    }
  }

  # Estado remoto: bucket regional en us-central1, versionado, dentro del free tier de Cloud Storage.
  backend "gcs" {
    bucket = "crystaltides-prod-tfstate"
    prefix = "gcp"
  }
}

provider "google" {
  project = var.project_id
  region  = var.region

  # Las APIs de facturación exigen proyecto de cuota con credenciales de usuario (ADC).
  user_project_override = true
  billing_project       = var.project_id
}

# ── 1. Habilitación de APIs de Google Cloud ──
# Habilitar una API no cuesta; lo que cobra es el uso. Las que nadie usa se apagan con
# disable-unused-apis.sh (Terraform solo habilita, no deshabilita lo que no gestiona).
resource "google_project_service" "enabled_apis" {
  for_each = toset([
    "run.googleapis.com",
    "artifactregistry.googleapis.com",
    "iam.googleapis.com",
    "aiplatform.googleapis.com", # Vertex AI (Antigravity / Gemini)
    "cloudbilling.googleapis.com",
    "billingbudgets.googleapis.com",
    "bigquery.googleapis.com",   # dataset del export de facturación
    "monitoring.googleapis.com", # métricas de uso por API
    "cloudresourcemanager.googleapis.com",
    "serviceusage.googleapis.com",
  ])

  service            = each.key
  disable_on_destroy = false
}

# ── 2. Repositorio Docker en Artifact Registry ──
resource "google_artifact_registry_repository" "crystaltides_repo" {
  depends_on    = [google_project_service.enabled_apis]
  location      = var.region
  repository_id = var.artifact_repo_name
  description   = "Repositorio Docker para CrystalTides"
  format        = "DOCKER"

  # Limpieza automática: sin esto el repo llegó a ~50 GB de imágenes viejas.
  # deploy.yml marca la imagen en producción con `prod-serving`, que nunca se borra.
  cleanup_policy_dry_run = false

  cleanup_policies {
    id     = "delete-old-versions"
    action = "DELETE"
    condition {
      tag_state = "ANY"
    }
  }

  cleanup_policies {
    id     = "keep-5-most-recent"
    action = "KEEP"
    most_recent_versions {
      keep_count = var.artifact_keep_count
    }
  }

  cleanup_policies {
    id     = "keep-serving-and-latest"
    action = "KEEP"
    condition {
      tag_state    = "TAGGED"
      tag_prefixes = ["prod-serving", "latest"]
    }
  }
}

# ── 3. Servicio Cloud Run: Backend (API / Web Server) ──
resource "google_cloud_run_v2_service" "backend" {
  depends_on = [google_project_service.enabled_apis, google_artifact_registry_repository.crystaltides_repo]
  name       = var.backend_service_name
  location   = var.region
  ingress    = "INGRESS_TRAFFIC_ALL"

  template {
    scaling {
      min_instance_count = 0
      max_instance_count = var.max_instances
    }

    containers {
      image = "${var.region}-docker.pkg.dev/${var.project_id}/${var.artifact_repo_name}/backend:${var.backend_image_tag}"

      ports {
        container_port = var.backend_port
      }

      resources {
        limits = {
          cpu    = var.backend_cpu
          memory = var.backend_memory
        }
      }

      env {
        name  = "NODE_ENV"
        value = "production"
      }
      env {
        name  = "PORT"
        value = tostring(var.backend_port)
      }
      env {
        name  = "VAULT_ADDR"
        value = var.vault_addr
      }
      env {
        name = "VAULT_TOKEN"
        value_source {
          secret_key_ref {
            secret  = var.vault_token_secret_name
            version = "latest"
          }
        }
      }
    }
  }

  lifecycle {
    # Terraform crea el servicio (recuperación ante desastres); cada revisión la configura
    # deploy.yml (imagen, env vars, secretos de Vault, recursos). Ignorar todo `template`
    # evita que un apply borre las env vars y el secreto que puso el deploy.
    ignore_changes = [
      template,
      client,
      client_version
    ]
  }
}

# ── 4. Servicio Cloud Run: Frontend (Web Client) ──
resource "google_cloud_run_v2_service" "frontend" {
  depends_on = [google_project_service.enabled_apis, google_artifact_registry_repository.crystaltides_repo]
  name       = var.frontend_service_name
  location   = var.region
  ingress    = "INGRESS_TRAFFIC_ALL"

  template {
    scaling {
      min_instance_count = 0
      max_instance_count = var.max_instances
    }

    containers {
      image = "${var.region}-docker.pkg.dev/${var.project_id}/${var.artifact_repo_name}/frontend:${var.frontend_image_tag}"

      ports {
        container_port = var.frontend_port
      }

      resources {
        limits = {
          cpu    = var.frontend_cpu
          memory = var.frontend_memory
        }
      }

      env {
        name  = "PORT"
        value = tostring(var.frontend_port)
      }
    }
  }

  lifecycle {
    # Terraform crea el servicio (recuperación ante desastres); cada revisión la configura
    # deploy.yml (imagen, env vars, secretos de Vault, recursos). Ignorar todo `template`
    # evita que un apply borre las env vars y el secreto que puso el deploy.
    ignore_changes = [
      template,
      client,
      client_version
    ]
  }
}

# ── 5. Permisos de Invocación Pública (allUsers) ──
resource "google_cloud_run_v2_service_iam_member" "backend_public" {
  count    = var.enable_public_access ? 1 : 0
  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.backend.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

resource "google_cloud_run_v2_service_iam_member" "frontend_public" {
  count    = var.enable_public_access ? 1 : 0
  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.frontend.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# ── 6. Service Account para CI/CD de GitHub Actions ──
resource "google_service_account" "github_deployer" {
  count        = var.create_github_deployer_sa ? 1 : 0
  account_id   = var.github_deployer_sa_name
  display_name = "GitHub Actions CI/CD Deployer"
  description  = "Service account used by GitHub Actions deploy.yml to push images and update Cloud Run"
}

# Roles asignados al deployer
resource "google_project_iam_member" "deployer_run_admin" {
  count   = var.create_github_deployer_sa ? 1 : 0
  project = var.project_id
  role    = "roles/run.admin"
  member  = "serviceAccount:${google_service_account.github_deployer[0].email}"
}

resource "google_project_iam_member" "deployer_artifact_writer" {
  count   = var.create_github_deployer_sa ? 1 : 0
  project = var.project_id
  role    = "roles/artifactregistry.writer"
  member  = "serviceAccount:${google_service_account.github_deployer[0].email}"
}

resource "google_project_iam_member" "deployer_sa_user" {
  count   = var.create_github_deployer_sa ? 1 : 0
  project = var.project_id
  role    = "roles/iam.serviceAccountUser"
  member  = "serviceAccount:${google_service_account.github_deployer[0].email}"
}
