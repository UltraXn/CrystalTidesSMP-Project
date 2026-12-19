# =========================================================================
# ⚙️ Terraform Variables for CrystalTides Google Cloud Platform (GCP)
# Disaster Recovery & Automated Cloud Run / Artifact Registry Provisioning
# =========================================================================

variable "project_id" {
  description = "ID del proyecto en Google Cloud Platform"
  type        = string
  default     = "crystaltides-prod"
}

variable "region" {
  description = "Región principal de GCP (coincide con .github/workflows/deploy.yml)"
  type        = string
  default     = "us-central1"
}

variable "environment" {
  description = "Entorno (production / staging)"
  type        = string
  default     = "production"
}

# ── Artifact Registry ──

variable "artifact_repo_name" {
  description = "Nombre del repositorio Docker en Artifact Registry"
  type        = string
  default     = "crystaltides-repo"
}

# ── Cloud Run Services ──

variable "backend_service_name" {
  description = "Nombre del servicio Cloud Run para la API / Web Server"
  type        = string
  default     = "crystaltides-backend"
}

variable "backend_port" {
  description = "Puerto en el que escucha el backend en su contenedor"
  type        = number
  default     = 3001
}

variable "backend_cpu" {
  description = "Límite de CPU para el backend"
  type        = string
  default     = "1"
}

variable "backend_memory" {
  description = "Límite de RAM para el backend (~190 MiB en reposo; margen para subidas de admin de 50 MiB en memoria)"
  type        = string
  default     = "768Mi"
}

variable "frontend_service_name" {
  description = "Nombre del servicio Cloud Run para el Frontend Web Client"
  type        = string
  default     = "crystaltides-web"
}

variable "frontend_port" {
  description = "Puerto en el que escucha el frontend Nginx unprivileged"
  type        = number
  default     = 8080
}

variable "frontend_cpu" {
  description = "Límite de CPU para el frontend"
  type        = string
  default     = "1"
}

variable "frontend_memory" {
  description = "Límite de RAM para el frontend (nginx con estáticos: ~10 MiB)"
  type        = string
  default     = "128Mi"
}

variable "enable_public_access" {
  description = "Si es true, permite acceso público (allUsers) a Cloud Run"
  type        = bool
  default     = true
}

# ── GitHub Actions CI/CD Integration ──

variable "create_github_deployer_sa" {
  description = "Si es true, crea la Service Account con roles necesarios para GitHub Actions"
  type        = bool
  default     = true
}

variable "github_deployer_sa_name" {
  description = "Nombre de la Service Account para GitHub Actions"
  type        = string
  default     = "github-deployer"
}

# CPU, memoria y max_instances solo valen al crear el servicio: después Terraform ignora
# `template` y cada deploy de deploy.yml fija esos valores. Para cambiarlos, cambiar ambos.
variable "max_instances" {
  description = "Tope de instancias por servicio de Cloud Run (acota el gasto ante picos o abuso)"
  type        = number
  default     = 3
}

# ── Costos ──

variable "billing_account" {
  description = "Cuenta de facturación CrystalTidesSMP"
  type        = string
  default     = "0190B6-A013F5-6BA9B5"
}

variable "monthly_budget_clp" {
  description = "Presupuesto mensual de alertas, en CLP (la moneda de la cuenta)"
  type        = number
  default     = 10000
}

variable "artifact_keep_count" {
  description = "Versiones más recientes que se conservan por paquete en Artifact Registry"
  type        = number
  default     = 5
}

variable "backend_image_tag" {
  description = "Tag/SHA inmutable de la imagen inicial del backend (evita :latest)"
  type        = string
  default     = "initial"
}

variable "frontend_image_tag" {
  description = "Tag/SHA inmutable de la imagen inicial del frontend (evita :latest)"
  type        = string
  default     = "initial"
}

variable "vault_addr" {
  description = "Dirección HTTPS de HashiCorp Vault para el backend en Cloud Run"
  type        = string
  default     = "https://vault.crystaltidessmp.net"
}

variable "vault_token_secret_name" {
  description = "Nombre del secreto en GCP Secret Manager que contiene VAULT_TOKEN"
  type        = string
  default     = "vault-token"
}
