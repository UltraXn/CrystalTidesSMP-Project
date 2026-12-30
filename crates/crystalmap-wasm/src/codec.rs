use lz4_flex::block::{compress, decompress};

pub const CM_MAGIC: [u8; 2] = *b"CM";
pub const CM_VERSION: u8 = 1;
pub const HEADER_SIZE: usize = 18;

pub const MSG_CHUNK_SECTION_SNAPSHOT: u8 = 0x01;
pub const MSG_BLOCK_DELTA_BATCH: u8 = 0x02;
pub const MSG_ENTITY_FRAME: u8 = 0x03;
pub const MSG_WORLD_ENV_SYNC: u8 = 0x04;
pub const MSG_AOI_SUBSCRIBE: u8 = 0x05;
pub const MSG_OVERLAY_EVENT: u8 = 0x06;

pub const FLAG_COMPRESSED_LZ4: u8 = 1 << 0;
pub const FLAG_STAFF_ONLY: u8 = 1 << 1;
pub const FLAG_SURFACE_MASKED: u8 = 1 << 2;

pub const SECTION_VOLUME: usize = 16 * 16 * 16;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FrameHeader {
    pub version: u8,
    pub msg_type: u8,
    pub flags: u8,
    pub dimension: u8,
    pub seq_or_tick: u32,
    pub payload_len: u32,
    pub uncompressed_len: u32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SectionSnapshot {
    pub header: FrameHeader,
    pub palette_epoch: u32,
    pub chunk_x: i32,
    pub section_y: i8,
    pub chunk_z: i32,
    pub bits_per_entry: u8,
    pub palette_ids: Vec<u32>,
    pub voxels: Vec<u32>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BlockDeltaEntry {
    pub packed_xyz: u16,
    pub global_palette_id: u32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BlockDeltaBatch {
    pub header: FrameHeader,
    pub palette_epoch: u32,
    pub chunk_x: i32,
    pub section_y: i8,
    pub chunk_z: i32,
    pub entries: Vec<BlockDeltaEntry>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PlayerEntityState {
    pub uuid_msb: u64,
    pub uuid_lsb: u64,
    pub x_q: i32,
    pub y_q: i32,
    pub z_q: i32,
    pub yaw_u8: u8,
    pub pitch_u8: u8,
    pub state_flags: u8,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EntityFrame {
    pub header: FrameHeader,
    pub server_ts_ms: u64,
    pub players: Vec<PlayerEntityState>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WorldEnvSync {
    pub header: FrameHeader,
    pub world_time: i64,
    pub rain_level: u8,
    pub thunder_level: u8,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CodecError {
    FrameTooShort,
    InvalidMagic,
    UnsupportedVersion(u8),
    UnknownMessageType(u8),
    PayloadLengthMismatch,
    UncompressedTooLarge { actual: u32, max: u32 },
    DecompressionFailed,
    UnexpectedEof,
    VarintOverflow,
    InvalidBitWidth(u8),
    EmptyPalette,
}

impl core::fmt::Display for CodecError {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        write!(f, "{self:?}")
    }
}

pub const fn max_uncompressed_for(msg_type: u8) -> Option<u32> {
    match msg_type {
        MSG_CHUNK_SECTION_SNAPSHOT => Some(65_536),
        MSG_BLOCK_DELTA_BATCH => Some(131_072),
        MSG_ENTITY_FRAME => Some(32_768),
        MSG_WORLD_ENV_SYNC => Some(128),
        MSG_AOI_SUBSCRIBE => Some(64),
        MSG_OVERLAY_EVENT => Some(4_096),
        _ => None,
    }
}

struct Cursor<'a> {
    data: &'a [u8],
    pos: usize,
}

impl<'a> Cursor<'a> {
    fn new(data: &'a [u8]) -> Self {
        Self { data, pos: 0 }
    }

    fn read_u8(&mut self) -> Result<u8, CodecError> {
        let b = *self.data.get(self.pos).ok_or(CodecError::UnexpectedEof)?;
        self.pos += 1;
        Ok(b)
    }

    fn read_i8(&mut self) -> Result<i8, CodecError> {
        Ok(self.read_u8()? as i8)
    }

    fn read_u16_le(&mut self) -> Result<u16, CodecError> {
        let slice = self
            .data
            .get(self.pos..self.pos + 2)
            .ok_or(CodecError::UnexpectedEof)?;
        self.pos += 2;
        Ok(u16::from_le_bytes([slice[0], slice[1]]))
    }

    fn read_u32_le(&mut self) -> Result<u32, CodecError> {
        let slice = self
            .data
            .get(self.pos..self.pos + 4)
            .ok_or(CodecError::UnexpectedEof)?;
        self.pos += 4;
        Ok(u32::from_le_bytes([slice[0], slice[1], slice[2], slice[3]]))
    }

    fn read_i32_le(&mut self) -> Result<i32, CodecError> {
        Ok(self.read_u32_le()? as i32)
    }

    fn read_u64_le(&mut self) -> Result<u64, CodecError> {
        let slice = self
            .data
            .get(self.pos..self.pos + 8)
            .ok_or(CodecError::UnexpectedEof)?;
        self.pos += 8;
        Ok(u64::from_le_bytes([
            slice[0], slice[1], slice[2], slice[3], slice[4], slice[5], slice[6], slice[7],
        ]))
    }

    fn read_i64_le(&mut self) -> Result<i64, CodecError> {
        Ok(self.read_u64_le()? as i64)
    }

    fn read_varint_u32(&mut self) -> Result<u32, CodecError> {
        let mut result: u32 = 0;
        for shift in (0..35).step_by(7) {
            let byte = self.read_u8()?;
            let low = u32::from(byte & 0x7F);
            if shift == 28 && (byte & 0xF0) != 0 {
                return Err(CodecError::VarintOverflow);
            }
            result |= low << shift;
            if (byte & 0x80) == 0 {
                return Ok(result);
            }
        }
        Err(CodecError::VarintOverflow)
    }

    fn remaining(&self) -> &'a [u8] {
        &self.data[self.pos..]
    }
}

pub fn parse_header_and_payload(input: &[u8]) -> Result<(FrameHeader, Vec<u8>), CodecError> {
    if input.len() < HEADER_SIZE {
        return Err(CodecError::FrameTooShort);
    }
    if input[0..2] != CM_MAGIC {
        return Err(CodecError::InvalidMagic);
    }
    let version = input[2];
    if version != CM_VERSION {
        return Err(CodecError::UnsupportedVersion(version));
    }
    let msg_type = input[3];
    let max_uncompressed =
        max_uncompressed_for(msg_type).ok_or(CodecError::UnknownMessageType(msg_type))?;

    let flags = input[4];
    let dimension = input[5];
    let seq_or_tick = u32::from_le_bytes([input[6], input[7], input[8], input[9]]);
    let payload_len = u32::from_le_bytes([input[10], input[11], input[12], input[13]]);
    let uncompressed_len = u32::from_le_bytes([input[14], input[15], input[16], input[17]]);

    if payload_len as usize != input.len() - HEADER_SIZE {
        return Err(CodecError::PayloadLengthMismatch);
    }
    if uncompressed_len > max_uncompressed {
        return Err(CodecError::UncompressedTooLarge {
            actual: uncompressed_len,
            max: max_uncompressed,
        });
    }

    let raw_payload = &input[HEADER_SIZE..];
    let payload = if (flags & FLAG_COMPRESSED_LZ4) != 0 {
        decompress(raw_payload, uncompressed_len as usize)
            .map_err(|_| CodecError::DecompressionFailed)?
    } else {
        if raw_payload.len() != uncompressed_len as usize {
            return Err(CodecError::PayloadLengthMismatch);
        }
        raw_payload.to_vec()
    };

    Ok((
        FrameHeader {
            version,
            msg_type,
            flags,
            dimension,
            seq_or_tick,
            payload_len,
            uncompressed_len,
        },
        payload,
    ))
}

pub fn decode_section_snapshot(input: &[u8]) -> Result<SectionSnapshot, CodecError> {
    let (header, payload) = parse_header_and_payload(input)?;
    if header.msg_type != MSG_CHUNK_SECTION_SNAPSHOT {
        return Err(CodecError::UnknownMessageType(header.msg_type));
    }
    let mut cur = Cursor::new(&payload);
    let palette_epoch = cur.read_u32_le()?;
    let chunk_x = cur.read_i32_le()?;
    let section_y = cur.read_i8()?;
    let chunk_z = cur.read_i32_le()?;
    let bits_per_entry = cur.read_u8()?;
    let palette_len = cur.read_u16_le()? as usize;
    if palette_len == 0 {
        return Err(CodecError::EmptyPalette);
    }
    let mut palette_ids = Vec::with_capacity(palette_len);
    for _ in 0..palette_len {
        palette_ids.push(cur.read_varint_u32()?);
    }

    let mut voxels = vec![0u32; SECTION_VOLUME];
    if bits_per_entry == 0 {
        voxels.fill(palette_ids[0]);
    } else {
        if bits_per_entry > 16 {
            return Err(CodecError::InvalidBitWidth(bits_per_entry));
        }
        let bit_bytes = cur.remaining();
        let total_bits = SECTION_VOLUME * usize::from(bits_per_entry);
        let required_bytes = total_bits.div_ceil(8);
        if bit_bytes.len() < required_bytes {
            return Err(CodecError::UnexpectedEof);
        }
        let mask = (1u32 << bits_per_entry) - 1;
        let bpe = usize::from(bits_per_entry);
        for (idx, voxel) in voxels.iter_mut().enumerate() {
            let bit_offset = idx * bpe;
            let byte_idx = bit_offset / 8;
            let bit_in_byte = bit_offset % 8;
            let mut raw: u32 = u32::from(bit_bytes[byte_idx]);
            if let Some(&b1) = bit_bytes.get(byte_idx + 1) {
                raw |= u32::from(b1) << 8;
            }
            if let Some(&b2) = bit_bytes.get(byte_idx + 2) {
                raw |= u32::from(b2) << 16;
            }
            let local_id = ((raw >> bit_in_byte) & mask) as usize;
            *voxel = *palette_ids.get(local_id).unwrap_or(&0);
        }
    }

    Ok(SectionSnapshot {
        header,
        palette_epoch,
        chunk_x,
        section_y,
        chunk_z,
        bits_per_entry,
        palette_ids,
        voxels,
    })
}

pub fn decode_block_deltas(input: &[u8]) -> Result<BlockDeltaBatch, CodecError> {
    let (header, payload) = parse_header_and_payload(input)?;
    if header.msg_type != MSG_BLOCK_DELTA_BATCH {
        return Err(CodecError::UnknownMessageType(header.msg_type));
    }
    let mut cur = Cursor::new(&payload);
    let palette_epoch = cur.read_u32_le()?;
    let chunk_x = cur.read_i32_le()?;
    let section_y = cur.read_i8()?;
    let chunk_z = cur.read_i32_le()?;
    let count = cur.read_u16_le()? as usize;
    let mut entries = Vec::with_capacity(count.min(SECTION_VOLUME));
    for _ in 0..count {
        let packed_xyz = cur.read_u16_le()?;
        let global_palette_id = cur.read_varint_u32()?;
        entries.push(BlockDeltaEntry {
            packed_xyz,
            global_palette_id,
        });
    }
    Ok(BlockDeltaBatch {
        header,
        palette_epoch,
        chunk_x,
        section_y,
        chunk_z,
        entries,
    })
}

pub fn decode_entity_frame(input: &[u8]) -> Result<EntityFrame, CodecError> {
    let (header, payload) = parse_header_and_payload(input)?;
    if header.msg_type != MSG_ENTITY_FRAME {
        return Err(CodecError::UnknownMessageType(header.msg_type));
    }
    let mut cur = Cursor::new(&payload);
    let server_ts_ms = cur.read_u64_le()?;
    let player_count = cur.read_u16_le()? as usize;
    let mut players = Vec::with_capacity(player_count.min(512));
    for _ in 0..player_count {
        players.push(PlayerEntityState {
            uuid_msb: cur.read_u64_le()?,
            uuid_lsb: cur.read_u64_le()?,
            x_q: cur.read_i32_le()?,
            y_q: cur.read_i32_le()?,
            z_q: cur.read_i32_le()?,
            yaw_u8: cur.read_u8()?,
            pitch_u8: cur.read_u8()?,
            state_flags: cur.read_u8()?,
        });
    }
    Ok(EntityFrame {
        header,
        server_ts_ms,
        players,
    })
}

pub fn decode_world_env(input: &[u8]) -> Result<WorldEnvSync, CodecError> {
    let (header, payload) = parse_header_and_payload(input)?;
    if header.msg_type != MSG_WORLD_ENV_SYNC {
        return Err(CodecError::UnknownMessageType(header.msg_type));
    }
    let mut cur = Cursor::new(&payload);
    let world_time = cur.read_i64_le()?;
    let rain_level = cur.read_u8()?;
    let thunder_level = cur.read_u8()?;
    Ok(WorldEnvSync {
        header,
        world_time,
        rain_level,
        thunder_level,
    })
}

pub fn write_varint_u32(out: &mut Vec<u8>, mut value: u32) {
    loop {
        let mut byte = (value & 0x7F) as u8;
        value >>= 7;
        if value != 0 {
            byte |= 0x80;
        }
        out.push(byte);
        if value == 0 {
            break;
        }
    }
}

pub fn encode_frame(
    msg_type: u8,
    flags: u8,
    dimension: u8,
    seq_or_tick: u32,
    raw_payload: &[u8],
) -> Vec<u8> {
    let compressed = if (flags & FLAG_COMPRESSED_LZ4) != 0 {
        compress(raw_payload)
    } else {
        raw_payload.to_vec()
    };
    let mut out = Vec::with_capacity(HEADER_SIZE + compressed.len());
    out.extend_from_slice(&CM_MAGIC);
    out.push(CM_VERSION);
    out.push(msg_type);
    out.push(flags);
    out.push(dimension);
    out.extend_from_slice(&seq_or_tick.to_le_bytes());
    out.extend_from_slice(&(compressed.len() as u32).to_le_bytes());
    out.extend_from_slice(&(raw_payload.len() as u32).to_le_bytes());
    out.extend_from_slice(&compressed);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_lz4_bomb_before_allocating() {
        let mut frame = Vec::from([
            b'C', b'M', CM_VERSION, MSG_WORLD_ENV_SYNC, FLAG_COMPRESSED_LZ4, 0,
        ]);
        frame.extend_from_slice(&1u32.to_le_bytes());
        frame.extend_from_slice(&4u32.to_le_bytes());
        frame.extend_from_slice(&999_999u32.to_le_bytes());
        frame.extend_from_slice(&[0u8; 4]);

        let err = parse_header_and_payload(&frame).unwrap_err();
        assert_eq!(
            err,
            CodecError::UncompressedTooLarge {
                actual: 999_999,
                max: 128
            }
        );
    }

    #[test]
    fn roundtrip_uniform_section_snapshot() {
        let mut payload = Vec::new();
        payload.extend_from_slice(&42u32.to_le_bytes()); // palette_epoch
        payload.extend_from_slice(&(-3i32).to_le_bytes()); // chunk_x
        payload.push(4i8 as u8); // section_y
        payload.extend_from_slice(&7i32.to_le_bytes()); // chunk_z
        payload.push(0); // bits_per_entry = 0 (uniform)
        payload.extend_from_slice(&1u16.to_le_bytes()); // palette_len
        write_varint_u32(&mut payload, 300);

        let frame = encode_frame(
            MSG_CHUNK_SECTION_SNAPSHOT,
            FLAG_COMPRESSED_LZ4 | FLAG_SURFACE_MASKED,
            0,
            100,
            &payload,
        );
        let decoded = decode_section_snapshot(&frame).unwrap();
        assert_eq!(decoded.palette_epoch, 42);
        assert_eq!(decoded.chunk_x, -3);
        assert_eq!(decoded.section_y, 4);
        assert_eq!(decoded.chunk_z, 7);
        assert_eq!(decoded.voxels.len(), SECTION_VOLUME);
        assert!(decoded.voxels.iter().all(|&v| v == 300));
    }

    #[test]
    fn roundtrip_bitpacked_section_snapshot() {
        let mut payload = Vec::new();
        payload.extend_from_slice(&7u32.to_le_bytes());
        payload.extend_from_slice(&1i32.to_le_bytes());
        payload.push(0);
        payload.extend_from_slice(&2i32.to_le_bytes());
        payload.push(2); // 2 bits per entry
        payload.extend_from_slice(&3u16.to_le_bytes());
        write_varint_u32(&mut payload, 0);
        write_varint_u32(&mut payload, 1);
        write_varint_u32(&mut payload, 2);

        let mut packed = vec![0u8; (SECTION_VOLUME * 2).div_ceil(8)];
        // Index 0 -> palette[1] (1), Index 1 -> palette[2] (2)
        packed[0] = 0b00_00_10_01;
        payload.extend_from_slice(&packed);

        let frame = encode_frame(
            MSG_CHUNK_SECTION_SNAPSHOT,
            FLAG_COMPRESSED_LZ4 | FLAG_SURFACE_MASKED,
            0,
            12,
            &payload,
        );
        let decoded = decode_section_snapshot(&frame).unwrap();
        assert_eq!(decoded.voxels[0], 1);
        assert_eq!(decoded.voxels[1], 2);
        assert_eq!(decoded.voxels[2], 0);
    }

    #[test]
    fn roundtrip_entity_and_delta_frames() {
        let mut delta_payload = Vec::new();
        delta_payload.extend_from_slice(&1u32.to_le_bytes());
        delta_payload.extend_from_slice(&0i32.to_le_bytes());
        delta_payload.push(4);
        delta_payload.extend_from_slice(&0i32.to_le_bytes());
        delta_payload.extend_from_slice(&1u16.to_le_bytes());
        delta_payload.extend_from_slice(&0x0123u16.to_le_bytes());
        write_varint_u32(&mut delta_payload, 999);

        let delta_frame = encode_frame(MSG_BLOCK_DELTA_BATCH, FLAG_COMPRESSED_LZ4, 0, 5, &delta_payload);
        let batch = decode_block_deltas(&delta_frame).unwrap();
        assert_eq!(batch.entries.len(), 1);
        assert_eq!(batch.entries[0].packed_xyz, 0x0123);
        assert_eq!(batch.entries[0].global_palette_id, 999);

        let mut ent_payload = Vec::new();
        ent_payload.extend_from_slice(&1_700_000_000_000u64.to_le_bytes());
        ent_payload.extend_from_slice(&1u16.to_le_bytes());
        ent_payload.extend_from_slice(&11u64.to_le_bytes());
        ent_payload.extend_from_slice(&22u64.to_le_bytes());
        ent_payload.extend_from_slice(&320i32.to_le_bytes());
        ent_payload.extend_from_slice(&2048i32.to_le_bytes());
        ent_payload.extend_from_slice(&(-640i32).to_le_bytes());
        ent_payload.push(128);
        ent_payload.push(64);
        ent_payload.push(0b0101);

        let ent_frame = encode_frame(MSG_ENTITY_FRAME, 0, 0, 9, &ent_payload);
        let decoded_ent = decode_entity_frame(&ent_frame).unwrap();
        assert_eq!(decoded_ent.players.len(), 1);
        assert_eq!(decoded_ent.players[0].x_q, 320);
        assert_eq!(decoded_ent.players[0].state_flags, 0b0101);
    }
}
