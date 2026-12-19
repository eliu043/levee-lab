# Publish Wetland Commons with GitHub Pages

The runnable game is in `dist/`, including `dist/index.html`. This checkout's Git repository root is `levee-lab/`, not the outer `smt-levee/` folder. All game assets, JavaScript modules, styles and cached map data must be published together.

## Simplest: upload the prepared static bundle

1. Unzip `exports/wetland-commons-github-pages.zip`.
2. In the GitHub repository, choose **Add file → Upload files**. Upload the extracted **contents**, including `index.html`, `assets/`, `data/`, CSS and JavaScript files, directly to the repository root. Do not upload the ZIP itself or a containing folder. Commit the upload.
3. Open **Settings → Pages → Build and deployment**. Choose **Deploy from a branch**, branch **main**, folder **/(root)**, then Save.
4. Wait for the Pages deployment in **Actions** to finish. Open the site URL shown under **Settings → Pages**.

The ZIP contains only the static game's files. It excludes Git metadata, hosting configuration, raw source downloads, project notes and local screenshots. Regenerate it after editing the game; it is a snapshot, not automatic synchronization.

## Keep the current source layout: use GitHub Actions

1. Commit and push the complete `dist/` directory and `.github/workflows/pages.yml`. Many files in the current local game were previously untracked; committing only files already tracked will omit essential modules and map data.
2. Ensure the workflow is at `.github/workflows/pages.yml` at the **GitHub repository root**. If the remote repository contains a `levee-lab/` subfolder, the workflow itself still belongs at the repository root; it detects either app layout.
3. In **Settings → Pages → Build and deployment → Source**, select **GitHub Actions**.
4. Push to `main`, or open **Actions → Publish game to GitHub Pages → Run workflow**.
5. The workflow uploads the *contents* of `dist/`, so `index.html` is at the top of the deployed artifact. No compilation, package installation or Jekyll theme is required.

Do not select `/docs` for this repository: it contains design notes, not the game. Branch publishing offers the root or `/docs`; it does not let you choose `/dist`. The provided workflow handles `/dist` directly.

## Troubleshooting

- Missing `index.html`: check the selected publishing source and folder. The filename is case-sensitive.
- Blank game or missing modules: upload the complete bundle, including the `data/` and `assets/` folders, rather than only `index.html`.
- Old version: check that the latest files were committed and the latest Pages deployment succeeded.
- Project URLs such as `https://USERNAME.github.io/REPOSITORY/` work because the game uses relative asset/module/data paths.
- Browser saves are per origin. A save on localhost does not automatically transfer to GitHub Pages.

Prepared locally only: no repository was created, no files were pushed, and no site was published by this preparation step.

Official references: [GitHub Pages entry-file requirements](https://docs.github.com/en/pages/getting-started-with-github-pages/troubleshooting-404-errors-for-github-pages-sites), [publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), [custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).
