use crate::hardware::hardware_auto_detect::Backend;
use crate::helpers::os::windows_vram::query_dxgi;
use std::os::windows::process::CommandExt;

pub struct VramReading {
    pub available_bytes: u64,
    pub is_estimate: bool,
}

pub fn available_vram(backend: Backend) -> VramReading {
    if backend == Backend::Cpu {
        return VramReading {
            available_bytes: 0,
            is_estimate: false,
        };
    }

    // DXGI covers all vendors (NVIDIA, AMD, Intel) with a direct OS API call.
    if let Some(bytes) = query_dxgi() {
        println!(" vram ---- {}", bytes);
        return VramReading {
            available_bytes: bytes,
            is_estimate: false,
        };
    }

    // DXGI failed — nvidia-smi as last resort on CUDA systems.
    if backend == Backend::Cuda {
        if let Some(r) = nvidia_smi() {
            return r;
        }
    }

    VramReading {
        available_bytes: 0,
        is_estimate: false,
    }
}

// ── nvidia-smi fallback ───────────────────────────────────────────────────────

fn nvidia_smi() -> Option<VramReading> {
    let out = std::process::Command::new("nvidia-smi")
        .args(["--query-gpu=memory.free", "--format=csv,noheader,nounits"])
        .creation_flags(0x08000000) // CREATE_NO_WINDOW — no console flash
        .output()
        .ok()?;

    if !out.status.success() {
        return None;
    }

    let total_free_mib: u64 = out
        .stdout
        .split(|&b| b == b'\n')
        .filter_map(|line| parse_ascii_u64(line.strip_suffix(b"\r").unwrap_or(line)))
        .sum();

    if total_free_mib == 0 {
        return None;
    }

    Some(VramReading {
        available_bytes: total_free_mib * 1024 * 1024,
        is_estimate: false,
    })
}

// ── Helpers ───────────────────────────────────────────────────────────────────

fn parse_ascii_u64(bytes: &[u8]) -> Option<u64> {
    let trimmed = trim_ascii(bytes);
    if trimmed.is_empty() {
        return None;
    }
    let mut n: u64 = 0;
    for &b in trimmed {
        if b < b'0' || b > b'9' {
            return None;
        }
        n = n.checked_mul(10)?.checked_add((b - b'0') as u64)?;
    }
    Some(n)
}

fn trim_ascii(bytes: &[u8]) -> &[u8] {
    let start = bytes
        .iter()
        .position(|b| !b.is_ascii_whitespace())
        .unwrap_or(bytes.len());
    let end = bytes
        .iter()
        .rposition(|b| !b.is_ascii_whitespace())
        .map(|i| i + 1)
        .unwrap_or(0);
    if start >= end {
        &[]
    } else {
        &bytes[start..end]
    }
}
