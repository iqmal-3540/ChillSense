# ChillSense alert server

Watches Firebase `live_data/*`. When a chiller goes over its limits it emails the address saved for
THAT chiller (Configuration page -> `settings/<chiller>/alert_email`) and writes `alert_status/<chiller>`
so the dashboard can show "Alert email sent...".

## First time
1. In the project root run `npm install` (this also installs alert-server).
2. Copy `alert-server/.env.example` to `alert-server/.env` and fill in the Gmail App Password and Firebase URL.
3. Save the Firebase service account key as `alert-server/serviceAccountKey.json`.

## Run
- Everything together: `npm run dev:all` (website + alert server)
- Alert server only: `npm run alerts`
- Windows auto-start at login: double-click `install-autostart.bat` (undo with `remove-autostart.bat`). Log: `alerts.log`
- Tests: `cd alert-server && npm test`
