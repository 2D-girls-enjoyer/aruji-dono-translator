use windows::core::Interface;
use windows::Win32::Graphics::Dxgi::{
    CreateDXGIFactory1, IDXGIAdapter3, IDXGIFactory1, DXGI_ADAPTER_FLAG_SOFTWARE,
    DXGI_MEMORY_SEGMENT_GROUP_LOCAL, DXGI_QUERY_VIDEO_MEMORY_INFO,
};

pub fn query_dxgi() -> Option<u64> {
    unsafe { query_inner() }
}

unsafe fn query_inner() -> Option<u64> {
    let factory: IDXGIFactory1 = CreateDXGIFactory1().ok()?;

    let mut best_available: u64 = 0;
    let mut index: u32 = 0;

    loop {
        let adapter = match factory.EnumAdapters1(index) {
            Ok(a) => a,
            Err(_) => break,
        };
        index += 1;

        let desc = match adapter.GetDesc1() {
            Ok(d) => d,
            Err(_) => continue,
        };

        // Skip the Microsoft Basic Render Driver (software rasterizer).
        if desc.Flags & DXGI_ADAPTER_FLAG_SOFTWARE.0 as u32 != 0 {
            continue;
        }

        // Skip integrated GPUs — no dedicated VRAM to offload to.
        let dedicated_ceiling = desc.DedicatedVideoMemory as u64;
        if dedicated_ceiling == 0 {
            continue;
        }

        let adapter3: IDXGIAdapter3 = match adapter.cast::<IDXGIAdapter3>() {
            Ok(a) => a,
            Err(_) => continue,
        };

        let mut info = DXGI_QUERY_VIDEO_MEMORY_INFO::default();

        if adapter3
            .QueryVideoMemoryInfo(0, DXGI_MEMORY_SEGMENT_GROUP_LOCAL, &mut info)
            .is_ok()
        {
            let available = info.Budget.saturating_sub(info.CurrentUsage);
            // Clamp to dedicated ceiling — guards against hybrid/APU setups
            // where the LOCAL segment may bleed into system RAM.
            let safe = available.min(dedicated_ceiling);
            if safe > best_available {
                best_available = safe;
            }
        }
    }

    if best_available > 0 {
        Some(best_available)
    } else {
        None
    }
}
