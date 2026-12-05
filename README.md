# Bütçe Takip

[![CI](https://github.com/SametKy192/budget-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/SametKy192/budget-tracker/actions/workflows/ci.yml)
![License](https://img.shields.io/badge/license-MIT-green)

Kişisel gelir-gider ve bütçe yönetimi için Türkçe arayüzlü web uygulaması. Verileriniz yalnızca tarayıcınızda (`localStorage`) tutulur; hesap ve sunucu gerektirmez.

A Turkish-language personal finance web app. Your data stays in your browser; no account or server needed.

| Açık tema | Koyu tema |
|-----------|-----------|
| ![Genel Bakış, açık tema](docs/overview-light.png) | ![Genel Bakış, koyu tema](docs/overview-dark.png) |

## Özellikler

- **Genel Bakış:** bakiye, gelir, gider ve tasarruf oranı (geçen aya göre değişimle), son 6 ay grafiği, bütçe halkası ve günlük harcanabilir tutar, kategori dağılımı, yaklaşan ödemeler, birikim hedefleri
- **İşlemler:** arama, tür / kategori / ödeme yöntemi / tarih aralığı filtresi, sıralama, sayfalama, çoklu silme, CSV indirme, “Geri al”
- **Bütçeler:** kategori bazlı limitler, durum etiketleri (Yolunda / Sınıra yakın / Aşıldı), geçen ayın bütçesini kopyalama
- **Raporlar:** 3 / 6 / 12 aylık trend, net birikim çizgisi, kategori karşılaştırması, öne çıkanlar
- **Hedefler:** birikim hedefleri, para ekleme, tahmini tamamlanma tarihi
- **Ayarlar:** açık / koyu tema, varsayılan bütçe, kategori yönetimi, JSON yedek alma ve geri yükleme, demo veri
- Tekrarlayan işlemler, klavyeyle tam kullanım, görünür odak halkası, WCAG AA kontrast, mobilde alt menü ve alttan açılan panel

## Teknoloji

React 18 · TypeScript · Vite · Tailwind CSS · Recharts · React Router · lucide-react

Veri katmanı `app/src/data/repository.ts` arayüzünün arkasındadır. `localStorage` yerine bir REST API kullanmak için yalnızca bu arayüzü uygulayan yeni bir sınıf yazmak yeterlidir. Tutarlar kuruş cinsinden tam sayı olarak saklanır.

## Çalıştırma

Node.js 22 veya üzeri gerekir.

| Sistem | Komut |
|--------|-------|
| Windows | `start.bat` dosyasına çift tıklayın |
| macOS / Linux | `./start.sh` |

Betik ilk çalıştırmada bağımlılıkları kurar ve <http://localhost:5173> adresini açar. Elle:

```bash
cd app
npm install
npm run dev        # geliştirme sunucusu
npm run typecheck  # tip denetimi
npm test           # hesaplama birim testleri
npm run build      # üretim derlemesi (app/dist)
```

İlk açılışta uygulama boş görünmesin diye demo veri yüklenir. Ayarlar sayfasından silinebilir veya yeniden yüklenebilir.

## Yol haritası

- [ ] **Yayınlama (sıradaki iş):** GitHub Pages üzerinden herkesin açabileceği bir adrese koymak. Yapılacaklar: Vite `base` ayarı (`/budget-tracker/`), sayfa yönlendirmesi için 404 yedeği ya da `HashRouter`, GitHub Actions ile otomatik dağıtım.
- [ ] Birden fazla cihazda kullanım: hesap ve sunucu. Veri katmanı `Repository` arayüzünün arkasında olduğu için yalnızca yeni bir REST uygulaması yazmak yeterli.
- [ ] Yaygın kullanım için ilk açılışta kısa bir tanıtım turu.

## Lisans

MIT
