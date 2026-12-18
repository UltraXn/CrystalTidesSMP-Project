#!/usr/bin/env bash
# =========================================================================
# Despliegue del web (API + SPA) en la VM de OCI. Único punto de entrada de CI.
#
# GitHub Actions entra por SSH con una clave atada a este script (forced command),
# así que esa clave no abre shell ni túneles aunque se filtre:
#
#   # ~deploy/.ssh/authorized_keys
#   command="/opt/crystaltides/web/deploy.sh",restrict ssh-ed25519 AAAA... gha-deploy-oci
#
# Órdenes (en SSH_ORIGINAL_COMMAND, o como argumentos si se corre a mano en la VM):
#   deploy <api|web> <sha de 40 hex>   stdin: usuario y token de GHCR, una línea cada uno
#   rollback <api|web>                 vuelve a la versión anterior (imagen ya local);
#                                      repetirlo no deshace nada (idempotente)
#   status
#
# El token de GHCR (GITHUB_TOKEN del job) solo existe en un DOCKER_CONFIG temporal
# durante el pull y caduca al terminar el job. La versión candidata solo se escribe
# en .env cuando el contenedor queda healthy; si no, se vuelve sola a la anterior.
# Un lock serializa deploy y rollback.
# =========================================================================
set -euo pipefail
umask 077

cd "$(dirname "$(readlink -f "$0")")"

readonly TAG_FILE=.env
readonly IMAGE_PREFIX=ghcr.io/ultraxn/crystaltides
readonly WAIT_TIMEOUT=180
readonly LOCK_FILE=.deploy.lock

die() {
  echo "deploy.sh: $*" >&2
  exit 1
}

read -r -a ARGS <<<"${SSH_ORIGINAL_COMMAND:-$*}"
ACTION=${ARGS[0]:-}
SERVICE=${ARGS[1]:-}
NEW_TAG=${ARGS[2]:-}

tag_var() {
  case "$1" in
    api) echo API_TAG ;;
    web) echo WEB_TAG ;;
    *) die "unknown service '$1' (api|web)" ;;
  esac
}

get_tag() {
  [[ -f $TAG_FILE ]] || return 0
  sed -n "s/^$1=//p" "$TAG_FILE" | tail -n 1
}

set_tag() {
  local key=$1 value=$2 tmp
  tmp=$(mktemp "$TAG_FILE.XXXXXX")
  if [[ -f $TAG_FILE ]]; then
    grep -v "^$key=" "$TAG_FILE" >"$tmp" || true
  fi
  echo "$key=$value" >>"$tmp"
  mv "$tmp" "$TAG_FILE"
}

# Compose exige las dos etiquetas para leer el archivo, aunque se actúe sobre un solo
# servicio (--no-deps). Una variable exportada (la candidata) manda sobre .env; si una
# etiqueta todavía no existe (primer despliegue), se rellena para que Compose parsee.
compose() {
  local var
  for var in API_TAG WEB_TAG; do
    if [[ -z ${!var:-} && -z $(get_tag "$var") ]]; then
      export "$var=not-deployed-yet"
    fi
  done
  docker compose "$@"
}

up() {
  compose up -d --no-deps --wait --wait-timeout "$WAIT_TIMEOUT" "$1"
}

# Conserva solo la versión actual y la anterior de cada imagen.
prune_images() {
  local service=$1 keep_current=$2 keep_previous=$3 tag
  while read -r tag; do
    [[ -z $tag || $tag == "$keep_current" || $tag == "$keep_previous" ]] && continue
    docker image rm "$IMAGE_PREFIX-$service:$tag" >/dev/null 2>&1 || true
  done < <(docker images "$IMAGE_PREFIX-$service" --format '{{.Tag}}')
}

lock() {
  exec 9>"$LOCK_FILE"
  flock -w 600 9 || die "another deploy or rollback is still running"
}

deploy() {
  local var previous user token
  var=$(tag_var "$SERVICE")
  [[ $NEW_TAG =~ ^[0-9a-f]{40}$ ]] || die "tag must be a full commit SHA"
  previous=$(get_tag "$var")

  read -r user || true
  read -r token || true
  [[ -n ${user:-} && -n ${token:-} ]] || die "expected GHCR user and token on stdin"

  DOCKER_CONFIG=$(mktemp -d)
  export DOCKER_CONFIG
  trap 'rm -rf "$DOCKER_CONFIG"' EXIT
  printf '%s' "$token" | docker login ghcr.io -u "$user" --password-stdin >/dev/null
  unset token

  # La candidata va solo en el entorno: .env no cambia hasta que esté healthy.
  export "$var=$NEW_TAG"
  compose pull "$SERVICE" || die "pull failed for $SERVICE:$NEW_TAG"
  docker logout ghcr.io >/dev/null 2>&1 || true

  if up "$SERVICE"; then
    set_tag "$var" "$NEW_TAG"
    if [[ -n $previous && $previous != "$NEW_TAG" ]]; then
      set_tag "${var}_PREVIOUS" "$previous"
    fi
    prune_images "$SERVICE" "$NEW_TAG" "$(get_tag "${var}_PREVIOUS")"
    echo "deployed $SERVICE $NEW_TAG"
    return 0
  fi

  echo "deploy.sh: $SERVICE:$NEW_TAG did not become healthy" >&2
  compose logs --no-color --tail 80 "$SERVICE" >&2 || true
  if [[ -z $previous ]]; then
    die "no previous version of $SERVICE to roll back to"
  fi
  export "$var=$previous"
  if up "$SERVICE"; then
    echo "deploy.sh: rolled back $SERVICE to $previous" >&2
  else
    echo "deploy.sh: ROLLBACK FAILED: $SERVICE:$previous is not healthy either" >&2
  fi
  exit 1
}

# Pasa a la versión anterior sin intercambiar el historial: repetirlo (p. ej. tras
# perder la respuesta SSH) no vuelve a la versión mala. Para avanzar, un deploy nuevo.
rollback() {
  local var current previous
  var=$(tag_var "$SERVICE")
  current=$(get_tag "$var")
  previous=$(get_tag "${var}_PREVIOUS")
  [[ -n $previous ]] || die "no previous version recorded for $SERVICE"
  if [[ $current == "$previous" ]]; then
    echo "$SERVICE already on $previous"
    return 0
  fi
  export "$var=$previous"
  up "$SERVICE" || die "ROLLBACK FAILED: $SERVICE:$previous is not healthy"
  set_tag "$var" "$previous"
  echo "rolled back $SERVICE to $previous"
}

case "$ACTION" in
  deploy)
    lock
    deploy
    ;;
  rollback)
    lock
    rollback
    ;;
  status)
    cat "$TAG_FILE" 2>/dev/null || true
    compose ps
    ;;
  *) die "usage: deploy <api|web> <sha> | rollback <api|web> | status" ;;
esac
