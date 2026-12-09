# Yawmi

Yawmi is a free service estimate maker by [Yawmatic](https://www.yawmatic.online/). It runs entirely in the browser: no account, API key, server, or database is required. Drafts are saved on the current device with localStorage.

## Features

- Seller and client details, project dates, currency, and editable line items
- Live subtotal, percentage discount, tax, and final total
- Direct PDF download using jsPDF, plus a print-friendly document
- Responsive interface with reduced-motion support
- Client-side validation and local draft persistence

The tool creates an **estimate**, not an invoice. The user sets their own tax rate and payment terms. PDF's built-in font supports basic Latin characters; for other writing systems, use **Print / save as PDF**, which uses the browser's fonts.

## Development

```bash
npm install
npm run dev
npm test
npm run build
```

Vercel settings: framework **Vite**, build command `npm run build`, output directory `dist`. No environment variables.

## Privacy

Data is stored only in the browser's localStorage. Downloading a PDF occurs locally; nothing is submitted to Yawmatic. Clearing browser storage or using "Start fresh" removes the draft.

