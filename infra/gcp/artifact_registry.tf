# Repositorio de imágenes del deploy (.github/workflows/deploy.yml).
# La limpieza automática evita que vuelva a crecer a ~50 GB.
# Las imágenes que sirven tráfico en Cloud Run llevan el tag `prod-serving` y nunca se borran.
resource "google_artifact_registry_repository" "crystaltides" {
  repository_id = "crystaltides-repo"
  location      = var.region
  format        = "DOCKER"
  description   = "Repositorio Docker para CrystalTides"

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

  depends_on = [google_project_service.required]
}
