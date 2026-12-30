# Okulda Ben

2204-A projesi için Android ve iOS uyumlu öğrenci destek uygulaması prototipi. Expo ve React Native kullanır.

Öğrenci, okul psikolojik danışmanına bir durumu bildirebilir, görüşme talep edebilir ve kendisine önerilen videoları izleyebilir. Duygularını günlüğe kaydedip zaman içindeki değişimi görebilir. Danışman bildirimleri inceler, randevuları yönetir ve video önerir. Uygulama anlık yanıt veya acil müdahale garantisi vermez.

## Projeyi devralırken

| Aradığın bilgi | İlk okuyacağın dosya |
| --- | --- |
| Son durum, kararların gerekçesi ve doğrulananlar | [Proje hafızası](docs/HAFIZA.md) |
| Öncelikler, kabul ölçütleri ve cihaz senaryoları | [Yapılacaklar](docs/YAPILACAKLAR.md) |
| Ekranlar, veri akışı, yetkiler ve SQL fonksiyonları | [Mimari](docs/MIMARI.md) |
| Supabase kontrolü, APK teslimi ve sorun giderme | [İşletim rehberi](docs/ISLETIM.md) |
| Kodlama asistanları için çalışma kuralları | [AGENTS.md](AGENTS.md) |

**İlk kontrol** — Mevcut Supabase projesinde altı tablo görüldü. [Salt okunur kontrollerle](docs/ISLETIM.md) öğrenci ve danışman eşleşmelerini doğrula. Yeni proje kurarken aşağıdaki Supabase bağlantısı bölümünü takip et.

## Uygulamada neler var?

- Giriş ekranındaki tek alana okul numarası veya e-posta yazılır. Listeden açılan öğrenci hesapları okul numarasıyla, danışman hesabı e-postayla girer. Geçici şifreyle giren öğrenci önce kendi şifresini belirler. Hesap türü Supabase’den okunur ve uygulama ilgili ekranı açar.
- **Bildirim** sekmesinde öğrenci metin yazar, **Adımı gizle** seçeneğini açabilir ve bildirimini gönderir. Gönderilmemiş metin yalnızca uygulama oturumu sırasında bellekte tutulur.
- **Katalog** açıldığında soldaki **Öneriler** seçilidir. Öğrenci burada yalnızca danışmanının kendisine atadığı videoları görür. Danışman kendi öğrencilerine video atayabilir veya atamayı kaldırabilir. **Hepsi** tüm videoları gösterir ve sınıf, başlık, konu veya konuşmacıya göre filtrelenebilir.
- Videolar YouTube’da açılır. Karttaki **İzledim** seçeneği iki listede de aynı onay simgesini gösterir. Tekrar dokununca işaret kalkar. İzleme bilgisi cihazdaki SecureStore içinde hesaba özel saklanır. YouTube bağlantısını açmak tek başına izleme sayılmaz.
- Öğrenci hesabı ilk kez girdiğinde maskot **Tosbi** sekmeleri ve gizliliği anlatan kısa bir tur açar. Tur, dokununca açılan bilgi metinleriyle biter. İki “okudum, anladım” kutusu işaretlenmeden uygulama başlamaz. Tur **Ayarlar → Tanıtımı yeniden izle** ile tekrar açılır.
- **Ayarlar** sekmesinde Sistem, Açık ve Koyu tema seçilebilir. Supabase bağlıyken öğrenci eski şifresini doğrulayarak yeni şifre belirleyebilir ve oturumunu kapatabilir.

- Danışman gelen kutusunda kendisine yönlendirilen bildirimleri en acilden başlayarak onarlı sayfalarda görebilir. İsterse en yeniye göre sıralar veya türe göre süzer. Aciliyeti ve türü değiştirebilir, **İlgilendim** dediği bildirim en alta iner. Yenile ilk sayfaya döner. Satıra dokununca mesaj ve öğrenci adını gizlemediyse adı, sınıfı, şubesi ve okul numarası açılır. İdareciye gelen kutusu açılmaz.
- Taslak varken çıkış onay ister. Gönderim doğrulanamazsa metni ve gizlilik seçimini değiştirmeden tekrar denemek aynı bildirim kimliğini kullanır. Taslak ve kimlik uygulama kapanınca kaybolur.

## Geliştirme

Node.js 22.13 veya üstü ile:

```sh
npm ci
npm start
npm run typecheck
node --experimental-strip-types --test videos.test.mjs scripts/ogrenciler.test.mjs supabase/functions/rate-report/test.mjs
```

Expo SDK 54 ile uyumlu bir geliştirme ortamı gerekir. Android için `npx expo run:android`, macOS üzerinde iOS için `npx expo run:ios` kullanılabilir.

## Android nightly

