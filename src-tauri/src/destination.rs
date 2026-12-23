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

/// Only selected files require a decision. Existing folders are merged.
pub fn existing_files(dest: &Path, names: Vec<String>, single_file: bool) -> io::Result<Vec<String>> {
    if !dest.is_dir() { return Ok(Vec::new()); }
    let mut matches = Vec::new();
    for name in names {
        let normalized = name.replace('\\', "/");
        let relative = Path::new(&normalized);
        if relative.components().any(|part| !matches!(part,
            std::path::Component::Normal(_) | std::path::Component::CurDir)) {
            return Err(ErrorKind::InvalidInput.into());
        }
        let file = if single_file {
            dest.join(relative.file_name().ok_or(ErrorKind::InvalidInput)?)
        } else {
            dest.join(relative)
        };
        match fs::symlink_metadata(file) {
            Ok(meta) if meta.is_file() => matches.push(name),
            Ok(_) => return Err(ErrorKind::AlreadyExists.into()),
            Err(e) if e.kind() == ErrorKind::NotFound => (),
            Err(e) => return Err(e),
        }
    }
    Ok(matches)
}

/// Only a file occupying a folder's name requires a numbered alternative.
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
                if candidate == requested && fs::symlink_metadata(&candidate)?.is_dir() {
                    return Ok(candidate);
                }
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
    fn merges_directories_and_reports_only_colliding_files() {
        let root = std::env::temp_dir().join(format!("zf-quick-{}", std::process::id()));
        fs::create_dir(&root).unwrap();
        let target = root.join("Favorito").join("Férias 1.2");
        assert_eq!(create_new_folder(&target).unwrap(), target);
        fs::write(target.join("original.txt"), "original").unwrap();
        assert_eq!(create_new_folder(&target).unwrap(), target);
        fs::create_dir(target.join("sub")).unwrap();
        fs::write(target.join("sub/nested.txt"), "nested").unwrap();
        assert_eq!(existing_files(&target, vec!["sub/nested.txt".into(), "sub/new.txt".into()], false).unwrap(), ["sub/nested.txt"]);
        assert_eq!(existing_files(&target, vec!["nested/original.txt".into()], true).unwrap(), ["nested/original.txt"]);
        assert!(existing_files(&target, vec!["../outside".into()], false).is_err());
        let occupied = target.with_file_name("arquivo");
        fs::write(&occupied, "keep").unwrap();
        assert_eq!(create_new_folder(&occupied).unwrap(), target.with_file_name("arquivo (2)"));
        assert_eq!(fs::read_to_string(target.join("original.txt")).unwrap(), "original");
        assert_eq!(fs::read_to_string(&occupied).unwrap(), "keep");
        assert!(create_new_folder(&occupied.join("bad")).is_err());
        fs::remove_dir_all(root).unwrap();
    }
}
