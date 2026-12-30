use crate::codec::SECTION_VOLUME;

#[derive(Debug, Clone, Default)]
pub struct SectionMeshData {
    pub positions: Vec<i16>,
    pub normals: Vec<i8>,
    pub colors: Vec<u8>,
    pub indices: Vec<u32>,
}

const fn idx_yzx(x: usize, y: usize, z: usize) -> usize {
    (y << 8) | (z << 4) | x
}

/// Deterministic color lookup for v1 Vanilla IDs + tinted fallback for modded blocks.
/// ID 0 = air (not rendered).
/// ID 1 = stone, 2 = deepslate, 3 = grass_block, 4 = dirt, 5 = cobblestone,
/// 6 = oak_planks, 7 = oak_log, 8 = oak_leaves, 9 = sand, 10 = water,
/// 11 = netherrack, 12 = lava, 13 = end_stone, 14 = bedrock,
/// 15 = masked_container (crystalmap:masked_container).
pub fn block_color(palette_id: u32) -> [u8; 3] {
    match palette_id {
        1 => [125, 125, 125],  // stone
        2 => [74, 74, 82],     // deepslate
        3 => [95, 159, 53],    // grass_block
        4 => [134, 96, 67],    // dirt
        5 => [110, 110, 110],  // cobblestone
        6 => [162, 130, 78],   // oak_planks
        7 => [102, 81, 50],    // oak_log
        8 => [60, 120, 40],    // oak_leaves
        9 => [219, 207, 163],  // sand
        10 => [52, 118, 214],  // water
        11 => [114, 50, 50],   // netherrack
        12 => [235, 110, 30],  // lava
        13 => [221, 223, 165], // end_stone
        14 => [42, 42, 42],    // bedrock
        15 => [168, 122, 68],  // crystalmap:masked_container
        id => {
            let h = id.wrapping_mul(2654435761);
            let r = 80 + ((h >> 16) & 0x7F) as u8;
            let g = 80 + ((h >> 8) & 0x7F) as u8;
            let b = 80 + (h & 0x7F) as u8;
            [r, g, b]
        }
    }
}

fn shade_color(rgb: [u8; 3], axis: usize, dir: i32) -> [u8; 3] {
    let factor: u16 = match (axis, dir) {
        (1, 1) => 256,  // +Y top
        (1, -1) => 140, // -Y bottom
        (0, _) => 205,  // +-X
        _ => 225,       // +-Z
    };
    [
        ((u16::from(rgb[0]) * factor) >> 8) as u8,
        ((u16::from(rgb[1]) * factor) >> 8) as u8,
        ((u16::from(rgb[2]) * factor) >> 8) as u8,
    ]
}

fn sample_voxel(voxels: &[u32], x: i32, y: i32, z: i32) -> u32 {
    if !(0..16).contains(&x) || !(0..16).contains(&y) || !(0..16).contains(&z) {
        return 0;
    }
    voxels[idx_yzx(x as usize, y as usize, z as usize)]
}

