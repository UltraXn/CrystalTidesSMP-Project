terraform {
  required_version = ">= 1.9"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = ">= 6.0"
    }
  }

  # Bucket regional en us-central1: entra en el free tier de Cloud Storage (5 GB).
  backend "gcs" {
    bucket = "crystaltides-prod-tfstate"
    prefix = "gcp"
  }
}

provider "google" {
  project = var.project_id
  region  = var.region

  # Las APIs de facturación exigen un proyecto de cuota cuando se usan credenciales de usuario (ADC).
  user_project_override = true
  billing_project       = var.project_id
}
