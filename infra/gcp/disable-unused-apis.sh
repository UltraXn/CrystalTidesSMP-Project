#!/usr/bin/env bash
# Deshabilita en crystaltides-prod las APIs que ningún código del repo usa.
# Una API habilitada no cobra por sí sola, pero una clave filtrada sí puede generar gasto (Maps es caro).
# Es reversible: `gcloud services enable <api>`.
set -euo pipefail

PROJECT="${PROJECT:-crystaltides-prod}"

UNUSED_APIS=(
  # Google Maps Platform
  addressvalidation.googleapis.com aerialview.googleapis.com airquality.googleapis.com
  areainsights.googleapis.com directions-backend.googleapis.com distance-matrix-backend.googleapis.com
  elevation-backend.googleapis.com geocoding-backend.googleapis.com geolocation.googleapis.com
  mapmanagement.googleapis.com maps-android-backend.googleapis.com maps-backend.googleapis.com
  maps-embed-backend.googleapis.com maps-ios-backend.googleapis.com mapsandroid.googleapis.com
  mapsios.googleapis.com mapsplatformdatasets.googleapis.com mapstools.googleapis.com
  places-backend.googleapis.com places.googleapis.com placewidgets.googleapis.com
  pollen.googleapis.com roads.googleapis.com routeoptimization.googleapis.com
  routes.googleapis.com solar.googleapis.com static-maps-backend.googleapis.com
  street-view-image-backend.googleapis.com streetviewpublish.googleapis.com tile.googleapis.com
  timezone-backend.googleapis.com weather.googleapis.com
  # Otras sin uso
  analyticsdata.googleapis.com indexing.googleapis.com searchconsole.googleapis.com
  containerregistry.googleapis.com
)

for api in "${UNUSED_APIS[@]}"; do
  if gcloud services list --enabled --project="$PROJECT" --filter="config.name=$api" --format="value(config.name)" | grep -q .; then
    echo "Deshabilitando $api"
    gcloud services disable "$api" --project="$PROJECT" --force --quiet
  fi
done
