# Verification · 0.2.0 preview

**Live feedback.** A user in São Paulo reported receiving an alert and then booking a much earlier date manually. The user did not identify the exact build or notification channel. This report predates the national preview. No live automatic booking, coverage of every office or delivery to an actual phone has been verified.

**Tested on 2026-12-27.** Both release ZIPs were extracted and tested in isolated Edge profiles on Windows using Node 24.20.0, Playwright 1.62.1 and Edge 159.0.4402.78. The tests use simulated calendars, applications and responses. No login, reservation or submission took place on the live PF portal.

## Coverage

| Check | Result |
| --- | --- |
| Node policy and worker tests | 18 passed. Includes strict date and time limits, midnight across four zones, operation and office binding, notification retries and task recovery. |
| Alerts ZIP | 25 browser checks passed. Date changes triggered notifications. Only month arrows were clicked by the extension. No time requests, holds or submissions. |
| Full ZIP | 42 browser checks passed. Alert, assisted selection, new booking and rescheduling were simulated. Each matching automatic case clicked confirm just once. Assisted mode left the last step to the user. |
| Background check | With the panel closed and the calendar in a background tab, the alarm woke the worker and a second scan completed in about 60 seconds. The first wait was shortened for this check. The normal interval was verified as 900,000 ms. |
| Archived calendar components | 10 additional checks passed offline with simulated services. See below. |

The synthetic test calendar includes São Paulo, Rio de Janeiro, Manaus, Rio Branco and Fernando de Noronha. The additional office and service numbers are fictional. They test the interface contract and do not document real branch IDs, available services or availability at those locations.

- Tested native selectors, PrimeNG-style dropdowns, missing labels and single-office pages without selectors. The user can correct a suggested time zone. Slot times are read as displayed.
- A changed unit, service or visible selection invalidated the task. The tests include two offices sharing an abbreviation and a changed service on the second month check. Mismatches before time selection caused zero holds.
- Conflicting time labels, a different date or office, a false service label elsewhere in the dialog or a mismatched service on the review page prevented confirmation. A temporary hold was possible by that point.
- Tests covered challenge and access errors, missing dates and times, changing availability, duplicate notifications, page reloads, discarded tabs, session loss and ambiguous submission results. The latter stayed locked. Notification service responses were simulated.
- The test environment and the distributed ZIPs contain no authenticated screenshots or private account data. The PNGs are examples from simulated extension sessions.

## Reproduce the public suites

With Node, PowerShell 7 and Microsoft Edge installed, run these commands in PowerShell from the project root.

```powershell
npm install --no-save --package-lock=false playwright@1.62.1
node --test tests/policy.test.cjs tests/delivery.test.cjs
./tools/package.ps1
./tools/package-alerts.ps1
Expand-Archive -LiteralPath dist/PF-Facil-0.2.0.zip -DestinationPath dist/test-full-0.2.0 -Force
$env:EXT_PATH = (Resolve-Path dist/test-full-0.2.0).Path
node tests/browser.cjs
$env:PF_ALARM_TEST = '1'
node tests/browser.cjs
Remove-Item Env:PF_ALARM_TEST
$env:EXT_PATH = (Resolve-Path dist/PF-Facil-Alerts-0.2.0).Path
node tests/alerts-browser.cjs
Remove-Item Env:EXT_PATH
```

Each ZIP contains 16 files, including the license, third-party notices and a Chinese guide. The alerts package includes the shared scope helpers and QR library, with its own policy, calendar, panel and worker. Its build checks reject booking controls and code paths.

## Additional offline check

A separate local harness exercised archived Angular 7.2.12 calendar, time selection, confirmation and email components with synthetic inputs and local responses. Four alerts cases found the target and invoked the desktop notification API without querying a time. Four matching full-edition cases each produced one simulated hold and one simulated confirmation. A wrong office prevented a hold, and a wrong service name at review prevented submission after a possible hold. The archived site code and harness are not distributed.

The email dialog is only a review step. Verify the appointment and receipt on the PF website. A simulation cannot establish compatibility with every live calendar, anti-bot prompt, operating system sleep state or phone notification setting.

[Earlier test history for 0.1.3](https://github.com/noralusa5-blip/pf-facil/blob/0f53e0ac631e103ac1746f64d426696e30745712/VERIFICATION.md)
