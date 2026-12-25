# Assets de diseño

Fuentes de diseño que antes estaban mezcladas con la documentación en `docs/`. Ningún build las
consume directamente: los modelos que usa la web están en `apps/web-client/public/models/`.

| Carpeta                | Contenido                                                           |
| :--------------------- | :------------------------------------------------------------------ |
| `arcade_furniture_v1/` | Modelos de bloque (JSON) y texturas animadas del mobiliario arcade  |
| `CoinMachines/`        | Modelo de Blockbench (`.bbmodel`) y glTF de las máquinas de monedas |
| `figma_components/`    | Exportaciones SVG del launcher y el diagrama HTML de CrystalBridge  |

`CoinMachines/` está en `.gitignore` para que los archivos nuevos no se suban; los que ya existían
siguen versionados.
