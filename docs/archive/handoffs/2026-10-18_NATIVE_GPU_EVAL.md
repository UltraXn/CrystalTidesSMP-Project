# 🚀 Handoff Técnico: CrystalTides Native Agent & GPU/FPS Evaluation

**Fecha:** 2026-10-18
**Rama de trabajo en submódulos:** `feat/native-agent-gpu-eval`
_(IMPORTANTE: NO tocar la rama del monorepo raíz, dejarla en `develop`)._

---

## 🎯 Objetivo General

Evaluar e implementar optimizaciones de ultra-baja latencia y estabilidad de frametime (1% / 0.1% Lows) mediante el **Agente Nativo JVMTI (`ct-agent.dll`)**, ajustes en el **Launcher (`launcher-lite`)**, el mod **`crystaltides-boost`** y un puente experimental **DX12 Swapchain (`native-core`)**, controlados por **flags y configuración oculta** para pruebas A/B sin alterar la UI del Launcher por ahora.

---

## 💻 Entorno del Sistema del Usuario

- **Sistema Operativo:** Windows 11 x64.
- **CPU:** 48 hilos lógicos / 24 núcleos físicos divididos en 2 dominios de caché L3 (`llc=0..24`, 12 núcleos por socket/CCD).
- **GPU:** NVIDIA GeForce RTX 3080 Ti (Driver 560+ / `32.0.16.1714`).
- **Instancia de Prueba:** `c:\Users\nacho\AppData\Roaming\.minecraft` (Minecraft `26.2` sobre Quilt/Fabric con Java 25).

---

## 📌 Estado Actual de la Implementación

### 1. `apps/launcher-lite` (✅ 100% IMPLEMENTADO, COMPILADO Y TESTEADO)

- **Rama:** `feat/native-agent-gpu-eval`
- **Archivos modificados:**
  - `native/ct-agent/ct_agent.c`
  - `src-tauri/src/agent.rs`
  - `src-tauri/src/process_manager.rs`
  - `src-tauri/assets/ct-agent.dll` (y copiado a `.minecraft/natives/ct-agent.dll`)
  - `src-tauri/assets/MANIFEST.md`
- **Características agregadas en `ct_agent.c`**:
  - `timer=05ms|off` (`NtSetTimerResolution(5000, TRUE, ...)` en `ntdll.dll`): fija resolución a 0.5 ms dentro del proceso de `javaw.exe` (superando la limitación de Windows 11 22H2+ por proceso).
  - `cpusets=on|off` (`GetSystemCpuSetInformation` + `SetThreadSelectedCpuSets`): clasifica CPU Sets. En esta CPU fijó 12 núcleos físicos del CCD0 (`p_sets=12`) para el `Render thread` y `Server thread`, y 24 hilos del segundo CCD (`e_sets=24`) para los workers.
  - `gpu=realtime|high|off`: solicita prioridad WDDM `REALTIME (5)` con fallback automático a `HIGH (4)` en caso de permisos restringidos.
  - Soporte de variables de entorno: `CT_AGENT_THREADS`, `CT_AGENT_GPU`, `CT_AGENT_TIMER`, `CT_AGENT_CPUSETS`.
- **Características agregadas en `agent.rs` y `process_manager.rs`**:
  - Lectura de `<game_dir>/config/crystaltides-experimental.json` y variables `CT_EXP_*`.
  - Inyección de `-agentpath:<path>/ct-agent.dll=threads=on,gpu=realtime,timer=05ms,cpusets=on`.
  - Inyección de `GpuPreference=2;SwapEffectUpgradeEnable=1;` en el registro de Windows (`HKCU\Software\Microsoft\DirectX\UserGpuPreferences`) para activar Flip Model / MPO nativo de Windows 11.
  - Omisión del `SetProcessAffinityMask` rígido cuando `cpu_sets` está activo para evitar encerrar los 45 workers junto al hilo de render.
- **Verificación de Tests:**
  - `cargo test --lib agent` (21 passed)
  - `cargo test --lib hardware` (13 passed)
  - `cargo test --lib process_manager` (10 passed)
  - Smoke test real verificado en `ct-agent.log`.

---

### 2. `apps/game-bridge` (⚠️ EN PROCESO)

- **Rama:** `feat/native-agent-gpu-eval`
- **Archivos modificados:**
  - `native-core/Cargo.toml`
  - `native-core/src/lib.rs`
  - `native-core/src/interop.rs` (Creado: stub seguro para `WGL_NV_DX_interop2` + DXGI Flip Discard Swapchain, condicionado por `CT_EXP_DX12_INTEROP=1`).

---

### 3. `mods/crystaltides-boost` (🔴 PENDIENTE PARA MAÑANA)

- **Rama:** `feat/native-agent-gpu-eval`
- **Problema a resolver detectado en `latest.log`:**
  - `ModernFix` inyecta `System.setProperty("max.bg.threads", "45")` en su plugin Mixin.
  - `BackgroundWorkers.java` ve esa propiedad y aborta su límite automático, creando 45 hilos `Worker-Main` que compiten con el Render Thread.
- **Tareas para Claude:**
  1. En `mods/crystaltides-boost/src/main/java/com/crystaltides/boost/client/BackgroundWorkers.java`:
     - Distinguir entre un `-Dmax.bg.threads` real pasado por CLI (vía `ManagementFactory.getRuntimeMXBean().getInputArguments()`) y propiedades seteadas en runtime por ModernFix. Si `-Dcrystaltides.boost.physicalCores` está presente o `overrideModernFixWorkers` está activo, forzar el límite calculado por Boost.
  2. En `mods/crystaltides-boost/src/main/java/com/crystaltides/boost/config/BoostConfig.java` y `compat/MixinSelection.java`:
     - Agregar `mousePollingFix` (default `true`) para ratones de 1000Hz–8000Hz.
     - Crear `MouseDeltaCoalescer.java` (acumulación zero-alloc de deltas `dx, dy` por frame) e inyectar el mixin correspondiente en `MouseHandler` con `require = 0`.
  3. Ejecutar `./gradlew.bat test` en `mods/crystaltides-boost` y asegurar que todos los tests pasen.
  4. Compilar el jar para `26.2-fabric` y copiarlo a `c:\Users\nacho\AppData\Roaming\.minecraft\mods\crystaltides-boost.jar` para realizar el benchmark in-game con `FrameStats`.

---

## 🛠️ Comandos de Referencia Rápida

- **Compilar `ct-agent.dll`:** `powershell -ExecutionPolicy Bypass -File apps/launcher-lite/native/ct-agent/build.ps1`
- **Correr tests de Rust en Launcher:** `cargo test --manifest-path apps/launcher-lite/src-tauri/Cargo.toml`
- **Correr tests de Boost:** `cmd /c "cd mods\crystaltides-boost && gradlew.bat test"`
- **Ver logs del agente in-game:** `Get-Content c:\Users\nacho\AppData\Roaming\.minecraft\natives\ct-agent.log -Tail 30`
