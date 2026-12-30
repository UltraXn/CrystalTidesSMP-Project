pub mod codec;
pub mod mesher;

use js_sys::{Int16Array, Int8Array, Object, Reflect, Uint32Array, Uint8Array};
use wasm_bindgen::prelude::*;

use codec::{
    decode_block_deltas, decode_entity_frame, decode_section_snapshot, decode_world_env,
};
use mesher::{greedy_mesh_section, SectionMeshData};

fn mesh_to_js(mesh: &SectionMeshData) -> JsValue {
    let obj = Object::new();
    let positions = Int16Array::from(mesh.positions.as_slice());
    let normals = Int8Array::from(mesh.normals.as_slice());
    let colors = Uint8Array::from(mesh.colors.as_slice());
    let indices = Uint32Array::from(mesh.indices.as_slice());

    let _ = Reflect::set(&obj, &JsValue::from_str("positions"), &positions);
    let _ = Reflect::set(&obj, &JsValue::from_str("normals"), &normals);
    let _ = Reflect::set(&obj, &JsValue::from_str("colors"), &colors);
    let _ = Reflect::set(&obj, &JsValue::from_str("indices"), &indices);
    obj.into()
}

#[wasm_bindgen]
pub fn decode_and_mesh_section(frame: &[u8]) -> Result<JsValue, JsValue> {
    let snapshot =
        decode_section_snapshot(frame).map_err(|e| JsValue::from_str(&e.to_string()))?;
    let mesh = greedy_mesh_section(&snapshot.voxels);

    let obj = Object::new();
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("dimension"),
        &JsValue::from_f64(f64::from(snapshot.header.dimension)),
    );
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("chunkX"),
        &JsValue::from_f64(f64::from(snapshot.chunk_x)),
    );
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("sectionY"),
        &JsValue::from_f64(f64::from(snapshot.section_y)),
    );
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("chunkZ"),
        &JsValue::from_f64(f64::from(snapshot.chunk_z)),
    );
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("paletteEpoch"),
        &JsValue::from_f64(f64::from(snapshot.palette_epoch)),
    );
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("voxels"),
        &Uint32Array::from(snapshot.voxels.as_slice()),
    );
    let _ = Reflect::set(&obj, &JsValue::from_str("mesh"), &mesh_to_js(&mesh));
    Ok(obj.into())
}

#[wasm_bindgen]
pub fn mesh_section_voxels(voxels: &[u32]) -> JsValue {
    let mesh = greedy_mesh_section(voxels);
    mesh_to_js(&mesh)
}

#[wasm_bindgen]
pub fn decode_block_deltas_js(frame: &[u8]) -> Result<JsValue, JsValue> {
    let batch = decode_block_deltas(frame).map_err(|e| JsValue::from_str(&e.to_string()))?;
    let obj = Object::new();
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("dimension"),
        &JsValue::from_f64(f64::from(batch.header.dimension)),
    );
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("chunkX"),
        &JsValue::from_f64(f64::from(batch.chunk_x)),
    );
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("sectionY"),
        &JsValue::from_f64(f64::from(batch.section_y)),
    );
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("chunkZ"),
        &JsValue::from_f64(f64::from(batch.chunk_z)),
    );
    let packed: Vec<u32> = batch
        .entries
        .iter()
        .flat_map(|e| [u32::from(e.packed_xyz), e.global_palette_id])
        .collect();
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("entries"),
        &Uint32Array::from(packed.as_slice()),
    );
    Ok(obj.into())
}

#[wasm_bindgen]
pub fn decode_entity_frame_js(frame: &[u8]) -> Result<JsValue, JsValue> {
    let ef = decode_entity_frame(frame).map_err(|e| JsValue::from_str(&e.to_string()))?;
    let obj = Object::new();
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("dimension"),
        &JsValue::from_f64(f64::from(ef.header.dimension)),
    );
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("serverTsMs"),
        &JsValue::from_f64(ef.server_ts_ms as f64),
    );
    let players = js_sys::Array::new();
    for p in ef.players {
        let p_obj = Object::new();
        let uuid = format!("{:016x}{:016x}", p.uuid_msb, p.uuid_lsb);
        let _ = Reflect::set(&p_obj, &JsValue::from_str("uuid"), &JsValue::from_str(&uuid));
        let _ = Reflect::set(
            &p_obj,
            &JsValue::from_str("x"),
            &JsValue::from_f64(f64::from(p.x_q) / 32.0),
        );
        let _ = Reflect::set(
            &p_obj,
            &JsValue::from_str("y"),
            &JsValue::from_f64(f64::from(p.y_q) / 32.0),
        );
        let _ = Reflect::set(
            &p_obj,
            &JsValue::from_str("z"),
            &JsValue::from_f64(f64::from(p.z_q) / 32.0),
        );
        let _ = Reflect::set(
            &p_obj,
            &JsValue::from_str("yaw"),
            &JsValue::from_f64(f64::from(p.yaw_u8) * (360.0 / 256.0)),
        );
        let _ = Reflect::set(
            &p_obj,
            &JsValue::from_str("pitch"),
            &JsValue::from_f64((f64::from(p.pitch_u8) - 128.0) * (180.0 / 256.0)),
        );
        let _ = Reflect::set(
            &p_obj,
            &JsValue::from_str("stateFlags"),
            &JsValue::from_f64(f64::from(p.state_flags)),
        );
        players.push(&p_obj);
    }
    let _ = Reflect::set(&obj, &JsValue::from_str("players"), &players);
    Ok(obj.into())
}

#[wasm_bindgen]
pub fn decode_world_env_js(frame: &[u8]) -> Result<JsValue, JsValue> {
    let env = decode_world_env(frame).map_err(|e| JsValue::from_str(&e.to_string()))?;
    let obj = Object::new();
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("dimension"),
        &JsValue::from_f64(f64::from(env.header.dimension)),
    );
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("worldTime"),
        &JsValue::from_f64(env.world_time as f64),
    );
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("rainLevel"),
        &JsValue::from_f64(f64::from(env.rain_level)),
    );
    let _ = Reflect::set(
        &obj,
        &JsValue::from_str("thunderLevel"),
        &JsValue::from_f64(f64::from(env.thunder_level)),
    );
    Ok(obj.into())
}
