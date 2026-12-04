# NumeriML

Interactive engineering simulations, live numerical solvers, and browser-based computational mathematics labs.

## Structure

- `public/index.html` — NumeriML course portal landing page
- `public/course.html` — Interactive workshop slide deck (`#section-registry`)
- `public/sections/` — Modular HTML slide sections (`section1`–`section4`)
- `public/labs/suspension-lab/` — Portable Quarter-Car Suspension Benchmark lab (`section.html` + `standalone.html`)
- `public/css/` & `public/js/` — Shared Google Keynote light theme, KaTeX rendering, and simulation modules
- `wrangler.jsonc` — Cloudflare Workers static assets configuration

## Local Preview

```bash
python3 -m http.server 8000 --directory public
```

Then open:
- Portal Home: `http://localhost:8000/`
- Full Course Deck: `http://localhost:8000/course.html`
- Standalone Suspension Lab: `http://localhost:8000/labs/suspension-lab/standalone.html`
