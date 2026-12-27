# Daybook for iPhone Safari

This is a free, offline-capable Home Screen app for iOS 16 Safari. It keeps lesson checks, quiz attempts, notes, card schedules, and project notes in browser storage on the iPhone. It does not need an account or a backend. Use **Stats → Export progress file** for an extra copy. Avoid clearing Safari website data unless you have exported a backup.

## Publish on free GitHub Pages

1. Put this project in a GitHub repository. The deployment workflow at `.github/workflows/deploy-daybook.yml` publishes the `pwa` folder whenever it changes on the `main` branch.
2. In the repository on GitHub, open **Settings → Pages** and choose **GitHub Actions** as the build and deployment source.
3. Push the project to `main`. Wait for **Actions → Deploy Daybook for Safari** to finish. GitHub shows the public HTTPS Pages address in that workflow run.
4. On the iPhone, open that address in Safari. Tap **Share → Add to Home Screen → Add**.
5. Launch Daybook from its Home Screen icon. Once the first visit has cached the catalog and app files, it can open offline.

The public page contains the learning plan only. Personal progress stays in local browser storage on the iPhone. Export a progress file before changing phones or clearing site data.

## Refresh the plan

After changing `assets/catalog/tracker.json` or the study guide, run `python3 tool/sync_tracker_to_daybook.py`. The generator writes the current catalog directly into `pwa/catalog.json`. Push the update to `main` to publish it.
