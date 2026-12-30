# Kurulum kontrolü ve APK teslimi

[Başlangıç](../README.md) · [Mimari](MIMARI.md) · [Kabul testleri](YAPILACAKLAR.md)

## Supabase

**Yeni proje** — [README'deki kurulumla](../README.md) başla. [Migration klasöründeki](../supabase/migrations) SQL dosyalarını dosya adına göre artan sırayla uygula. Önce bildirim tabloları, ardından tekrar gönderme, roller, randevular, öğrenci desteği ve görüşme talepleri gelir.

**Mevcut proje** — SQL Editor'da aşağıdaki iki salt okunur sorguyu ayrı çalıştır. Daha önce uygulanan dosyaları yeniden yürütme. Eksik nesne varsa [şema geçmişiyle](../supabase/migrations) karşılaştır. Bir tablonun bulunması, fonksiyonunun güncel sürümde olduğunu kanıtlamaz.

**22 Aralık 2026 geçişi** — [20261222000000_meetings_moods_students.sql](../supabase/migrations/20261222000000_meetings_moods_students.sql) dosyası eski randevu ve günlük fonksiyonlarını kaldırır. Eski günlük kayıtlarını danışmana kapalı olarak yeni tabloya taşır. SQL uygulanınca eski APK'larda bu iki bölüm çalışmaz. Dosyayı uygula, ardından yeni APK'yı kur. Günü geçmemiş açık istekler yeni listeye taşınır. Eski randevular `private.appointments` tablosunda saklanır ama uygulamada görünmez.

**Yapay zekâ geçişi** — Önce [20261222010000_report_ratings.sql](../supabase/migrations/20261222010000_report_ratings.sql) dosyasını uygula, sonra yeni APK'yı kur. SQL uygulanmadan yeni APK'da gelen kutusu açılmaz. Fonksiyon kurulmazsa uygulama çalışır, bildirimler Değerlendirilmedi kalır.

1. Cloudflare panelinde Workers AI için REST API anahtarı oluştur, Account ID değerini kopyala.
2. Supabase'de Edge Functions → Secrets bölümüne `CLOUDFLARE_ACCOUNT_ID` ve `CLOUDFLARE_AI_TOKEN` ekle. Anahtarı depoya, uygulamaya veya sohbete yazma.
3. Edge Functions bölümünde `rate-report` adlı fonksiyon oluştur, [index.ts](../supabase/functions/rate-report/index.ts) içeriğinin tamamını yapıştırıp yayınla. Fonksiyon adresi `/rate-report` ile bitmeli. Ayrıntılarında Verify JWT seçeneğini kapat. Yeni imza anahtarı kullanan projelerde bu ön kontrol geçerli oturumları da [401 ile reddedebilir](https://supabase.com/docs/guides/troubleshooting/edge-function-401-error-response). Fonksiyon oturumu ve bildirimin sahibini kendisi doğrular.
4. Uydurma bir bildirim gönder. Değerlendirilmedi kalırsa fonksiyonun Logs sekmesine bak. Kayıtlara mesaj metni yazılmaz.

Günlük ücretsiz hak bitince Cloudflare istekleri reddeder ve bildirimler Değerlendirilmedi kalır. Danışman gelen kutusunu açınca eksikler yeniden denenir.

**Öğrenci bilgileri geçişi** — [20261225000000_student_details.sql](../supabase/migrations/20261225000000_student_details.sql) dosyasını uygula. Eski APK çalışmaya devam eder. Okul numarasıyla giriş yeni APK ile gelir.

### Öğrenci hesapları

Gerçek listeyi GitHub'a, sohbete veya proje dosyalarına koyma. `ogrenciler/` klasörü Git dışındadır.

1. Danışman hesabının Auth'ta bulunduğunu ve `account_profiles` türünün `counselor` olduğunu kontrol et.
2. Excel'de ilk satırı `ad soyad`, `sınıf`, `şube`, `okul no` olan bir liste hazırla. Proje klasöründe `ogrenciler/liste.csv` olarak CSV biçiminde kaydet.
3. Supabase'de Settings → API Keys bölümünden secret anahtarı kopyala. Proje klasöründe şu komutu çalıştır, sorunca anahtarı yapıştır.

```sh
node scripts/ogrenciler.mjs ekle ogrenciler/liste.csv danisman@okul.example
```

4. Geçici şifreler `ogrenciler/` içinde yeni bir dosyaya yazılır. Her öğrenciye yalnızca kendi şifresini ver, dağıtınca dosyayı sil. Öğrenci ilk girişte kendi şifresini belirler.

Listeyi düzeltip komutu yeniden çalıştırabilirsin. Var olan öğrencilerin bilgisi ve danışmanı güncellenir, şifresi değişmez. Listeden çıkarılan öğrenci silinmez. Okul numarası değişen öğrenci yeni hesap olarak açılır. Birden fazla danışman varsa her birinin listesini ayrı çalıştır. Şifresini unutan öğrenci için:

```sh
node scripts/ogrenciler.mjs sifre 101
```

**Hesap silme** — Önce [20261225010000_delete_student.sql](../supabase/migrations/20261225010000_delete_student.sql) dosyasını uygula. Bu dosya yeniden çalıştırılabilir.

Öğrenci Ayarlar'daki **Hesabımı sil** düğmesiyle talep gönderir, hesap silinene kadar vazgeçebilir. Talepler için bildirim gelmez, haftada en az iki kez bak:

```sh
node scripts/ogrenciler.mjs talepler
```

Silme talebinden sonra en geç bir hafta içinde, ayrıca proje bitince veya öğrenci okuldan ayrılınca şu komutu çalıştır. Komut önce hesabın kime ait olduğunu ve silinecek kayıtların sayısını gösterir, “Emin misin?” diye sorar. EVET yazılmadan hiçbir şey silinmez. Silme geri alınamaz. Eski deneme hesaplarında numara yerine e-posta yaz.

```sh
node scripts/ogrenciler.mjs sil 101
```

Hesap, bilgiler, adıyla gönderilen bildirimler, duygu kayıtları, notlar, görüşme talepleri ve danışmanın atadığı videolar silinir. Adı gizli bildirimlerin kime ait olduğu kayıtlı değildir, bu yüzden silinemez. Bilgisayarındaki liste dosyasından öğrenciyi ayrıca çıkar, yoksa sonraki `ekle` komutu hesabı yeniden açar.

Supabase aynı internet bağlantısından gelen girişleri varsayılan olarak 5 dakikada 150, aynı anda 30 istekle [sınırlar](https://supabase.com/docs/guides/auth/rate-limits). Okulun Wi-Fi'ında sınıfları sırayla giriş yaptır.

### 1. Fonksiyon ve çağrı yetkileri

```sql
with expected(signature) as (
  values
    ('public.submit_report(text,boolean,uuid)'),
    ('public.meeting_overview()'),
    ('public.request_meeting()'),
    ('public.complete_meeting(uuid)'),
    ('public.mood_log()'),
    ('public.record_mood(uuid,numeric,text)'),
    ('public.delete_mood(uuid)'),
    ('public.student_detail(uuid)'),
    ('public.assigned_videos()'),
    ('public.set_video_assignment(uuid,text,boolean)'),
    ('public.rate_report(uuid,text,integer)'),
    ('public.set_report_handled(uuid,boolean)'),
    ('public.my_details()')
), resolved as (
  select signature, to_regprocedure(signature) as fn from expected
)
select signature, fn is not null as mevcut,
       has_function_privilege('authenticated', fn, 'EXECUTE') as oturumlu,
       has_function_privilege('anon', fn, 'EXECUTE') as anonim
from resolved order by signature;
```

On üç satırın her birinde sırasıyla `true`, `true`, `false` beklenir. Bu kontrol çağırma iznini ölçer. Hesapların birbirinin kayıtlarına erişemediğini ayrıca test et.

### 2. Eksik roller ve atamalar

```sql
select
  count(*) filter (where p.user_id is null) as profilsiz_hesap,
  count(*) filter (where p.role = 'student') as ogrenci,
  count(*) filter (where p.role = 'counselor') as danisman,
  count(*) filter (where p.role = 'student' and c.user_id is null)
    as eksik_veya_gecersiz_atama
from auth.users u
left join public.account_profiles p on p.user_id = u.id
left join private.counselor_assignments a on a.student_id = u.id
left join public.account_profiles c
  on c.user_id = a.counselor_id and c.role = 'counselor';
```

Profil ve atama sorunlarını okulun yetkili hesap listesiyle karşılaştır. Sıfır öğrenci varsa sıfır eksik atama sonucu tek başına anlamlı değildir. Sayılar hangi öğrencinin hangi doğru danışmana ait olduğunu doğrulamaz. Gerçek e-posta listesini GitHub'a ekleme.

## GitHub ve Android

[Android Nightly](../.github/workflows/android-nightly.yml) adıyla çalışan süreç, `main` dalına gönderim veya elle başlatmayla tetiklenir. Takvimli çalışma tanımlı değildir. Aynı dalda yeni bir gönderim önceki çalışmayı iptal edebilir.

1. [Yerel testleri](../README.md) çalıştır. `git status -sb` ve `git diff --check` ile değişiklikleri incele. Yalnız ilgili dosyaları seçip commit et.
2. `main` dalındaysan ve uzak geçmişle uyumluysa `git push origin main` çalıştır. GitHub Actions depo değişkenlerinde README'deki iki paylaşılabilir bağlantı değeri bulunmalı. Değer değişirse yeniden derle.
3. [Actions](https://github.com/kskeskin09/2204-a-mobil/actions/workflows/android-nightly.yml) üzerinden commit'i eşleştir. GitHub CLI kurulu ve oturum açıksa aşağıdaki PowerShell komutlarıyla çalışmayı izle. Liste boşsa tetikleme kaydının gelmesini bekle.

```powershell
$sha = git rev-parse HEAD
gh run list --workflow android-nightly.yml --commit $sha --json databaseId,status,conclusion,url
```

Listeden doğru çalışma numarasını seç. Burada istenen değer `databaseId` alanıdır.

```powershell
$runId = Read-Host 'GitHub databaseId'
gh run watch $runId --interval 30 --exit-status
if ($LASTEXITCODE -eq 0) {
  gh run download $runId --pattern 'okulda-ben-nightly-*' --dir "dist/apk-$runId"
  Get-ChildItem "dist/apk-$runId" -Recurse -Filter *.apk
}
```

İş akışı Node 22, JDK 17, Expo prebuild ve Gradle assembleRelease kullanır. Çıktı test anahtarıyla imzalı `okulda-ben-nightly.apk` dosyasıdır. GitHub 14 gün saklar. `main` derlemelerinde aynı dosya [sabit indirme bağlantısına](https://github.com/kskeskin09/2204-a-mobil/releases/download/nightly/okulda-ben-nightly.apk) da konur. Çalışma bağlantısını ve yerel APK yolunu teslim et. `expo export` çıktısı tek başına telefona kurulamaz.

## Sorun giderme

| Belirti | İlk kontrol |
| --- | --- |
| Giriş bağlantısı yapılandırılmadı | Yerel Expo için .env.local, APK için derleme sırasında kullanılan GitHub değişkenleri |
| Hesap türü bulunamadı | Auth kimliği ve public.account_profiles eşleşmesi |
| Danışman atanmadı | Atama tablosu, öğrenci ve danışman rollerinin geçerliliği |
| Randevu, öneri veya günlük yüklenmedi | RPC kontrolü, ağ ve APK'nın doğru Supabase projesine bağlı olması |
| Öneriler boş | Danışmanın doğru öğrenciye video ataması, ardından Yenile |
| Yeni APK eski sürümle karışıyor | Sürüm adına ek olarak commit ile çalışma numarası. Yerel android klasörü eski ayarlar taşıyabilir. |
| Derleme başarısız | Actions içindeki ilk başarısız adım ve hata satırları. Kişisel verileri veya gizli değerleri paylaşma. |

Canlı SQL değişiklikleri ile mobil dağıtım birbirinden bağımsızdır. Eski APK'ya dönmek veritabanını geri almaz. Şema değişikliği öncesi yedek ve geri dönüş planını kontrol et.
