# Okulda Ben • Kodlama asistanları için başlangıç

Bu dosya deponun tamamı içindir. Kullanıcıyla Türkçe iletişim kur. Uygulamanın görünen adı **Okulda Ben**. `yaninda-mobil` eski teknik isimdir. Paket kimliğini, saklama anahtarlarını veya sürümü bir isim düzeltmesi sırasında değiştirme.

## Oturuma başlarken

1. [README](README.md), [proje hafızası](docs/HAFIZA.md) ve [iş listesi](docs/YAPILACAKLAR.md) ile başla. Kullanıcının güncel isteğini esas al. Bekleyen fikirleri otomatik olarak geliştirmeye başlama.
2. `git status -sb`, `git log -5 --oneline` ve `git diff` ile çalışma alanını kontrol et. Başkasının değişikliklerini koru. İlgili dosyaları [mimari haritadan](docs/MIMARI.md) bul. Belge ile kod ayrışırsa ikisini de incele, farkı belirt.
3. Uygulanan SQL dosyalarıyla canlı veritabanının durumunu ayrı değerlendir. GitHub'a gönderim Supabase'i güncellemez. [İşletim rehberi](docs/ISLETIM.md) salt okunur kontroller içerir.

## Değişiklik yaparken

- Türkçe arayüz, açık/koyu temalar, klavye görünürlüğü ve küçük ekranları birlikte değerlendir. Öğrenci ve danışman akışlarını ayrı test et.
- Kimliği veritabanında `auth.uid()` üzerinden doğrula. Yetki kontrolünü yalnızca arayüze bırakma. Uygulanmış SQL geçmişini koru, şema değişikliklerini sıralı yeni bir migration ile yap.
- Testte kurgusal kayıt kullan. Gerçek öğrenci metinleri, günlükler, e-postalar, kimlikler, anahtarlar ve ekran görüntüleri depoya, hata çıktılarına veya devir notlarına girmesin. `.env.local` yerelde kalır.
- Expo kaynakları kökte. Üretilen `android/`, `ios/`, `dist/` ve `node_modules/` Git dışında kalır. Kalıcı yapılandırmayı Expo kaynaklarında yap.

## Teslim ederken

- [README'deki](README.md) tip, katalog ve ilgili veritabanı testlerini çalıştır. `git diff --check` ve commit öncesi `git diff --cached --stat` ile kapsamı doğrula.
- Davranış veya çalışma süreci değişince ilgili belgeyi güncelle. Hafızaya tarih, karar, kanıt ve eksik doğrulamayı ekle. İş listesinde tamamlanan maddeyi kapat. Aynı bilgiyi farklı dosyalara tekrar tekrar kopyalama.
- Proje sahibinin 14 Aralık 2026 tarihli tercihi, tamamlanan proje değişikliklerini GitHub'da `main` dalına göndermek ve Android Nightly derlemesini takip etmektir. Güncel görev veya ortam izinleri farklıysa bunlara uy. Yalnızca görev kapsamını commit et. Uzak dal ilerlemişse farkı incele, zorla gönderme yapma.
- [APK teslim adımlarını](docs/ISLETIM.md) izle. Son yanıtta commit, derleme sonucu, varsa APK bağlantısı, gereken SQL ve test edilmemiş noktaları belirt. Yalnızca belge okuma veya soru yanıtlama için yeni commit üretme.
