# Security

This repository is public. It must never contain credentials, tokens, database exports or personal data.
Secrets live only in the maintainer's private `credentials/` folder and in GitHub Actions secrets.
`scripts/verify-secrets-tree.sh` runs in CI and as a local pre-commit hook; GitHub secret scanning and push protection are enabled.
Report a vulnerability privately to the maintainer (see the contact page on https://kuponmat.sk/kontakt/).
