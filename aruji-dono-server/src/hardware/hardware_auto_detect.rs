use ash::{vk, Entry};

#[derive(Debug, Clone, PartialEq)]
pub enum Backend {
    Cuda,
    Vulkan,
    Cpu,
}

fn is_cuda_available() -> bool {
    unsafe {
        let lib = match libloading::Library::new("nvcuda") {
            Ok(l) => l,
            Err(_) => return false,
        };

        let cu_init: libloading::Symbol<unsafe extern "C" fn(u32) -> i32> = match lib.get(b"cuInit")
        {
            Ok(f) => f,
            Err(_) => return false,
        };

        let cu_device_get_count: libloading::Symbol<unsafe extern "C" fn(*mut i32) -> i32> =
            match lib.get(b"cuDeviceGetCount") {
                Ok(f) => f,
                Err(_) => return false,
            };

        if cu_init(0) != 0 {
            return false;
        }

        let mut count = 0;
        if cu_device_get_count(&mut count) != 0 {
            return false;
        }

        count > 0
    }
}

fn is_vulkan_available() -> bool {
    let entry = match unsafe { Entry::load() } {
        Ok(e) => e,
        Err(_) => return false,
    };

    let app_info = vk::ApplicationInfo::builder()
        .application_name(std::ffi::CStr::from_bytes_with_nul(b"app\0").unwrap())
        .application_version(0)
        .engine_name(std::ffi::CStr::from_bytes_with_nul(b"engine\0").unwrap())
        .engine_version(0)
        .api_version(vk::API_VERSION_1_0);

    let create_info = vk::InstanceCreateInfo::builder().application_info(&app_info);

    let instance = match unsafe { entry.create_instance(&create_info, None) } {
        Ok(i) => i,
        Err(_) => return false,
    };

    let devices = match unsafe { instance.enumerate_physical_devices() } {
        Ok(d) => d,
        Err(_) => {
            unsafe { instance.destroy_instance(None) };
            return false;
        }
    };

    let mut has_discrete_gpu = false;

    for device in devices {
        let properties = unsafe { instance.get_physical_device_properties(device) };

        if properties.device_type == vk::PhysicalDeviceType::DISCRETE_GPU {
            has_discrete_gpu = true;
            break;
        }
    }

    unsafe { instance.destroy_instance(None) };

    has_discrete_gpu
}

pub fn detect_backend() -> Backend {
    if is_cuda_available() {
        println!("CUDA detected");
        return Backend::Cuda;
    }

    if is_vulkan_available() {
        println!("Vulkan detected");
        return Backend::Vulkan;
    }

    println!("No GPU runtime found — CPU fallback");
    Backend::Cpu
}

pub fn recommended_threads() -> i32 {
    let total = std::thread::available_parallelism()
        .map(|n| n.get() as u32)
        .unwrap_or(4);
    total.saturating_sub(2).clamp(1, 24) as i32
}
