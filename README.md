# 💰 Budget Tracker / Bütçe Takip

[![CI](https://github.com/SametKy192/budget-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/SametKy192/budget-tracker/actions/workflows/ci.yml)
![License](https://img.shields.io/badge/license-MIT-green)

**EN** · A simple, private, self-hosted app to track income and expenses, set a monthly budget and see where your money goes. Works on phone and desktop, light and dark theme, English and Turkish.

**TR** · Gelir ve giderlerini takip etmen, aylık bütçe belirlemen ve paranın nereye gittiğini görmen için basit, özel ve kendi bilgisayarında çalışan bir uygulama. Telefon ve masaüstünde çalışır; açık/koyu tema, Türkçe ve İngilizce destekler.

## Features / Özellikler

- Add and delete income and expenses / Gelir ve gider ekleme, silme
- Monthly summary and balance / Aylık özet ve bakiye
- Monthly budget with progress bar / Aylık bütçe ve ilerleme çubuğu
- Expense breakdown chart by category / Kategoriye göre gider grafiği
- CSV import and export / CSV içe ve dışa aktarma
- TR / EN language, light / dark theme / Dil ve tema seçimi

## Architecture / Mimari

| Component | Tech |
|-----------|------|
| `client/` | React 18 + Vite, custom SVG chart, i18n |
| `server/` | Node.js + Express REST API |
| Database | SQLite (built-in `node:sqlite`, no native build step) |
| Packaging | Docker Compose (nginx serves the UI and proxies `/api`) |
| CI | GitHub Actions: server tests, client build, Docker build |

## Quick start / Hızlı başlangıç

### With Docker

```bash
docker compose up --build
```

Open <http://localhost:8080>. Data is kept in the `budget-data` volume.

### Without Docker (Node.js 22.5+), one command

| System | Command |
|--------|---------|
| Windows | double-click `start.bat` (or run it in a terminal) |
| macOS / Linux | `./start.sh` |

The script installs dependencies on first run, starts the API and the UI, and opens <http://localhost:5173>.

<details>
<summary>Manual start / Elle başlatma</summary>

```bash
# terminal 1
cd server && npm install && npm run dev

# terminal 2
cd client && npm install && npm run dev
```

</details>

### Tests

```bash
cd server && npm test
```

## API

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/transactions?month=YYYY-MM` | List a month's transactions |
| POST | `/api/transactions` | Add `{type, amount, category, note, date}` |
| DELETE | `/api/transactions/:id` | Delete one |
| GET | `/api/summary?month=YYYY-MM` | Totals, budget, per-category expenses |
| PUT | `/api/budget` | Set `{month, amount}` |
| GET | `/api/export.csv` | Download all transactions |
| POST | `/api/import` | Upload CSV (`Content-Type: text/csv`) |

CSV columns: `date,type,category,amount,note` (`type` is `income` or `expense`).

## License

MIT
