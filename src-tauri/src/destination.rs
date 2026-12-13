use std::fs;
use std::io::{self, ErrorKind};
use std::path::{Path, PathBuf};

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
