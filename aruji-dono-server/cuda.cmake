# Load nvcuda.dll only when first used, so PCs without NVIDIA can start
string(APPEND CMAKE_SHARED_LINKER_FLAGS_INIT " /DELAYLOAD:nvcuda.dll /DELAYLOAD:cublas64_12.dll delayimp.lib")