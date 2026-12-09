# Yanında

2204-A projesi için Android ve iOS uyumlu öğrenci destek uygulaması prototipi. Expo ve React Native kullanır.

- **Bildirim** sekmesinde öğrenci metin yazar, **Adımı gizle** seçeneğini açabilir ve demo gönderimini deneyebilir. Metin uygulama oturumu sırasında bellekte tutulur. Sunucuya gönderilmez ve cihaza kaydedilmez.
- **Öneriler** sekmesinde örnek öğrenci atamaları konuya göre gruplanır. **Katalog** aynı örnek YouTube havuzunu 9–12. sınıflara göre gösterir. Videolar YouTube’da açılır.
- **Ayarlar** sekmesinde Sistem, Açık ve Koyu tema seçilebilir. Yalnızca tema tercihi cihazda saklanır.

## Geliştirme

Node.js 22 ile:

```sh
npm ci
npm start
npm run typecheck
```

Expo SDK 54 ile uyumlu bir geliştirme ortamı gerekir. Android için `npx expo run:android`, macOS üzerinde iOS için `npx expo run:ios` kullanılabilir.

## Android nightly

`main` dalına yapılan gönderimler ve elle başlatılan **Android Nightly** çalıştırmaları kurulabilir APK üretir. GitHub’da **Actions → Android Nightly → başarılı çalıştırma → Artifacts** bölümündeki ZIP dosyası `yaninda-nightly.apk` dosyasını içerir. APK, Metro çalışmadan açılır ve Android test anahtarıyla imzalanır. GitHub Actions çıktısı 14 gün saklanır.

Örnek havuz ve öneri atamaları `videos.ts` içinde yer alır. Demo, kullanıcı hesabı veya danışman paneli gerektirmez.
