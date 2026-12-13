# Okulda Ben

2204-A projesi için Android ve iOS uyumlu öğrenci destek uygulaması prototipi. Expo ve React Native kullanır.

- İlk açılışta e-posta ve şifre ile giriş yapılır. Hesap türü Supabase’den okunur ve uygulama ilgili ekranı açar.
- **Bildirim** sekmesinde öğrenci metin yazar, **Adımı gizle** seçeneğini açabilir ve bildirimini gönderir. Gönderilmemiş metin yalnızca uygulama oturumu sırasında bellekte tutulur.
- **Öneriler** sekmesinde örnek öğrenci atamaları konuya göre gruplanır. **Katalog** aynı örnek YouTube havuzunu 9–12. sınıflara göre gösterir. Videolar YouTube’da açılır.
- **Ayarlar** sekmesinde Sistem, Açık ve Koyu tema seçilebilir. Supabase bağlıyken öğrenci eski şifresini doğrulayarak yeni şifre belirleyebilir ve oturumunu kapatabilir.

## Geliştirme

Node.js 22 ile:

```sh
npm ci
npm start
npm run typecheck
```

Expo SDK 54 ile uyumlu bir geliştirme ortamı gerekir. Android için `npx expo run:android`, macOS üzerinde iOS için `npx expo run:ios` kullanılabilir.

## Android nightly

`main` dalına yapılan gönderimler ve elle başlatılan **Android Nightly** çalıştırmaları kurulabilir APK üretir. GitHub’da **Actions → Android Nightly → başarılı çalıştırma → Artifacts** bölümündeki ZIP dosyası `okulda-ben-nightly.apk` dosyasını içerir. APK, Metro çalışmadan açılır ve Android test anahtarıyla imzalanır. GitHub Actions çıktısı 14 gün saklanır.

Örnek havuz ve öneri atamaları `videos.ts` içinde yer alır.

## Supabase bağlantısı

1. Bir Supabase projesi aç ve `supabase/migrations` klasöründeki SQL dosyalarını sırasıyla uygula.
2. Supabase Auth ayarlarında e-posta ve şifre girişini aç. Hesapları panelden oluşturacaksan genel kayıt olmayı kapat. Şifre değişiminde mevcut şifreyi zorunlu kılan ayarı etkinleştir.
3. Hesapları Auth panelinden oluştur. Her hesabın Auth kimliğini ve türünü `public.account_profiles` tablosuna ekle. Desteklenen türler `student`, `administrator` ve `counselor`. `private.counselor_assignments` tablosunda her öğrenci için bir danışman tanımla.
4. Yerel geliştirme için `.env.local` dosyasını oluştur ve şu değerleri doldur. GitHub Actions derlemeleri için aynı iki adı depo değişkenlerine ekle.

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Mobil pakete Supabase'in paylaşılabilir anahtarı eklenir. Yönetici anahtarları ve veritabanı parolaları cihaz uygulaması dışında kalır. Bağlantı değerleri eksikse giriş formu yapılandırma durumunu gösterir.

- Mobil istemci `submit_report` fonksiyonuna metni, ad gizleme seçimini ve rastgele bildirim kimliğini verir. Fonksiyon danışmanı oturumdan bulur. Ad gizleme açıksa `student_id` boş kalır. Aynı gönderim tekrar denenirse ikinci bildirim oluşmaz.
- Danışman yalnızca kendi `counselor_id` değerine sahip bildirimleri okuyabilir. Danışman değiştiğinde eski kayıtlar ilk atandıkları danışmanda kalır.
- Kategori ve risk alanları yeni kayıtlarda boştur. Bu alanları dolduracak sınıflandırma adımı sonradan bağlanır.
