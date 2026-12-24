Pocket Lab Design v0.3 beta
1. Open Android project and Run. Default uses automatic GPU; menu offers local/online WebGL2. Online stays in WebView.
2. Bundled WASM is still original 0.21.0. If error 8192/4096 persists, rebuild patched Rust engine.
3. Extract original figcraft-0.21.0.zip. In Windows terminal: python engine-fix/apply_and_copy.py patch PATH_TO_SOURCE (or py).
4. In Linux/WSL with Rust, Python, Trunk and wasm32-unknown-unknown installed, run from source root: bash packaging/web/package.sh
5. Install generated web zip: python engine-fix/apply_and_copy.py install PATH_TO_NEW_WEB_ZIP. Then rebuild APK.
Source patch uses upstream desktop compatibility pattern. Not compiled or tested. Online version uses upstream engine and cannot receive local Rust fix. Local export bridge remains limited to 32 MB; online export not implemented.
