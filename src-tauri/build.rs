fn main() {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        println!("cargo:rerun-if-changed=src/explorer.cpp");
        cc::Build::new().cpp(true).file("src/explorer.cpp")
            .define("UNICODE", None).define("_UNICODE", None)
            .flag_if_supported("/std:c++17").flag_if_supported("/EHsc")
            .compile("zipforge_explorer");
        for lib in ["ole32", "oleaut32", "shell32", "user32", "uuid"] {
            println!("cargo:rustc-link-lib={lib}");
        }
    }
    tauri_build::build()
}
