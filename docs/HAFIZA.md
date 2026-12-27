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

- **Öğrenci menüsü** — Bildirim, Randevularım, Katalog, Ayarlar. Danışmanda ilk sekme Gelen kutusu, üçüncü sekme Öğrenciler. Seçilen sekmenin simgesi ile adı birlikte yuvarlatılmış vurgunun içinde. Geçiş kısa ve yatay.
- **Randevu** — 22 Aralık 2026 kararıyla gün ve ders seçimi kaldırıldı. Öğrenci yalnızca Randevu istiyorum der. Danışman yüz yüze görüşüp Görüştüm ile onaylar, kayıt geçmişe geçer.
- **Bildirimler** — Öğrencinin danışmana gönderdiği metin ile randevu değişikliği uyarısı iki ayrı akıştır. Kullanıcı telefona anlık bildirim almayı bekliyorsa bu ihtiyaç ayrıca ele alınmalı.
- **Katalog** — Tek alt sekme. Her açılışta soldaki Öneriler seçilir. Öğrenci yalnızca kendi danışmanının atamalarını görür. Hepsi tüm havuzu gösterir. Önceki sabit örnek atamalar kaldırıldı. Harici YouTube oynatımı doğrulanamadığından İzledim işaretini kullanıcı koyar.
- **Günlük** — Gönüllü ve kişisel. Saatte bir gönderilebilir. Proje sahibi bu sınırın ve geri sayımın arayüzde yazmasını istemiyor. Arayüz metinlerinde teknik bilgiden kaçın. 22 Aralık 2026 kararıyla duygu seçimi danışmana açılır, not şimdilik danışmana gösterilmez. Otomatik psikolojik değerlendirme yapılmaz.
- **Kimlik** — Adımı gizle yalnızca bildirim kaydındaki öğrenci bağlantısını kaldırır. Serbest metin kişiyi tanıtabilir. 25 Aralık 2026 kararıyla danışman adını gizlemeyen öğrencinin adını, sınıfını, şubesini ve okul numarasını görür.

## Geçmiş ve belgeleme

`02afdc8` ilk demo → `1bebe19` Supabase girişi → `51c1f59` klavye ve şifre düzeltmeleri → `8a4cf78` danışman ve öğrenci özellikleri. Belge güncellemelerinden sonraki güncel kaynak için `git log -5 --oneline` kullan.

## 22 Aralık 2026 • Görüşme, duygu ve öğrenci sayfaları

- Proje sahibi randevuyu sadeleştirdi, duygu seçimini danışmana açtı, yüzlü kaydırıcı, grafik ve öğrenci detay sayfası istedi.
- Eski günlük kayıtları “yalnızca sen görebilirsin” sözüyle alındığı için danışmana açılmadı. Not da şimdilik gösterilmez.
- Proje sahibi notu ileride danışmana açmayı planlıyor. Bu yüzden günlükteki cümle “sen ve psikolojik danışmanının arasında kalır” oldu. Not açılırken yalnızca `private.mood_entries.shared` değeri `true` olan kayıtlar kullanılmalı. Diğerleri eski sözle kaydedildi.
- “Seni dinliyoruz” alanının yeşili genel arka plan rengi oldu.
- Tip kontrolü, katalog ve PGlite testleri geçti. Ekranlar örnek verilerle tarayıcıda denendi. Gerçek cihaz ve canlı Supabase denenmedi.
- Sıradaki iş, yeni SQL dosyasını canlı veritabanına uygulamak ve [geçiş notunu](ISLETIM.md) izleyerek yeni APK'yı denemek.

## 22 Aralık 2026 • Tosbi ve tanıtım turu

- Proje sahibi dört görsel arasından takım elbiseli kaplumbağa Tosbi'yi seçti. Tur yalnızca öğrenciye, hesabın ilk girişinde açılır.
- Gizlilik metninin ilk hâli onaylandı: gönderilenler öğrenciyle danışmanı arasında kalır, güvenlik tehlikesinde danışman yardım için başkalarına haber verebilir. Kayıtları kimin okuduğu değişirse [tur metnini](../StudentTour.tsx) de güncelle.
- Tip kontrolü ve katalog testi geçti. Tur, sahte Supabase istemcisiyle tarayıcıda açık ve koyu temada, 390×844 ve 320×568 ekranda denendi. Gerçek cihaz ve canlı hesap denenmedi. SQL gerekmez.

## 22 Aralık 2026 • Bilgi metinleri

- Proje sahibi turun sonuna, dokununca açılan KVKK ve bilgi kutuları ile işaretlenmesi zorunlu kutucuklar istedi.
- Kutularda “onaylıyorum” yerine “okudum, anladım” yazar. Kurulun 18.02.2026 tarihli, 2026/347 sayılı ilke kararı aydınlatma metninde onay istenmesini hatalı sayar.
- Tur metnine yapay zekâ cümlesi eklendi, “sadece” sözcüğü çıkarıldı. Proje sahibi bu cümleyi onayladı. Metinler yapay zekâ özelliğini anlattığından ikisi birlikte yayımlanmalı.
- Tip kontrolü, katalog testi ve sahte istemciyle tarayıcı denemesi geçti. Gerçek cihaz denenmedi.

## 22 Aralık 2026 • Yapay zekâ önerileri

