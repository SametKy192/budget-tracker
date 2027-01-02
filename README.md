# Bütçe Takip

**Canlı demo:** <https://sametky192.github.io/budget-tracker/>

[![CI](https://github.com/SametKy192/budget-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/SametKy192/budget-tracker/actions/workflows/ci.yml)
![License](https://img.shields.io/badge/license-MIT-green)

Kişisel gelir-gider ve bütçe yönetimi için Türkçe arayüzlü web uygulaması. Verileriniz yalnızca tarayıcınızda (`localStorage`) tutulur; hesap ve sunucu gerektirmez.

A Turkish-language personal finance web app. Your data stays in your browser; no account or server needed.

| Açık tema | Koyu tema |
|-----------|-----------|
| ![Genel Bakış, açık tema](docs/overview-light.png) | ![Genel Bakış, koyu tema](docs/overview-dark.png) |

## Özellikler

- **Genel Bakış:** bakiye, gelir, gider ve tasarruf oranı (geçen aya göre değişimle), son 6 ay grafiği, bütçe halkası ve günlük harcanabilir tutar, kategori dağılımı, yaklaşan ödemeler, birikim hedefleri
- **Öngörüler:** ay sonu harcama tahmini, kategori bütçesini aşma uyarısı, alışılmadık yüksek harcama tespiti (geçmiş aylardan öğrenir)
- **Hızlı giriş:** banka ekstresi (CSV) içe aktarma, açıklamadan otomatik kategori, sık kullanılan işlemler tek dokunuşla
- **Hesaplar:** nakit, banka, kart ve birikim hesapları, hesaplar arası transfer, USD / EUR hesapları (kurlar elle girilir), toplam varlık
- **İşlemler:** arama, tür / kategori / ödeme yöntemi / tarih aralığı filtresi, sıralama, sayfalama, çoklu silme, CSV indirme, “Geri al”
- **Bütçeler:** kategori bazlı limitler, durum etiketleri (Yolunda / Sınıra yakın / Aşıldı), limit aşılan kategorileri özetleyen uyarı, kategori kartında geçen aya göre harcama değişimi, geçen ayın bütçesini kopyalama
- **Raporlar:** 3 / 6 / 12 aylık trend, net birikim çizgisi, net varlık geçmişi, en büyük harcamalar, bütçe aşım geçmişi, kategori karşılaştırması (aylık ortalama dahil), en çok harcanan ay, en çok biriktirilen ay, aylık ortalama birikim, birikim yapılan ay sayısı, harcamasız gün sayısı (en uzun seri dahil), en çok harcanan gün, işlem başına ortalama harcama, en küçük harcama, ortalama gelir, gelir gelen gün sayısı, en sık harcanan kategori, en büyük gelir, öne çıkanlar
- **Hedefler:** birikim hedefleri, para ekleme, tahmini tamamlanma tarihi, genel ilerleme yüzdesi, hedef tarihine kalan gün, tüm açık hedefler için aylık toplam gereken tutar, en yakın hedef tarihli hedefin özeti, hedefler yakın tarihten uzağa sıralı (tamamlananlar sonda)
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

İlk açılışta uygulama boş başlar ve karşılama ekranı gösterilir; demo veri isteğe bağlı yüklenir. Veri tarayıcıya özeldir, bu yüzden Ayarlar sayfasından düzenli JSON yedeği almanız önerilir.

## Yol haritası

- [x] Yayınlama: GitHub Pages (`HashRouter`, göreli `base`, Actions ile otomatik dağıtım)
- [ ] Birden fazla cihazda kullanım: hesap ve sunucu. Veri katmanı `Repository` arayüzünün arkasında olduğu için yalnızca yeni bir REST uygulaması yazmak yeterli.
- [x] İlk açılışta kısa tanıtım turu (Ayarlar’dan yeniden açılabilir)
- [ ] Kurların internetten otomatik çekilmesi (şu an elle girilir; gizlilik için dış istek yapılmıyor).

## Lisans

MIT
