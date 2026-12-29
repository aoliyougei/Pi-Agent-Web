# RPC P2 JA preflight 01, 2026-12-28 UTC — not scored

Old p2-ja-old-pre 56d394b3e81d24925c8e72646fad627f614177c43becbd3ff67ae8937a5bde30 (b3bdcd6c3127…), R1 p2-ja-r1-pre 621d48151fe10312c198fa93b5e80c1f5f8c2f354a24fa60aa5c5d22103524fd (90a0782452b1…). No network, 2 CPU / 6 GiB each. Old `/tmp/base3.jsonl` SHA256 c59c78ea0c1b6a435b96612ad44b62a52e911ced7b1caec870faf361ad82851a, `node p2-preflight.mjs 0.5.0` exit 0. `/tmp/base1.*` and `/tmp/base2.*` failed mtime checks: active open appended thinking_level_change off, even with initial off. Preserve first-s and second-s. Separate cold detail and hot stats mtime checks passed; active open +132 B per scale. No cold OS cache claim. CPU is cgroup not server only. rchar is not a file-specific counter.

|Scale|bytes|cold median / nearest rank p95 ms|hot median / p95 ms|process peak MiB cold / hot|
|---|---:|---:|---:|---:|
|S|266075|27.60/31.23|5.34/7.64|152.57/159.96|
|M|2658665|115.37/185.77|5.43/7.54|160.48/168.42|
|L|26584605|802.26/864.72|15.21/18.04|236.45/302.23|
|H|102658665|449.42/471.42|8.50/12.77|264.15/379.11|
|X|522658665|2251.78/2284.77|8.46/11.03|725.30/1332.45|

Cold 5 processes (X 2, use max), hot 2 warmups then 20 samples. S/M/L 1k/10k/100k usage; H/X 10k padded notes. R1 only fixture sanity: /tmp/mixed1.log, /tmp/timing1; scripts /app/mixed.mjs and timing.mjs. Mixed tail=1 280 tokens / USD 0.875 / known 5 missing 2; abort/expire/overlap and three parallel dialogs OK. No R1 performance scoring. Await Web budget, relay readiness, paired identities and file-specific measurement agreement.