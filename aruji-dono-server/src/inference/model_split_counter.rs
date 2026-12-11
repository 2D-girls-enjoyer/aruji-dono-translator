use std::path::PathBuf;

use crate::{
    hardware::{hardware_auto_detect::Backend, vram_detect::available_vram},
    inference::gguf_metadata_reader::read_layer_count,
};

const VRAM_HEADROOM_NUM: u64 = 9; // 90%
const VRAM_HEADROOM_DEN: u64 = 10;

const VRAM_HEADROOM_EST_NUM: u64 = 13; // 65%
const VRAM_HEADROOM_EST_DEN: u64 = 20;

pub fn calculate_gpu_layer(backend: Backend, model_path: &PathBuf) -> u32 {
    let vram = available_vram(backend);

    let layer_count = match read_layer_count(model_path) {
        Ok(n) if n > 0 => n as u32,
        _ => return 0,
    };

    let total_size_bytes = match std::fs::metadata(model_path) {
        Ok(m) if m.len() > 0 => m.len(),
        _ => return 0,
    };

    let bytes_per_layer = total_size_bytes / layer_count as u64;
    if bytes_per_layer == 0 {
        return layer_count;
    }

    let (vram_num, vram_den) = if vram.is_estimate {
        (VRAM_HEADROOM_EST_NUM, VRAM_HEADROOM_EST_DEN)
    } else {
        (VRAM_HEADROOM_NUM, VRAM_HEADROOM_DEN)
    };

    let usable_vram = vram.available_bytes / vram_den * vram_num;

    ((usable_vram / bytes_per_layer) as u32).min(layer_count) + 1
}
