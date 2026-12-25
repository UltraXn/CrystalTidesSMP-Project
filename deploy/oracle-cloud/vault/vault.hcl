# Vault de producción en la VM de OCI (servicio `vault` de ../compose.yml).
# Diseño, exposición y runbook: docs/operations/vault-oci.md
#
# - Almacenamiento raft integrado en el volumen `vault-raft` (persiste reinicios y
#   permite `vault operator raft snapshot save` para backups).
# - Arranca sellado: hay que hacer unseal con 2 de las 3 claves tras cada reinicio.
# - Sin TLS propio: solo escucha en la red Docker `pelican-network` (no publica
#   puertos). El TLS externo lo pone Caddy.

ui            = false
# Recomendado por HashiCorp con raft. Sin mlock, la memoria de Vault puede ir a swap:
# la VM no debería tener swap (comprobar con `swapon --show`).
disable_mlock = true

storage "raft" {
  path    = "/vault/file"
  node_id = "crystaltides-vault-1"
}

listener "tcp" {
  address     = "0.0.0.0:8200"
  tls_disable = true
}

api_addr     = "http://crystaltides-vault:8200"
cluster_addr = "http://crystaltides-vault:8201"
