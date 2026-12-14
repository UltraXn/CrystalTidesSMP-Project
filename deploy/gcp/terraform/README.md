# ☁️ Aprovisionamiento Automatizado de Google Cloud con Terraform

Este módulo de Terraform define y provisiona toda la infraestructura en **Google Cloud Platform (GCP)** que necesita el pipeline de CI/CD de [`.github/workflows/deploy.yml`](file:///c:/Users/nacho/Desktop/Portafolio/crystaltides/.github/workflows/deploy.yml).

---

## 🏗️ Recursos Gestionados en GCP

1. **APIs Habilitadas**: Cloud Run, Artifact Registry, IAM, Vertex AI, facturación/presupuestos, BigQuery, Monitoring.
   Las que nadie usa (Maps y otras) se apagan con `disable-unused-apis.sh`.
2. **Artifact Registry**:
   - Repositorio Docker: `us-central1-docker.pkg.dev/crystaltides-prod/crystaltides-repo`
   - Limpieza automática: conserva las 5 versiones más recientes por paquete y todo lo que tenga tag `prod-serving` (lo pone `deploy.yml` tras cada deploy) o `latest`.
3. **Servicios Cloud Run** (máx. 3 instancias cada uno, escalan a 0):
   - **`crystaltides-backend`**: 1 CPU, 512 MiB, puerto 3001, invocación pública (`allUsers`).
   - **`crystaltides-web`**: 1 CPU, 128 MiB, puerto 8080, invocación pública (`allUsers`).
   - `ignore_changes` sobre todo `template`: Terraform crea el servicio y `deploy.yml` configura cada revisión (imagen, env vars, secreto de Vault, recursos).
4. **Service Account para GitHub Actions**:
   - Cuenta `github-deployer` con roles:
     - `roles/run.admin` (para actualizar Cloud Run).
     - `roles/artifactregistry.writer` (para pushear imágenes Docker).
     - `roles/iam.serviceAccountUser` (para ejecutar como la cuenta del servicio).

---

## 🛠️ Guía Rápida de Despliegue / Disaster Recovery

### 1. Autenticarse en GCP

```bash
gcloud auth application-default login
gcloud config set project crystaltides-prod
```

### 2. Configurar Variables

```bash
cd deploy/gcp/terraform
cp terraform.tfvars.example terraform.tfvars
```

### 3. Aplicar Terraform

```bash
terraform init
terraform plan
terraform apply
```

Al terminar, la infraestructura estará 100% levantada y lista para recibir los despliegues de GitHub Actions.

El estado vive en `gs://crystaltides-prod-tfstate` (prefijo `gcp`, versionado). Los recursos que ya existían se adoptan con los bloques `import`/`moved` de `imports.tf`.

---

## 💸 Barreras de costo

- **Presupuesto de alertas** (`billing.tf`): CLP 10.000/mes para toda la cuenta. La cuenta factura en **CLP**: un monto de `10` son 10 pesos, no 10 dólares.
- **Dataset `billing_export`** en BigQuery para consultar costos con SQL. El export se activa a mano en Facturación → Exportación de la facturación (no hay API).
- **Límite de inversión de Vertex AI** (pausa Vertex y Antigravity al llegar a CLP 10.000 de costo bruto): se creó en la consola; el provider no soporta límites de inversión.
