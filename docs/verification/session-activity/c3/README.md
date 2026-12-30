# R1 C3 Web joint verification (functional only)

- Rebuilt Web `pi-agent-web:activity-r1-joint-c3-rebuilt` from `.pi/check-c2/context`, new local manifest `sha256:7dfbecab8c5c24677af805e3edc2c5955896e44615e010adc0a70bba16101db2`. Original Web unavailable, no inherited sign-off.
- RPC `pi-agent-rpc@sha256:a298b9539bde3c0afe1689c7093748542eda9967e3f963f9fcd127d5502331c0`. Both manifests inspected and used by digest. Disposable loopback Docker peers and local echo provider, no host mounts. Scripts `scripts/activity-c2-fixtures.mjs`, `scripts/activity-c3-browser.mjs`, `scripts/activity-c2-cancel.mjs`; C2 in echo text is a fixture literal. Containers stopped.
- Legacy `registry.aoliyougei.com/aoliyougei/pi-agent-rpc@sha256:c0f148d0c2aa952cc8e83c0601f5cc10350d744820efe30c7a4b7c61564c526b` initially unavailable due to missing registry credentials. After credential restoration, pulled by digest, verified Descriptor.digest and paired with the same rebuilt Web in isolated Docker Chromium. No product defects identified. Web and RPC jointly signed off F01–F12 for the fixed manifests above, including the real legacy pairing. R1, K3 and the tested Web implementation remain frozen. This is functional sign-off only.

RPC evidence below relative to `/app/Pi-Agent-RPC/.artifacts/c3/raw/installed/`, reused per handoff; not independently rerun.

| Item | Evidence and limits |
|---|---|
| F01 | `http.log`: authenticated direct and Web versions equal, protocol 1, Pi 1.11.0, server 0.6.0. Docker hash of Web context DTO `cf6226dc47184fda1e63616a4d6eedf644db9b18842d3de1d18de587cdffdfd6` matches RPC. |
| F02 | `browser.log`: real C3 visible. `f02.log`: real legacy 0.6.0 without analytics capability, no API interception. Overview visible and tabs absent initially and after reload, zero analytics requests, one prompt, one SSE request, echo restored, zero page errors. |
| F03 | `http.log`: direct 401; proxy 403 before cwd validation, 404 missing, 409 duplicate ID, 422 line limit. |
| F04 | `http.log`: six direct vs proxy comparisons except snapshotAt; fixture output markers excluded. `browser.log` totals, SSH labels; RPC `session-activity.test.mjs.tap` branches and compression. |
| F05 | `browser.log`: overview zero, shared tabs one, explicit refresh two, no polling/retry during 5s observation of success/error. |
| F06 | `cancel.log`: three browser aborts, 429 then 200. Backend change via cookie + focus between two profiles targeting C3. No independent injected late-success race; backend and signal guards reviewed in SessionActivity.tsx. |
| F07 | RPC `sharing.log`, `session-activity.test.mjs.tap`: shared reads, independent aborts and final cleanup. |
| F08 | `browser.log` partial, truncation, real 422; `cancel.log` real 429; `mapping.log` simulated browser errors then manual real success. RPC `c3-http.log` controlled 409/503, not live Web timeouts. |
| F09 | `http.log` six unchanged cold files; RPC `c3-http.log` permissions, access roots, no cold runtime. |
| F10 | `browser.log` overview metrics unchanged across tabs, one prompt, SSE request, echo, reload without resend; RPC `c3-runtime.log`, `display.test.mjs.tap` for cost and usage. |
| F11 | `browser.log` en dark, zh-CN light desktop, zh-TW light mobile. |
| F12 | RPC `c3-http.log`, `session-activity.test.mjs.tap` worker reuse, shutdown, error cleanup. |

No real SSH, positive pending, prolonged idle or performance retest. Formal P01 +5.406594% and P02 +6.870609% still fail the unchanged P95 increase limit of 5%. After joint functional sign-off, the user accepted these two concurrent Analytics risks for the frozen R1/K3 implementation and agreed to release preparation. This does not authorize publication or deployment.
