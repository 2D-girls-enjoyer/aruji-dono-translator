use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::PathBuf;

fn read_u32(file: &mut File) -> anyhow::Result<u32> {
    let mut buf = [0u8; 4];
    file.read_exact(&mut buf)?;
    Ok(u32::from_le_bytes(buf))
}

fn read_u64(file: &mut File) -> anyhow::Result<u64> {
    let mut buf = [0u8; 8];
    file.read_exact(&mut buf)?;
    Ok(u64::from_le_bytes(buf))
}

fn read_gguf_string(file: &mut File, version: u32) -> anyhow::Result<String> {
    let len = if version == 1 {
        read_u32(file)? as usize
    } else {
        read_u64(file)? as usize
    };
    let mut bytes = vec![0u8; len];
    file.read_exact(&mut bytes)?;
    Ok(String::from_utf8(bytes)?)
}

fn skip_gguf_value(file: &mut File, value_type: u32, version: u32) -> anyhow::Result<()> {
    match value_type {
        0 => {
            file.seek(SeekFrom::Current(1))?;
        } // uint8
        1 => {
            file.seek(SeekFrom::Current(1))?;
        } // int8
        2 => {
            file.seek(SeekFrom::Current(2))?;
        } // uint16
        3 => {
            file.seek(SeekFrom::Current(2))?;
        } // int16
        4 => {
            file.seek(SeekFrom::Current(4))?;
        } // uint32
        5 => {
            file.seek(SeekFrom::Current(4))?;
        } // int32
        6 => {
            file.seek(SeekFrom::Current(4))?;
        } // float32
        7 => {
            file.seek(SeekFrom::Current(1))?;
        } // bool
        8 => {
            read_gguf_string(file, version)?;
        } // string (read and discard)
        9 => {
            // array
            let elem_type = read_u32(file)?;
            let count = if version == 1 {
                read_u32(file)? as u64
            } else {
                read_u64(file)?
            };
            for _ in 0..count {
                skip_gguf_value(file, elem_type, version)?;
            }
        }
        10 => {
            file.seek(SeekFrom::Current(8))?;
        } // uint64
        11 => {
            file.seek(SeekFrom::Current(8))?;
        } // int64
        12 => {
            file.seek(SeekFrom::Current(8))?;
        } // float64
        _ => anyhow::bail!("Unknown GGUF value type: {}", value_type),
    }
    Ok(())
}

pub fn read_layer_count(model_path: &PathBuf) -> anyhow::Result<i32> {
    println!("Counting model layer amount");
    let mut file = File::open(model_path)?;

    // Check magic bytes
    let mut magic = [0u8; 4];
    file.read_exact(&mut magic)?;
    if &magic != b"GGUF" {
        anyhow::bail!("Not a GGUF file: {:?}", model_path);
    }

    // Read and validate version
    let version = read_u32(&mut file)?;
    match version {
        1 | 2 | 3 => {}
        v => {
            println!(
                "Warning: Unknown GGUF version {v}, attempting to parse anyway. \
                 Check for a newer version of this software if it fails."
            );
        }
    }

    // Read tensor count and kv count (u32 in V1, u64 in V2+)
    let _tensor_count: u64 = if version == 1 {
        read_u32(&mut file)? as u64
    } else {
        read_u64(&mut file)?
    };
    let kv_count: u64 = if version == 1 {
        read_u32(&mut file)? as u64
    } else {
        read_u64(&mut file)?
    };

    // Scan key-value pairs for block_count
    for _ in 0..kv_count {
        let key = read_gguf_string(&mut file, version)?;
        let value_type = read_u32(&mut file)?;

        if key.ends_with(".block_count") {
            if value_type == 4 {
                let count = read_u32(&mut file)?;
                println!("Counted {count} model layers from metadata");
                return Ok(count as i32);
            } else {
                anyhow::bail!("Unexpected type {value_type} for block_count key");
            }
        }

        skip_gguf_value(&mut file, value_type, version)?;
    }

    anyhow::bail!("block_count not found in GGUF metadata — unsupported model architecture?");
}
