# Verification · 0.1.3 preview

**Live use.** A user of the alerts-only edition reported that after receiving an alert, they manually booked an appointment on the PF portal for a date in the very near future. The report did not specify a build or notification channel. **Automatic booking has only been tested offline.**

For this public preview we checked both ZIPs against the distribution files and reran the Node tests and both offline Edge suites on 2026-12-26. Each ZIP has 15 files including the project license and a Chinese user guide. Version 0.1.3 clarifies optional mobile data sharing and updates the packaging. The monitoring and booking scripts are unchanged from 0.1.2. These checks used simulated data and did not test a live booking or actual phone delivery.

## Alerts edition

Build with `./tools/package-alerts.ps1` and run `node tests/alerts-browser.cjs` using Edge and Playwright. The script uses the extracted distribution by default. Set `EXT_PATH` to test another extraction. The only scripted portal click is a month arrow. No booking controls, daily time lookup, hold or confirmation code are included. An unexpected form submit button in place of a month arrow causes a pause.

The offline tests cover new and existing appointments, an office without a dropdown, navigation from the login route within one document, different services, challenge and access errors, malformed settings, availability changes and deduplication. A manual date click, reload or tab discard pauses monitoring. Scheduled rounds are accelerated. The manual click test verifies that the user's own click can still open the time list.

Separately, the archived Angular calendar with simulated services was exercised with the alert ZIP. On an empty first scan, the next scan turned the month forward and back, then detected a new date. The initial PAESTP date and a DELEMIG date after switching years were also detected. Only month requests were observed. No date was clicked and no time was queried, held or submitted.

The 0.1.2 ZIP and a separate copy with pre-granted notification origins were tested with local ntfy and Bark responses. Across 20 simulated POST requests the checks covered refusal, successful pairing, retry, deduplication and pause notices. The QR code was read back from the extension canvas in three languages. Native permission prompts, real device delivery and the authenticated production portal were not tested.

## Full edition

Checked on Windows on 2026-12-26 with Node 24.20.0, Playwright 1.62.1 and headless Edge 159.0.4402.55. The unpacked build from the distribution ZIP passed. Its 13 extension files were compared with the extension folder using SHA-256. The default target is the Portuguese DOU appointment flow in São Paulo. The interface is independent of the official website and is available in Portuguese, Chinese and English.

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

Eight worker tests passed using an in-memory browser API harness. They cover notification failures, deduplication, late acknowledgements, uncertain submission locks, alarm restoration and changes to the watched tab ID.

Forced tab discard in Edge reproduced a defect in 0.1.1. The browser replaced the tab ID and sent the discard event for the new ID. The original job still showed monitoring immediately afterward. Version 0.1.2 listens for replacement of the authorized tab. A repeat test observed a paused job and a cleared alarm. Simulating a freeze in headless Edge did not set the browser's frozen flag, so actual tab freezing remains unverified.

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

The 0.1.2 alarm smoke test ran with the popup closed and a synthetic calendar. It verified that the configured interval was 900,000 ms, shortened the first due time to 15 seconds and left the browser alarm untouched. The next scan completed after about 61 seconds. Stopping removed the alarm. Run `node tests/browser.cjs` with the environment variable `PF_ALARM_TEST=1` to repeat the smoke test.

Two separate 0.1.1 runs used the unmodified clock and default schedule. The first check found no slots. The popup was closed, a blank tab was opened and subsequent checks started after 900,034 and 959,866 ms. Both runs selected one simulated slot, submitted once and stopped. The calendar still reported visible in headless Edge. The 0.1.2 worker change adds a listener for tab replacement. The full interval was measured on 0.1.1 only.

## Additional offline checks

A separate local harness rendered the archived November 28 Angular 7.2.12 calendar, time selection, confirmation and email components in Edge. It supplied synthetic application state, local services, Portuguese labels, basic styles and an animation adapter. The offline widget failure left the calendar blocked. Test sessions then simulated the post-login state. With the 0.1.2 ZIP, both office layouts reached the email step once for a matching slot, and an office mismatch prevented startup. Stopping while waiting for time options prevented a hold. Stopping after the simulated submission left the result locked for verification. The captured scripts and harness are not distributed with the extension.

Two local notification tests intercepted worker requests and forwarded the bodies to a loopback HTTP receiver. The original build exercised pairing through a panel message. A test copy with pre-granted host permissions exercised the panel button. Across 28 core requests, both providers passed refusal, conditional retry, deduplication and status tests. The QR payload matched the generated topic in all three interface languages. Native permission prompts and real devices remain unverified.

## Boundaries

No production bundle is included. Live access during earlier development stopped at the official human verification screen. The development tests used no real applicant, date selection, hold or submission. Session loss was simulated by clearing extension session storage. These tests did not verify physical phone alerts, full browser restarts, OS sleep, multi-hour reliability or live portal compatibility.

A transition to the email dialog is recorded as a review step. It is not proof of a confirmed appointment. No unattended retry is issued after a possible reservation or submission. Verify the actual receipt and appointment directly with PF. For live acceptance use alert-only mode first and compare the selected office, service, displayed month and candidate dates with the portal. Only use assisted or automatic mode for an intended real appointment under applicable service rules.
