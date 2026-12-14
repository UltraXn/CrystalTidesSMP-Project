# Presupuesto de alertas para toda la cuenta de facturación (5 proyectos).
# Ojo: la cuenta factura en CLP, así que el monto va en pesos, no en dólares.
resource "google_billing_budget" "monthly_alert" {
  billing_account = var.billing_account
  display_name    = "CLP 10.000 Alerta de presupuesto mensual"

  budget_filter {
    credit_types_treatment = "INCLUDE_ALL_CREDITS"
    calendar_period        = "MONTH"
  }

  amount {
    specified_amount {
      currency_code = "CLP"
      units         = tostring(var.monthly_budget_clp)
    }
  }

  threshold_rules {
    threshold_percent = 0.5
  }
  threshold_rules {
    threshold_percent = 0.9
  }
  threshold_rules {
    threshold_percent = 1.0
  }
  threshold_rules {
    threshold_percent = 1.5
  }

  depends_on = [google_project_service.enabled_apis]
}

# El límite de inversión que pausa Vertex AI ("Límite Vertex AI CLP 10.000") se creó en la consola:
# el provider de Terraform no expone la aplicación de límites de inversión, así que no se gestiona aquí.

# Dataset para el export de facturación a BigQuery: permite consultar costos por SKU/proyecto/día con SQL.
# El export en sí se activa a mano en la consola (Facturación → Exportación de la facturación);
# no hay API pública para encenderlo.
resource "google_bigquery_dataset" "billing_export" {
  dataset_id    = "billing_export"
  friendly_name = "Export de facturación"
  location      = "US"
  description   = "Export detallado de costos de la cuenta CrystalTidesSMP."

  depends_on = [google_project_service.enabled_apis]
}
