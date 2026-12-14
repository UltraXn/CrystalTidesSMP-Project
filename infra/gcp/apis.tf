# APIs que el proyecto necesita de verdad. Habilitar una API no cuesta; lo que cobra es el uso.
# disable_on_destroy = false para que un `terraform destroy` no tumbe producción.
locals {
  required_apis = [
    "run.googleapis.com",              # Cloud Run (backend, web, vault)
    "artifactregistry.googleapis.com", # imágenes Docker del deploy
    "aiplatform.googleapis.com",       # Vertex AI (Antigravity / Gemini)
    "cloudbilling.googleapis.com",
    "billingbudgets.googleapis.com", # presupuestos gestionados aquí
    "bigquery.googleapis.com",       # dataset del export de facturación
    "monitoring.googleapis.com",     # métricas de uso por API (gratis para métricas de GCP)
    "cloudresourcemanager.googleapis.com",
    "serviceusage.googleapis.com",
  ]
}

resource "google_project_service" "required" {
  for_each = toset(local.required_apis)

  service            = each.value
  disable_on_destroy = false
}
