# GCP: barreras de costo (Terraform)

Gestiona lo que evita sorpresas en la factura de `crystaltides-prod` / cuenta `CrystalTidesSMP`.
Los servicios de Cloud Run **no** están aquí: los despliega `.github/workflows/deploy.yml`.

| Archivo | Qué hace |
| --- | --- |
| `apis.tf` | APIs que el proyecto usa de verdad. |
| `artifact_registry.tf` | Repo Docker con limpieza automática: conserva las 5 versiones más recientes por paquete y todo lo que tenga tag `prod-serving` o `latest`. |
| `billing.tf` | Presupuesto de alertas en **CLP** (la moneda de la cuenta) y dataset `billing_export` en BigQuery. |
| `disable-unused-apis.sh` | Apaga Maps y otras APIs que nadie usa (reversible). |

Fuera de Terraform (no hay soporte en el provider ni en la API):

- **Límite de inversión "Límite Vertex AI CLP 10.000"**: pausa Vertex AI (incluye Antigravity) al llegar a CLP 10.000 de costo bruto, antes de créditos. Se edita en Facturación → Presupuestos y límites.
- **Export de facturación a BigQuery**: se activa en Facturación → Exportación de la facturación apuntando al dataset `billing_export`.

## Uso

```powershell
cd infra/gcp
terraform init
terraform plan
terraform apply
```

El estado vive en `gs://crystaltides-prod-tfstate` (us-central1, versionado, dentro del free tier).
Credenciales: `gcloud auth application-default login`.

## Cuando cambie la imagen que sirve tráfico

Si un deploy deja en producción una revisión distinta, mueve el tag para que la limpieza no la borre:

```powershell
gcloud artifacts docker tags add us-central1-docker.pkg.dev/crystaltides-prod/crystaltides-repo/backend@sha256:<digest> us-central1-docker.pkg.dev/crystaltides-prod/crystaltides-repo/backend:prod-serving
```
