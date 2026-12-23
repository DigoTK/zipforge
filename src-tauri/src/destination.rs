use std::fs;
use std::io::{self, ErrorKind};
use std::path::{Path, PathBuf};

/// Use literal, case-sensitive matching for an individual file. Preserve paths
/// when extracting a folder, multiple entries, or the entire archive.
pub fn extraction_mode(single_file: bool, entries: &[String]) -> (&'static str, &'static [&'static str]) {
    if single_file && entries.len() == 1 {
        ("e", &["-spd", "-ssc"])
    } else {
        ("x", &[])
    }
}

/// Reserve the folder atomically. Never merge a shortcut extraction into an
/// existing directory, including one just created by a concurrent extraction.
pub fn create_new_folder(requested: &Path) -> io::Result<PathBuf> {
    let name = requested.file_name().and_then(|n| n.to_str())
        .ok_or_else(|| io::Error::from(ErrorKind::InvalidInput))?;
    if let Some(parent) = requested.parent() {
        fs::create_dir_all(parent)?;
    }
    let mut candidate = requested.to_owned();
    let mut number = 2;
    loop {
        match fs::create_dir(&candidate) {
            Ok(()) => return Ok(candidate),
            Err(e) if e.kind() == ErrorKind::AlreadyExists => {
                candidate = requested.with_file_name(format!("{name} ({number})"));
                number += 1;
            }
            Err(e) => return Err(e),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_single_file_uses_flat_extraction() {
        let paths = ["folder/file.txt".to_owned(), "other/file.txt".to_owned()];
        let (cmd, filters) = extraction_mode(true, &paths[..1]);
        assert_eq!(cmd, "e");
        assert_eq!(filters, &["-spd", "-ssc"]);
        assert_eq!(extraction_mode(false, &["folder".to_owned()]).0, "x");
        assert_eq!(extraction_mode(true, &paths).0, "x");
        assert_eq!(extraction_mode(true, &[]).0, "x");
    }

    #[test]
    fn creates_unique_directories_without_disturbing_files() {
        let root = std::env::temp_dir().join(format!("zf-quick-{}", std::process::id()));
        fs::create_dir(&root).unwrap();
        let target = root.join("Favorito").join("Férias 1.2");
        assert_eq!(create_new_folder(&target).unwrap(), target);
        fs::write(target.join("original.txt"), "original").unwrap();
        let second = target.with_file_name("Férias 1.2 (2)");
        assert_eq!(create_new_folder(&target).unwrap(), second);
        let occupied = target.with_file_name("Férias 1.2 (3)");
        fs::write(&occupied, "keep").unwrap();
        assert_eq!(create_new_folder(&target).unwrap(), target.with_file_name("Férias 1.2 (4)"));
        assert_eq!(fs::read_to_string(target.join("original.txt")).unwrap(), "original");
        assert_eq!(fs::read_to_string(&occupied).unwrap(), "keep");
        assert!(create_new_folder(&occupied.join("bad")).is_err());
        fs::remove_dir_all(root).unwrap();
    }
}
