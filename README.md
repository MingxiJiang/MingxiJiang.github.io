# Mingxi Jiang · Academic Homepage

Personal academic homepage of **Mingxi Jiang (蒋明锡)**, M.S. student in Structural Engineering at the Zhejiang University–University of Illinois Urbana-Champaign Institute (ZJUI), Zhejiang University (`structures-autonomy-lab`), working on embodied intelligence, humanoid robotics, continual learning & self-evolving VLA agents, and structural health monitoring.

- **Live Homepage:** https://mingxijiang.github.io/
- **Featured Preprint:** [SOLVER: Keep What You Know, Fix As You Go (`arXiv:2612.46774`)](https://arxiv.org/abs/2612.46774) · [Project Page](https://mingxijiang.github.io/SOLVER/) · [Code](https://github.com/MingxiJiang/SOLVER)

## Features

- **Bilingual (`中文 / EN`) & Light/Dark Theme**: Instant language and color-mode toggle with single-bar frosted navigation and full-width chapter bands.
- **Interactive Publication Preview**: Built-in method figure viewer, quantitative benchmark comparison charts, BibTeX one-click citation, and CORS-enabled arXiv PDF reader.
- **Owner Studio (`编辑主页`)**: Built-in visual content editor (`?studio=1` or `⌘⇧E` / `Ctrl+Shift+E`) supporting both local loopback saves and authenticated GitHub Fine-Grained PAT atomic commits.
- **Automated Quality Gate & CI/CD**: JSON Schema validation (`validate:config`), ESLint, 64 automated unit tests (`npm test`), and automatic GitHub Pages deployment (`.github/workflows/deploy-pages.yml`).

## Development

```bash
npm install
npm run dev
```

| Command | Description |
| :--- | :--- |
| `npm run dev` | Validate configuration and start the local Vite dev server |
| `npm run validate:config` | Validate `config/*.json` schemas, publication IDs, preview ranges, and asset paths |
| `npm run import:bibtex -- <file.bib> --author "Mingxi Jiang"` | Convert exported BibTeX into `config/publications.json` |
| `npm run lint` | Run ESLint across the codebase |
| `npm test` | Run all 64 automated unit tests |
| `npm run build` | Build production static assets to `dist/` |

## License & Attribution

- Website code, schemas, and engineering scripts are based on [Anleeno/anleeno-academic](https://github.com/Anleeno/anleeno-academic) under the [MIT License](./LICENSE).
- Personal portrait, biography, publications, and media content are reserved (see [CONTENT-LICENSE.md](./CONTENT-LICENSE.md)).
