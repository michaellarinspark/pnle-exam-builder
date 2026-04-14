# PNLE Exam Builder

A lightweight web app for turning uploaded nursing review materials into a Philippine Nursing Licensure Examination-style practice test.

## What it includes

- Upload support for `.txt`, `.pdf`, `.docx`, and `.doc`
- URL intake for pasted source links
- `AI-assisted` question generation using a server-side `OPENAI_API_KEY`
- `Local draft` generation when you want a quick offline-style fallback
- Timed exam UI with navigation, scoring, and rationale review

## Run locally

```bash
export OPENAI_API_KEY="your_key_here"
python3 server.py
```

Then open `http://127.0.0.1:8000`.

## Notes

- `.pdf` extraction uses `pdf.js` from a CDN in the browser.
- `.docx` extraction uses `mammoth.js` from a CDN in the browser.
- Legacy `.doc` files are not reliably parseable in-browser, so converting them to `.docx` or PDF is recommended.
- AI generation now runs through the local server route at `/api/generate`, which keeps the API key out of the browser.

## Deploy on Render

Render's official docs say web services are appropriate for dynamic apps and must bind to `0.0.0.0` on the provided port, which this server already does. See:

- https://render.com/docs/web-services
- https://render.com/docs/deploys

Suggested Render settings:

- Runtime: `Python 3`
- Build command: leave blank
- Start command: `python3 server.py`
- Environment variable: `OPENAI_API_KEY=...`

After deploy, Render will give you a public `onrender.com` URL.