`main` dalına yapılan gönderimler ve elle başlatılan **Android Nightly** çalıştırmaları kurulabilir APK üretir. GitHub’da **Actions → Android Nightly → başarılı çalıştırma → Artifacts** bölümündeki ZIP dosyası `okulda-ben-nightly.apk` dosyasını içerir. APK, Metro çalışmadan açılır ve Android test anahtarıyla imzalanır. GitHub Actions çıktısı 14 gün saklanır.

`main` derlemesi başarılı olunca APK, `nightly` sürümündeki eski dosyanın yerine geçer. [Son APK'yı indir](https://github.com/kskeskin09/2204-a-mobil/releases/download/nightly/okulda-ben-nightly.apk). Bağlantı değişmez. Depo herkese açıksa GitHub hesabı istemez, gizliyse yalnızca depoya erişimi olanlarda çalışır.

Video havuzu `videos.ts` içindedir. Yeni video eklerken veritabanındaki video kimliği kısıtını ve `supabase/functions/rate-report/index.ts` içindeki açıklamaları ve videonun uygun olduğu türleri (`videoTypes`) de güncelle.

## Randevu ve günlük

- **Randevularım** sekmesinde öğrenci **Randevu istiyorum** düğmesine basar. Gün veya ders seçilmez. Aynı anda bir açık talep olabilir. Danışman talebi öğrencinin adı, sınıfı ve okul numarasıyla görür ve yüz yüze görüşür.
- Danışman **Görüştüm** düğmesine basıp onaylayınca talep iki tarafta da **Görüşüldü** etiketiyle geçmişe geçer. Öğrenci yeni talep açabilir. Randevu ekranı 20 saniyede, diğer sekmeler 60 saniyede bir ve uygulama ön plana geldiğinde yenilenir. Telefonun sistem bildirimleri kullanılmaz.
- **Bildirim → Duygu günlüğüm** bölümünde öğrenci duygusunu yüzlü bir kaydırıcıyla seçip saatte bir gönderebilir. Süre dolana kadar düğmede yalnızca **Gönderildi** yazar, arayüzde bu sınır veya geri sayım açıklanmaz. Kayıtlar tek tek silinebilir.
- Seçilen duyguyu öğrencinin danışmanı da görür. Günlük notu şimdilik danışmana gösterilmez. Bu özellikten önceki kayıtlar yalnızca öğrenciye görünür.
- **Öğrenciler** sekmesi yalnızca danışmandadır. Liste ad, sınıf veya okul numarasıyla aranır. Her öğrencinin detay sayfasında duygu grafiği, adıyla gönderdiği bildirimler, görüşme talepleri ve önerilen videolar bulunur. Adı gizli bildirimler bu sayfada yer almaz, sayıları da gösterilmez.

## Yerel veritabanı testi

Proje kökünde PowerShell ile çalıştırılır. PGlite geçici bir bellekiçi veritabanı oluşturur. Canlı Supabase hesabına bağlanmaz.

```powershell
npm install --prefix dist/sqltest --ignore-scripts @electric-sql/pglite@0.6.3
Copy-Item supabase/test.mjs dist/sqltest/test.mjs
node dist/sqltest/test.mjs
```

## Supabase bağlantısı

1. Bir Supabase projesi aç ve `supabase/migrations` klasöründeki SQL dosyalarını sırasıyla uygula.
2. Supabase Auth ayarlarında e-posta ve şifre girişini aç. Hesapları panelden oluşturacaksan genel kayıt olmayı kapat. Şifre değişiminde mevcut şifreyi zorunlu kılan ayarı etkinleştir.
3. Danışman hesabını Auth panelinden e-postasıyla oluştur. Auth kimliğini ve `counselor` türünü `public.account_profiles` tablosuna ekle. Öğrencileri [liste aracıyla](docs/ISLETIM.md) ekle. Araç hesabı, türü, danışman atamasını ve öğrenci bilgilerini birlikte kaydeder.
4. Yerel geliştirme için `.env.local` dosyasını oluştur ve şu değerleri doldur. GitHub Actions derlemeleri için aynı iki adı depo değişkenlerine ekle.

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Mobil pakete Supabase'in paylaşılabilir anahtarı eklenir. Yönetici anahtarları ve veritabanı parolaları cihaz uygulaması dışında kalır. Bağlantı değerleri eksikse giriş formu yapılandırma durumunu gösterir.

- Mobil istemci `submit_report` fonksiyonuna metni, ad gizleme seçimini ve rastgele bildirim kimliğini verir. Fonksiyon danışmanı oturumdan bulur. Ad gizleme açıksa `student_id` boş kalır. Aynı gönderim tekrar denenirse ikinci bildirim oluşmaz.
- Danışman yalnızca kendi `counselor_id` değerine sahip bildirimleri okuyabilir. Danışman değiştiğinde eski kayıtlar ilk atandıkları danışmanda kalır.
- Aciliyet ve türü [yapay zekâ](docs/ISLETIM.md) önerir. Yanıt gelmezse bildirim **Değerlendirilmedi** olarak 5'lerin hemen altında görünür.
