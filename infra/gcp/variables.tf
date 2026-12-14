variable "project_id" {
  type    = string
  default = "crystaltides-prod"
}

variable "region" {
  type    = string
  default = "us-central1"
}

variable "billing_account" {
  type    = string
  default = "0190B6-A013F5-6BA9B5"
}

variable "monthly_budget_clp" {
  description = "Presupuesto mensual de la cuenta de facturación, en CLP (la moneda de la cuenta)."
  type        = number
  default     = 10000
}

variable "artifact_keep_count" {
  description = "Versiones más recientes que se conservan por paquete en Artifact Registry."
  type        = number
  default     = 5
}
