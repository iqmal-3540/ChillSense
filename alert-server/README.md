# ChillSense alert server

Watches Firebase `live_data/*` and emails the address saved in `settings/<device>/alert_email`
(Configuration page) when a threshold is exceeded.

1. `cd alert-server && npm install`
2. `cp .env.example .env` and fill in Gmail App Password + Firebase values
3. Put the Firebase service account key at `alert-server/serviceAccountKey.json`
4. `npm start` (keep it running while you want alerts)
5. `npm test` runs the alert-rule unit tests
