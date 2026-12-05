# 💰 Budget Tracker / Bütçe Takip

[![CI](https://github.com/SametKy192/budget-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/SametKy192/budget-tracker/actions/workflows/ci.yml)
![License](https://img.shields.io/badge/license-MIT-green)

**EN** · A simple, private, self-hosted app to track income and expenses, set a monthly budget and see where your money goes. Works on phone and desktop, light and dark theme, English and Turkish.

**TR** · Gelir ve giderlerini takip etmen, aylık bütçe belirlemen ve paranın nereye gittiğini görmen için basit, özel ve kendi bilgisayarında çalışan bir uygulama. Telefon ve masaüstünde çalışır; açık/koyu tema, Türkçe ve İngilizce destekler.

## Features / Özellikler

- Add, edit, delete (with undo) income and expenses / Gelir ve gider ekleme, düzenleme, silme (geri al ile)
- Monthly balance, income, expenses and change vs last month / Aylık bakiye, gelir, gider ve geçen aya göre değişim
- Monthly budget, over-budget alert and daily spendable amount / Aylık bütçe, aşım uyarısı ve günlük harcanabilir tutar
- Category breakdown bars with per-category limits / Kategori çubukları ve kategori bazlı limitler
- Last 6 months income / expense chart / Son 6 ay gelir-gider grafiği
- Recurring monthly transactions / Tekrarlayan aylık işlemler
- Search and filter, grouped by day with daily totals / Arama, filtre ve günlük toplamlı liste
- CSV export, and import with duplicate detection / CSV dışa aktarma, tekrar tespitli içe aktarma
- TR / EN, TRY / USD / EUR, light / dark theme, keyboard accessible / Dil, para birimi, tema, klavye erişimi

## Architecture / Mimari

| Component | Tech |
|-----------|------|
| `client/` | React 18 + Vite, Lucide icons, Inter font, custom SVG charts, i18n |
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
| PUT | `/api/transactions/:id` | Update one |
| GET | `/api/trend?to=YYYY-MM&months=6` | Monthly income / expense series |
| PUT | `/api/budget` | Set `{month, amount}` |
| GET / PUT | `/api/category-budgets` | Per-category monthly limits (`amount: 0` removes) |
| GET / POST / DELETE | `/api/recurring` | Monthly recurring rules |
| POST | `/api/recurring/apply` | Add the month's missing recurring transactions |
| POST | `/api/import/preview` | Count new / duplicate / invalid rows in a CSV |
| GET | `/api/export.csv` | Download all transactions |
| POST | `/api/import?mode=skip` | Upload CSV (`text/csv`); `skip` ignores rows that already exist |

CSV columns: `date,type,category,amount,note` (`type` is `income` or `expense`).

## License

MIT