/// Single-LOD greedy mesher with face culling over a 16x16x16 YZX section.
pub fn greedy_mesh_section(voxels: &[u32]) -> SectionMeshData {
    let mut mesh = SectionMeshData::default();
    if voxels.len() < SECTION_VOLUME {
        return mesh;
    }

    let mut mask = [0u32; 256];

    for axis in 0..3usize {
        let u = (axis + 1) % 3;
        let v = (axis + 2) % 3;

        for &dir in &[1i32, -1i32] {
            let mut normal = [0i8; 3];
            normal[axis] = dir as i8;

            for slice in 0..16i32 {
                mask.fill(0);

                for j in 0..16usize {
                    for i in 0..16usize {
                        let mut pos = [0i32; 3];
                        pos[axis] = slice;
                        pos[u] = i as i32;
                        pos[v] = j as i32;

                        let block = sample_voxel(voxels, pos[0], pos[1], pos[2]);
                        if block == 0 {
                            continue;
                        }

                        let mut npos = pos;
                        npos[axis] += dir;
                        let neighbor = sample_voxel(voxels, npos[0], npos[1], npos[2]);
                        if neighbor == 0 {
                            mask[j * 16 + i] = block;
                        }
                    }
                }

                for j in 0..16usize {
                    let mut i = 0usize;
                    while i < 16 {
                        let block = mask[j * 16 + i];
                        if block == 0 {
                            i += 1;
                            continue;
                        }

                        let mut w = 1usize;
                        while i + w < 16 && mask[j * 16 + i + w] == block {
                            w += 1;
                        }

                        let mut h = 1usize;
                        'height: while j + h < 16 {
                            for k in 0..w {
                                if mask[(j + h) * 16 + i + k] != block {
                                    break 'height;
                                }
                            }
                            h += 1;
                        }

                        for dy in 0..h {
                            for dx in 0..w {
                                mask[(j + dy) * 16 + i + dx] = 0;
                            }
                        }

                        let plane = if dir > 0 { slice + 1 } else { slice };
                        let mut origin = [0i16; 3];
                        origin[axis] = plane as i16;
                        origin[u] = i as i16;
                        origin[v] = j as i16;

                        let mut du = [0i16; 3];
                        du[u] = w as i16;

                        let mut dv = [0i16; 3];
                        dv[v] = h as i16;

                        let base_vertex = (mesh.positions.len() / 3) as u32;
                        let v0 = origin;
                        let v1 = [origin[0] + du[0], origin[1] + du[1], origin[2] + du[2]];
                        let v2 = [
                            origin[0] + du[0] + dv[0],
                            origin[1] + du[1] + dv[1],
                            origin[2] + du[2] + dv[2],
                        ];
                        let v3 = [origin[0] + dv[0], origin[1] + dv[1], origin[2] + dv[2]];

                        let color = shade_color(block_color(block), axis, dir);
                        for vert in [v0, v1, v2, v3] {
                            mesh.positions.extend_from_slice(&vert);
                            mesh.normals.extend_from_slice(&normal);
                            mesh.colors.extend_from_slice(&color);
                        }

                        if dir > 0 {
                            mesh.indices.extend_from_slice(&[
                                base_vertex,
                                base_vertex + 1,
                                base_vertex + 2,
                                base_vertex,
                                base_vertex + 2,
                                base_vertex + 3,
                            ]);
                        } else {
                            mesh.indices.extend_from_slice(&[
                                base_vertex,
                                base_vertex + 2,
                                base_vertex + 1,
                                base_vertex,
                                base_vertex + 3,
                                base_vertex + 2,
                            ]);
                        }

                        i += w;
                    }
                }
            }
        }
    }

    mesh
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn empty_section_produces_no_geometry() {
        let voxels = vec![0u32; SECTION_VOLUME];
        let mesh = greedy_mesh_section(&voxels);
        assert!(mesh.positions.is_empty());
        assert!(mesh.indices.is_empty());
    }

    #[test]
    fn full_solid_section_greedily_merges_to_six_quads() {
        let voxels = vec![1u32; SECTION_VOLUME];
        let mesh = greedy_mesh_section(&voxels);
        // 6 faces * 1 merged quad per face * 4 vertices = 24 vertices (72 i16s), 36 indices
        assert_eq!(mesh.positions.len(), 24 * 3);
        assert_eq!(mesh.indices.len(), 36);
    }

    #[test]
    fn checkerboard_section_prevents_invalid_merging() {
        let mut voxels = vec![0u32; SECTION_VOLUME];
        for y in 0..16 {
            for z in 0..16 {
                for x in 0..16 {
                    if (x + y + z) % 2 == 0 {
                        voxels[idx_yzx(x, y, z)] = 1;
                    }
                }
            }
        }
        let mesh = greedy_mesh_section(&voxels);
        // 2048 occupied blocks, all 6 faces exposed on each -> 2048 * 6 = 12288 quads
        assert_eq!(mesh.indices.len(), 2048 * 6 * 6);
    }
}
