# Verification · 0.1.1

Checked on Windows on 2026-12-26 with Node 24.20.0, Playwright 1.62.1 and headless Edge 159.0.4402.55. The unpacked build from the distribution ZIP passed. Its 13 files were compared with the extension folder using SHA-256. The default target is the Portuguese DOU appointment flow in São Paulo. The interface is independent of the official website and is available in Portuguese, Chinese and English.

## Reproduce

Run from the project root. Node is needed for development tests only.

```sh
node --test tests/policy.test.cjs tests/delivery.test.cjs
npm install --no-save --package-lock=false playwright@1.62.1
node tests/browser.cjs
```

The browser test expects Edge on the development machine. It uses a fresh temporary profile, blocks external host resolution, intercepts HTTP(S) requests and supplies a synthetic calendar and synthetic responses at the matching origin. It exercises the actual extension worker, panel, content script, storage, browser messaging and DOM actions. It never enters a real account. To exercise the packaged version, set the EXT_PATH environment variable to its extracted directory. No screenshots or personal records are required.

Run `tools/package.ps1` in PowerShell 7 to create the extension ZIP and checksum. Assets are checked in. To regenerate them optionally install sharp 0.35.5 and qrcode-terminal 0.12.0 as development dependencies, then run `node tools/assets.cjs`.

## Results

All five Node policy tests passed, including year boundaries, impossible dates, weekday and time restrictions, branch and route matching and exclusion of URL query parameters.

Seven worker tests passed using an in-memory browser API harness. They cover failed phone and desktop notifications, successful-channel deduplication, late acknowledgements, uncertain submission locks, and preserving an existing alarm on worker startup.

Regression check: 0.1.0 passed its original fixture but stopped at a possible hold when the office name was moved from the map-marker caption onto the separate line used by the November frontend. That historical layout is now in the synthetic fixture. Version 0.1.1 reads that specific line and separately checks the office card before requesting a hold. A successful test records only the simulated website action.

| Edge simulation | Observed outcome |
| --- | --- |
| Challenge, different service, HTTP 403 | Start unavailable in each case |
| Manual interaction between checks | No further calendar click |
| Alerts only | No date, hold or submit clicks |
| Assisted rescheduling | One time selection, zero submissions and manual review |
| Auto rescheduling at DELEMIG | One time selection and one confirmation click |
| Auto new booking at PAESTP | One time selection and one confirmation click |
| Single preselected PAESTP office, no dropdown | One time selection and one confirmation click |
| Conflicting rescheduling button, wrong office card or hidden checked radio | Paused before selecting a time, zero holds and submissions |
| Day disappears during the site's second month check | No hold or confirmation, monitoring continues |
| Empty office line with matching name elsewhere in dialog | Confirmation blocked |
| Wrong date, office or service on review | Possible hold flagged, zero submissions in each case |
| Error after sending | One submission, uncertain result locked |
| No date or no matching time | No hold. A second round refreshed the month |
| Page reload after sending | Uncertain result locked |
| Session storage lost during monitoring or after sending | Paused or locked respectively |
| Mock notifications | Both provider payloads accepted by stubs. Bad topic, provider refusal and offline cases rejected |

The independent alarm smoke test ran with the popup closed and the synthetic calendar in a background tab. It verified that the configured interval was 900,000 ms, shortened the first due time to 15 seconds and left the browser alarm untouched. The next scan completed after about 61 seconds. Stopping removed the alarm. This test used the source extension, whose 13 files matched the ZIP exactly. To reproduce it, run `node tests/browser.cjs` with the environment variable `PF_ALARM_TEST=1`. This is not a full 15-minute or overnight run.

## Boundaries

The layout adapter is based on a previously captured public PF frontend from November 2026. No production bundle is included. Live access during development stopped at the official human verification screen. No real applicant, date selection, hold or submission was used. Session loss was simulated by clearing extension session storage. Phone delivery was simulated with fetch stubs. Physical phone alerts, full browser restarts, OS sleep, multi-hour reliability and live portal compatibility have not been confirmed.

A transition to the email dialog is recorded as a review step. It is not proof of a confirmed appointment. No unattended retry is issued after a possible reservation or submission. Verify the actual receipt and appointment directly with PF. For live acceptance use alert-only mode first and compare the selected office, service, displayed month and candidate dates with the portal. Only use assisted or automatic mode for an intended real appointment under applicable service rules.