- Proje sahibi 1–5 arası aciliyet önerisi, olay türü ve ücretsiz bir yapay zekâ istedi. Cloudflare Workers AI seçildi, çünkü ücretsiz ve metinleri saklamadığını, eğitimde kullanmadığını yazıyor.
- 24 tür üç gruba ayrıldı. Acil türlerde Tosbi 112, Alo 183 ve danışmanı gösterir. Zorbalık gibi türlerde danışmana yönlendirir. Akademik kaygı gibi türlerde video önerir. Aciliyet 5 ise tür ne olursa olsun danışman, 112 ve Alo 183 birlikte gösterilir.
- Uygun, izlenmemiş ve henüz önerilmemiş video her türde Önerilenler'e eklenir. Aciliyet 1 ise hiç video önerilmez, 2 ve üstünde yalnızca gerçekten uyan video önerilir. İzlenenler en alttaki İzlendi bölümüne iner.
- Tip, fonksiyon, katalog ve PGlite testleri uydurma verilerle geçti. Gerçek yapay zekâ ilk ölçümde 28 uydurma mesajın hepsinde beklenen türü ve aciliyet aralığını verdi. Mesajların çoğu açık ifadeliydi. 12 zor mesaj eklenen ikinci ölçümde de 40 mesajın hepsi tuttu. Yapay zekâ stres videosunu 9 mesaja önerdiği için her video artık yalnızca `videoTypes` içindeki türlere öneriliyor. Uygulamanın canlı Supabase ve gerçek cihazdaki akışı doğrulanmadı.

## 25 Aralık 2026 • Öğrenci bilgileri ve okul numarasıyla giriş

- Proje sahibi ad soyad, sınıf, şube ve okul numarasının uygulamada görünmesini, adı gizli bildirimlerde görünmemesini istedi. Giriş için okul numarası ve şifreyi seçti. Öğrencilerden e-posta toplanmaz.
- Yakında gerçek öğrencilerle beta yapılacak. Canlı veritabanına uydurma öğrenci ekleme. Gerçek listeyi proje sahibi kendi bilgisayarında yükler.
- Bilgi metinleri yeni alanlarla güncellendi, `infoVersion` değişti. Öğrenciler metinleri yeniden görür.
- Tip, katalog, liste aracı ve PGlite testleri uydurma verilerle geçti. Ekranlar sahte istemciyle tarayıcıda denendi. Canlı Supabase'de hesap açma, okul numarasıyla giriş ve gerçek cihaz denenmedi.
- Sıradaki iş, SQL dosyasını uygulamak, yeni APK'yı kurmak ve KVKK metnindeki boşlukları okulla doldurmak.

## 25 Aralık 2026 • Saklama ve hesap silme

- Proje sahibi saklama süresine karar verdi: hesap açık olduğu sürece saklanır, talepten sonra en geç bir haftada silinir. Proje bitince veya öğrenci okuldan ayrılınca da silinir.
- Proje sahibinin kararıyla veri sorumlusu bölümü, uygulamanın 2204-A kapsamında bir prototip olduğunu ve kurumsal kullanımda veri sorumlusunu kurumun belirleyeceğini söyler. Danışman öğretmenin kararıyla ayrı bir hukuki sebep bölümü yok. Metin bilgilerin öğrencinin ve velisinin izniyle kullanıldığını söyler, bu yüzden imzalı izinler hesap açılmadan önce alınmalı.
- Öğrenci Ayarlar'dan silme talebi gönderir, uygulama önce “Emin misin?” diye sorar. Hesap silinene kadar vazgeçebilir. Silmeyi proje sahibi komutla yapar.
- Proje sahibi arayüz yazılarının kısa olmasını, düğmelerin ve teknik ayrıntıların açıklanmamasını istedi.
- Silme aracı PGlite ve sahte sunucuyla denendi. Canlı Supabase'de denenmedi. Proje bitişinde silme otomatik değildir, komut elle çalıştırılır.

## 27 Aralık 2026 • Acil yönlendirme

- Telefonda iki uydurma acil mesaj 112 ve Alo 183 kartını açmadı. Canlı fonksiyonun adresi `rate-reports` idi, uygulama ise `rate-report` adresini çağırıyordu. Fonksiyon doğru adla açılıp Verify JWT kapatılınca proje sahibi 19 numaralı APK ile iki mesajda da uyarıyı gördü.
- Kendine zarar verme ve intiharla ilgili açık ifadeler artık telefonda da tanınır, acil kart sunucu beklenmeden açılır. Kural `danger.ts` ve fonksiyonda aynıdır, Türkçe harf kullanılmadan yazılan metni de tanır.
- Değerlendirme alınamazsa Tosbi danışmana yönlendirir ve tehlikede 112'nin aranmasını söyler.
- Fonksiyon testleri uydurma verilerle geçti. Telefondaki yeni kural ve 112 hatırlatması gerçek cihazda henüz denenmedi.

Yeni devir notunu tarihli ayrı bir bölüm olarak ekle. Hangi kullanıcı kararının değiştiğini, hangi commit veya test ile doğrulandığını, eksik dağıtım adımlarını ve sıradaki işi yaz. Kişisel verileri ve sohbet dökümünü buraya ekleme.
