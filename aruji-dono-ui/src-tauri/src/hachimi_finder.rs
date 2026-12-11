use std::{borrow::Cow, fs, path::Path};
use serde::{Deserialize, Serialize};
use windows_registry::CURRENT_USER;

const EXE: &str = "umamusume.exe";
const DMM_PRODUCT_ID: &str = "umamusume";
const STEAM_JP_APPIDS: &[&str] = &["3564400"];

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Install {
    pub presumed_path: String,
}

#[derive(Deserialize)]
struct DmmCfg<'a> {
    #[serde(borrow, default)]
    contents: Vec<DmmEntry<'a>>,
}

#[derive(Deserialize)]
struct DmmEntry<'a> {
    #[serde(borrow, rename = "productId", default)]
    product_id: Cow<'a, str>,
    #[serde(borrow, default)]
    detail: Option<DmmDetail<'a>>,
}

#[derive(Deserialize)]
struct DmmDetail<'a> {
    #[serde(default)]
    installed: bool,
    #[serde(borrow, default)]
    path: Cow<'a, str>,
}

#[tauri::command(async)]
pub fn find_uma_jp() -> Option<Install> {
    find_dmm().or_else(find_steam)
}

fn find_dmm() -> Option<Install> {
    let cnf = Path::new(&std::env::var_os("APPDATA")?).join(r"dmmgameplayer5\dmmgame.cnf");
    let bytes = fs::read(cnf).ok()?;
    let cfg: DmmCfg = serde_json::from_slice(&bytes).ok()?;

    let detail = cfg
        .contents
        .iter()
        .find(|e| e.product_id == DMM_PRODUCT_ID)?
        .detail
        .as_ref()?;

    if !detail.installed {
        return None;
    }

    valid(Path::new(&*detail.path), true)
}

fn find_steam() -> Option<Install> {
    let root = CURRENT_USER
        .open(r"Software\Valve\Steam")
        .ok()?
        .get_string("SteamPath")
        .ok()?;
    let vdf = fs::read_to_string(Path::new(&root).join(r"steamapps\libraryfolders.vdf")).ok()?;

    for lib in vdf.lines().filter_map(|l| vdf_value(l, "path")) {
        let apps = Path::new(&lib.replace(r"\\", r"\")).join("steamapps");
        for id in STEAM_JP_APPIDS {
            let Ok(acf) = fs::read_to_string(apps.join(format!("appmanifest_{id}.acf"))) else {
                continue;
            };
            let Some(dir) = acf.lines().find_map(|l| vdf_value(l, "installdir")) else {
                continue;
            };
        
            if let Some(found) = valid(&apps.join("common").join(dir), false) {
                return Some(found);
            }
        }
    }
    None
}

fn valid(dir: &Path, check_exe: bool) -> Option<Install> {
    (dir.is_dir() && (!check_exe || dir.join(EXE).is_file())).then(|| Install {
        presumed_path: dir.to_string_lossy().into_owned(),
    })
}

fn vdf_value<'a>(line: &'a str, key: &str) -> Option<&'a str> {
    let rest = line.trim_start().strip_prefix('"')?.strip_prefix(key)?.strip_prefix('"')?;
    let rest = rest.trim_start().strip_prefix('"')?;
    rest.split_once('"').map(|(v, _)| v)
}