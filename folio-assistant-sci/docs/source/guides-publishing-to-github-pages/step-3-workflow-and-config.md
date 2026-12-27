When you scaffold a paper folio (or ask Claude Web / Google Antigravity to add
GitHub Pages publishing), two files drive the build:

### 1. `.github/workflows/site-publish.yml`

This thin caller runs on every push to `main` (each merged Pull Request) and can
also be triggered manually from the **Actions** tab:

```yaml
name: Site publish

on:
  push:
    branches: [main]
  workflow_dispatch:
    inputs:
      plan:
        description: "Only print what would run (--plan)"
        type: boolean
        default: false

permissions:
  contents: write
  actions: read

jobs:
  publish:
    uses: litlfred/cat-harness-tools/.github/workflows/folio-site-publish.yml@main
    with:
      plan: ${{ inputs.plan == true }}
```

### 2. `site.build` inside `index.config.json`

Both CI (`folio-site-publish.yml`) and local agent runs (`stage-local.ts` /
`build-instance-site.ts`) read the exact same `site.build` recipe from your root
`index.config.json`:

```json
{
  "$schema": "folio-index-config/v1",
  "instances": [
    {
      "name": "even-integers",
      "source": { "local": { "at": "." } },
      "contentType": "paper",
      "adapter": "paper",
      "site": {
        "build": {
          "extends": "folio-base",
          "links": "refuse",
          "keep": ["v0", "ns", "0.1.0"]
        }
      }
    }
  ],
  "site": {
    "landing": "even-integers"
  }
}
```

Setting `"links": "refuse"` instructs the publisher's HTML parser
(`HTMLRewriter`) to verify every internal `href` and `src` across every built
page before touching `gh-pages`, so a broken link or missing image is caught
immediately rather than published as a 404.
