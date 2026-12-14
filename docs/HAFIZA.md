# Proje hafızası

[Başlangıç](../README.md) · [İş listesi](YAPILACAKLAR.md) · [Mimari](MIMARI.md)

## 14 Aralık 2026 • Devir özeti

**İlk yapılacak iş** — [Eşleşme ve fonksiyon kontrolünü](ISLETIM.md) çalıştırıp iki kurgu öğrenciyle bir danışmanın randevu akışını cihazda denemek. Veritabanını sıfırlamak gerekmiyor.

| Konu | Bilinen durum | Kanıt veya sınır |
| --- | --- | --- |
| Uygulama | 0.2.1, Android versionCode 3 | [app.json](../app.json). Son özellikler için sürüm numarası değişmedi. APK'ları commit ve çalışma numarasıyla ayır. |
| Kaynak | [8a4cf78](https://github.com/kskeskin09/2204-a-mobil/commit/8a4cf7892966f68131c6318473d1758c21b42023) | Randevular, danışman kutusu, günlük ve kişisel katalog bu uygulama sürümünde birleşti. |
| Android | [Nightly #4 başarılı](https://github.com/kskeskin09/2204-a-mobil/actions/runs/49232556228) | APK indirildi. Manifest, DEX, JS paketi ve bağlantı değerlerinin varlığı kontrol edildi. Cihazda oturum açma henüz doğrulanmadı. |
| Supabase | Kullanıcının SQL sonuç ekranında beklenen altı tablo göründü. | Fonksiyon imzaları, roller, atamalar ve canlı yetki davranışı ayrıca sınanmalı. |
| Yerel test | TypeScript, üç katalog testi ve PGlite testi geçti. | PGlite sahte Auth oturumu kullanıyor. Gerçek ağ, eşzamanlı istemciler ve mobil arayüz kapsam dışında. |
| iOS | Expo paketleme önceki aşamada çalıştı. | Son katalog değişiklikleriyle imzalı iOS derlemesi veya cihaz testi doğrulanmadı. |

## Korunacak ürün kararları

- **Öğrenci menüsü** — Bildirim, Randevularım, Katalog, Ayarlar. Danışmanda ilk sekme Gelen kutusu. Seçilen sekmenin simgesi ile adı birlikte yuvarlatılmış vurgunun içinde. Geçiş kısa ve yatay.
- **Randevu** — Ders saatleri özellikle istenmedi. Hafta içi, 1–10. ders seçilir. Danışman onay verene kadar istek ayrı gösterilir. Bir onay aynı danışmanın bütün gününü doldurur. Başka bir danışmanın aynı günü açık kalabilir.
- **Kartlar** — Yalnızca randevulu tarihler, en yeni tarih üstte. Örnek tarih “14 Aralık 2026 Pazartesi”. Sağ üstte Aktif, İptal edildi veya Bitti. Geçmiş kartlar soluk. Bitti katılım kanıtı sayılmaz.
- **Bildirimler** — Öğrencinin danışmana gönderdiği metin ile randevu değişikliği uyarısı iki ayrı akıştır. İptal ve ret uygulama içinde kalır. Kullanıcı telefona anlık bildirim almayı bekliyorsa bu ihtiyaç ayrıca ele alınmalı.
- **Katalog** — Tek alt sekme. Her açılışta soldaki Öneriler seçilir. Öğrenci yalnızca kendi danışmanının atamalarını görür. Hepsi tüm havuzu gösterir. Önceki sabit örnek atamalar kaldırıldı. Harici YouTube oynatımı doğrulanamadığından İzledim işaretini kullanıcı koyar.
- **Günlük** — Gönüllü ve kişisel. Haftada bir kayıt güncellenebilir. Danışmana otomatik aktarım veya psikolojik değerlendirme yapılmaz.
- **Kimlik** — Adımı gizle yalnızca bildirim kaydındaki öğrenci bağlantısını kaldırır. Serbest metin kişiyi tanıtabilir. Randevuda danışman öğrencinin okul hesabını görür.

## Geçmiş ve belgeleme

`02afdc8` ilk demo → `1bebe19` Supabase girişi → `51c1f59` klavye ve şifre düzeltmeleri → `8a4cf78` danışman ve öğrenci özellikleri. Belge güncellemelerinden sonraki güncel kaynak için `git log -5 --oneline` kullan.

Yeni devir notunu tarihli ayrı bir bölüm olarak ekle. Hangi kullanıcı kararının değiştiğini, hangi commit veya test ile doğrulandığını, eksik dağıtım adımlarını ve sıradaki işi yaz. Kişisel verileri ve sohbet dökümünü buraya ekleme.
