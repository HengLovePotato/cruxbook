# Publishing this repository to GitHub

This repository was built locally with a placeholder commit author (`Your Name <you@example.com>`) because no GitHub account was connected when it was created. Follow these steps once to make the history yours and push it.

> **Why the email matters:** GitHub only counts commits on your contribution graph when the commit email matches a verified email on your account, or your private `ID+username@users.noreply.github.com` address (GitHub → Settings → Emails). The commits must also land on the default branch (`main`) of a repository you own (not a fork).

## 1. Set your identity for this repository

```bash
cd cruxbook
git config user.name  "Your Real Name"
git config user.email "you@your-verified-github-email.com"   # or ID+username@users.noreply.github.com
```

## 2. Rewrite the author on every commit

```bash
git rebase --root --exec "git commit --amend --reset-author --no-edit"
git tag -f -a v0.1.0 -m "Cruxbook 0.1.0"          # move the annotated release tag to the new last commit
git log --format='%h %an <%ae> %s' | head        # check
```

`--reset-author` keeps every commit's message and changes, but makes you the author and committer. Timestamps become "now". To keep the original dates instead, use [`git filter-repo --mailmap`](https://github.com/newren/git-filter-repo).

On Windows, run these commands in Git Bash or PowerShell. The repository uses LF line endings (`.gitattributes`), and `core.fileMode` is already off in the packaged copy.

## 3. Create the GitHub repository and push

Create an **empty** repository named `cruxbook` on GitHub, with no README, licence or .gitignore (this repository already has them). Then:

```bash
git remote add origin https://github.com/YOUR-USERNAME/cruxbook.git
git push -u origin main --follow-tags
```

Or with the GitHub CLI:

```bash
gh repo create cruxbook --public --source . --push
git push origin v0.1.0
```

## 4. Replace the placeholder username

`YOUR-USERNAME` appears in the README badges and clone command, `CHANGELOG.md` links, `CODE_OF_CONDUCT.md`, `SECURITY.md` and the issue template config. Replace it in one go:

```bash
git grep -l 'YOUR-USERNAME' | xargs sed -i 's/YOUR-USERNAME/your-github-login/g'   # macOS: sed -i ''
git commit -am "docs: point links at the published repository"
git push
```

## 5. Check CI

Open the **Actions** tab. The `CI` workflow runs lint, formatting, typecheck, the OpenAPI drift check, migrations and the schema drift check, all tests against PostgreSQL, the build, the Playwright end-to-end tests and both Docker image builds. The README badge turns green when it passes.

## Next time

Connect GitHub to Claude at <https://claude.ai/customize/connectors>. Later daily apps are then created under your account, with your noreply email, and pushed automatically.
