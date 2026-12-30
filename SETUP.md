# Setup Guide — `Sakshi82/Sakshi82`

This profile uses a custom **Midnight Observatory (Dark Sapphire & Aurora Teal)** + **Glacier Lab (Light Teal & Ocean Blue)** Data Science & Analytics theme — built exclusively from Sakshi's CV and live GitHub data.

*(Privacy note: personal phone number and personal Gmail from the CV were intentionally excluded from the public README and SVGs.)*

## 1. Push to `Sakshi82/Sakshi82` (`main`)

From Sakshi's authenticated terminal (or with collaborator access):

```powershell
git clone https://github.com/Sakshi82/Sakshi82.git E:\workingSpace\Sakshi82-live
Copy-Item -Path "E:\workingSpace\Git-Profile\Sakshi82\*" -Destination "E:\workingSpace\Sakshi82-live" -Recurse -Force
cd E:\workingSpace\Sakshi82-live
git add -A
git commit -m "feat: custom Data Science & Analytics profile with automated visuals"
git push origin main
```

*(This cleanly replaces the old README that previously referenced another account's links/stats.)*

## 2. Push Initial `output` Branch (Optional — Instant Snake & Pac-Man)

Pre-generated SVGs for Sakshi are ready in `E:\workingSpace\Git-Profile\Sakshi82-output\`:

```powershell
cd E:\workingSpace\Sakshi82-output
git init -b output
git remote add origin https://github.com/Sakshi82/Sakshi82.git
git add -A
git commit -m "chore: initial snake and pacman contribution graphs"
git push -u origin output --force
```

## 3. Enable Daily Cloud Automation (Free on GitHub Actions)

1. Open **GitHub → `Sakshi82/Sakshi82` → Settings → Actions → General**.
2. Under **Workflow permissions**, select **Read and write permissions** → **Save**.
3. Open **Actions** and click **Run workflow** once on:
   - `Generate Arcade Contribution Graphs (Snake & Pac-Man)`
   - `Generate 3D Contribution Towers`
   - `Update Self-Hosted GitHub Stats`
4. *(Optional)* To upgrade `metrics.activity.svg` to live `lowlighter/metrics`, add a PAT (`public_repo` + `read:user`) as repository secret `METRICS_TOKEN` and run `Activity Pulse Metrics` once.
5. *(Recommended repo cleanup)* Delete or archive the unused placeholder repo `Sakshi82/YOUR_USERNAME` and add short descriptions + topics to her top 5 project repos so her pinned cards look sharp.
