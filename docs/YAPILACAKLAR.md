# İş listesi ve kabul testleri

[Başlangıç](../README.md) · [Durum](HAFIZA.md) · [Kontrol sorguları](ISLETIM.md)

14 Aralık 2026 itibarıyla aşağıdaki açık kutular henüz doğrulanmamış işleri gösterir. Bir maddeyi kapatırken tarih, ortam ve kişisel bilgi içermeyen sonucu ekle.

## Önce doğrula

- [ ] **Canlı kurulum.** İşletim rehberindeki sorgularda yedi RPC bulunuyor, oturumlu rol çağırabiliyor, anonim rol çağıramıyor. Eksik veya hatalı öğrenci atama sayısı sıfır. Tablo kontrolü daha önce geçti.
- [ ] **Cihazda test.** Test ortamında iki öğrenci (A, B), ortak danışman (C), farklı danışman (D) ve bir idareci kullan. Aşağıdaki akışları gerçek öğrenci verisi olmadan tamamla.
- [ ] **Gerçek kullanıma geçmeden önce.** Okulla veri saklama ve silme sürelerini, kimlerin erişeceğini, danışman değişimini ve acil durumlarda izlenecek yolu netleştir. Günlük geçmişinin silinmesi ve hesap kapatma davranışını karara bağla.

## Cihazda kabul senaryoları

| Kontrol | Beklenen sonuç |
| --- | --- |
| A gizli, B kimlikli örnek mesaj yollar. | C iki mesajı görür. Yalnızca B'nin hesap kodu görünür. D ve idareci bu mesajlara erişemez. |
| A aynı mesajı bağlantı kesintisinden sonra değiştirmeden tekrar gönderir. | C tek kayıt görür. Taslak varken çıkış onay ister. |
| A ve B aynı hafta içi günü farklı dersleri seçer. C yalnızca A'yı onaylar. | A'da Aktif kartı, B'de ret uyarısı görünür. C'nin o günü tüm dersler için doludur. |
| C randevuyu iptal eder. A uygulamayı yeniden açar. | İptal edildi kartı ve okunmamış uyarı görünür. Okudum seçimi kalıcıdır. B aynı gün için yeni istek gönderebilir. |
| Geçmiş tarihli test kaydını görüntüle. | Onaylı kayıt soluk ve Bitti etiketli. Geçmiş iptal, İptal edildi etiketini korur. |
| A aynı haftayı iki kez kaydeder, sonra siler. | Tek kayıt güncellenir ve silinir. B, C ve idareci A'nın günlüğünü okuyamaz. |
| C yalnız A'ya video atar, ardından kaldırır. | A'nın Öneriler listesi yenilemeyle değişir. B'nin listesi etkilenmez. Hepsi genel havuzu korur. |
| A İzledim işaretler, hesap değiştirir ve geri döner. | İşaret A'nın iki listesinde kalır, B'ye taşınmaz. YouTube'u açmak işaret koymaz. |
| Küçük ekran, büyük yazı, koyu tema, klavye ve hızlı sekme geçişlerini dene. | Alanlar erişilebilir, vurgu simge ve etiketi birlikte kapsar, Katalog tekrar Öneriler ile açılır. |

## Teknik takip önerileri

- [ ] GitHub Actions'a [katalog](../videos.test.mjs) ve [yerel SQL](../supabase/test.mjs) testlerini ekle. Mevcut iş akışı yalnızca tip kontrolü ve Android derlemesini çalıştırır.
- [ ] SQL testlerine bildirim RLS, tekrar gönderme, öğrenci ataması değişikliği ve eşzamanlı onay denemelerini ekle. Mevcut testte istekler sıralıdır.
- [ ] Nightly #4'te görülen eski Actions sürümü uyarılarını incele. Güncellemenin ardından APK'yı yeniden doğrula.
- [ ] Android dışında güncel iOS cihaz testi yap. Üretim dağıtımından önce kalıcı imzalama ve sürüm artırma süreci belirle.

## Henüz kararlaştırılmamış fikirler

Anonim bildirim takibi, danışmanın bildirim durumunu güncellemesi, okul tatil takvimi, sistem bildirimleri ve kimliksiz toplu istatistikler değerlendirmeye açık. Bunlar mevcut sürümün özellikleri veya onaylanmış geliştirme görevleri değildir.
