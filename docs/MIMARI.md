# Uygulama ve veri akışı

[Başlangıç](../README.md) · [Kararlar](HAFIZA.md) · [Kurulum ve işletim](ISLETIM.md)

Expo SDK 54, React Native 0.81, React 19, TypeScript ve Supabase kullanılır. Bağımlılıklar [package.json](../package.json) ve [kilit dosyasında](../package-lock.json) kayıtlıdır. Mobil istemci Supabase Auth, PostgREST ve PostgreSQL fonksiyonlarına doğrudan bağlanır. Depoda ayrı bir uygulama sunucusu yoktur.

## Nerede değişiklik yapmalı?

| Dosya | Sorumluluk |
| --- | --- |
| [App.tsx](../App.tsx) | Oturum, profil yönlendirme, tema, menü, öğrenci bildirimi, katalog filtreleri ve izleme işaretleri |
| [AccountForm.tsx](../AccountForm.tsx) | Okul numarası veya e-postayla giriş, ilk girişte şifre belirleme, şifre güncelleme, taslak varken çıkış onayı |
| [studentInfo.ts](../studentInfo.ts) | Sınıf ve okul numarası gösterimi, okul numarasının Auth adresine çevrilmesi |
| [ogrenciler.mjs](../scripts/ogrenciler.mjs) | Listeden hesap açma, bilgi güncelleme, şifre sıfırlama ve hesap silme. Bilgisayarda secret anahtarla çalışır |
| [supabaseClient.ts](../supabaseClient.ts) | İstemci yapılandırması, SecureStore oturumu, oturum kilidi |
| [CounselorInbox.tsx](../CounselorInbox.tsx) | Danışmanın aciliyete göre sıralı onarlı sayfaları, tür ve aciliyet düzeltme, İlgilendim |
| [reportTypes.ts](../reportTypes.ts) | Olay türleri ve Tosbi'nin her türde ne yapacağı |
| [TosbiHelp.tsx](../TosbiHelp.tsx) | Bildirimden sonra Tosbi'nin video, danışman veya acil yardım ekranı |
| [rate-report](../supabase/functions/rate-report/index.ts) | Bildirim metnini Cloudflare Workers AI'a soran Supabase Edge Function |
| [Appointments.tsx](../Appointments.tsx) | Görüşme talebi, Görüştüm onayı, geçmiş ve ortak kart stilleri |
| [Mood.tsx](../Mood.tsx) | Kaydırıcıyla değişen yüz ve duygu grafiği. Yüzün biçimi [moodShape.ts](../moodShape.ts) içindeki sürekli fonksiyonlardan gelir |
| [Students.tsx](../Students.tsx) | Danışmanın öğrenci listesi, öğrenci detay sayfası ve öğrencinin Ayarlar'daki bilgi kartı ve silme talebi |
| [StudentSupport.tsx](../StudentSupport.tsx) | Günlük ve öneri ekranları, öğrenci seçme ve video atama. Bazı ortak stiller Appointments dosyasından gelir. |
| [StudentTour.tsx](../StudentTour.tsx) | Öğrencinin ilk girişinde Tosbi'nin anlattığı tanıtım turu ve sonundaki bilgi metinleri ile okudum kutuları. Metinler [infoTexts.ts](../infoTexts.ts), görseller [assets/tosbi](../assets/tosbi) içinde. |
| [videos.ts](../videos.ts) | Statik YouTube havuzu, sınıflar, konular, Türkçe arama |
| [theme.ts](../theme.ts) ve [useKeyboardScroll.ts](../useKeyboardScroll.ts) | Renk paletleri ve klavye açıkken kaydırma |
| [app.json](../app.json) ve [assets](../assets) | Uygulama kimliği, sürüm, simgeler, Expo ayarları |
| [SQL geçmişi](../supabase/migrations) | Tablolar, kısıtlar, satır düzeyinde güvenlik (RLS) ve çağrılabilir fonksiyonlar (RPC) |

## Oturum ve veri sınırları

1. Expo yapılandırmasındaki URL ve paylaşılabilir anahtarla istemci kurulur. Eksik yapılandırmada giriş ekranı uyarı verir.
2. Auth oturumu değiştiğinde kullanıcının kendi `public.account_profiles` satırı okunur. Hesap türü atanmadıysa uygulama rol seçtirmez.
3. `student` ve `counselor` farklı içerikle aynı menü bileşenini kullanır. `administrator` için şu an şifre ve çıkış ekranı vardır. Yönetim paneli yoktur.
4. Veritabanı rol ve kayıt sahipliğini denetler. `private` şemasını mobil istemciye açma. Yetkili SQL işlemleri için `security definer` fonksiyonlarında sabit arama yolu ve açık şema adları kullanılır.

| Saklama yeri | Veri ve kapsam |
| --- | --- |
| Bellek | Gönderilmemiş bildirim ve yeniden deneme kimliği. Uygulama kapandığında kaybolabilir. |
| AsyncStorage | Cihazdaki tema tercihi ve hesap başına bilgi metni sürümü ve okuma zamanının yedeği |
| Auth kullanıcı bilgisi | `temporary_password` (ilk girişte şifre değiştirme), `student_tour_seen` ve `student_info_read` (metin sürümü, zaman). Kullanıcı değiştirebilir, yetki kararında veya kesin kanıt olarak kullanma. |
| SecureStore | Auth oturumu ve hesap başına izleme işaretleri. İzleme bilgisi diğer cihazlara eşitlenmez. |
| Supabase | Profiller, atamalar, bildirimler, randevular ve duygu kayıtları. Günlük notu uygulama rollerinde öğrenciyle sınırlıdır. Paylaşılan duygu seçimini güncel danışman da okur. Bu, veritabanı yöneticilerinden gizleyen uçtan uca şifreleme anlamına gelmez. |

## Veritabanı sözleşmeleri

| Tablo | Erişim ve davranış |
| --- | --- |
| `public.account_profiles` | Auth kullanıcı kimliği ve rol. Kullanıcı kendi profilini okur. |
| `private.counselor_assignments` | Öğrenci başına tek danışman. Danışman değişikliği eski bildirimleri taşımaz. |
| `private.student_details` | Ad soyad, sınıf, şube ve okul numarası. Öğrenci `my_details()` ile kendisininkini, güncel danışman `assigned_videos()` ve `meeting_overview()` ile öğrencilerininkini görür. |
| `private.deletion_requests` | `deletion_request(p_wanted)` ile öğrencinin silme talebi. Hesabı silmez, listeyi yalnızca `ogrenciler.mjs talepler` okur. |
| `public.reports` | Öğrenci `submit_report(p_message, p_hide_name, p_report_id)` ile gönderir. Danışman yalnızca kendisine yönlendirilen kayıtları RLS üzerinden okur. |
| `private.meeting_requests` | `meeting_overview()`, `request_meeting()`, `complete_meeting(p_id)`. Öğrenci başına tek açık talep. |
| `private.appointments` | Önceki gün ve ders seçmeli sürümün kaydı. Uygulama artık okumaz ve yazmaz. |
| `private.mood_entries` | `mood_log()`, `record_mood(p_id, p_mood, p_note)`, `delete_mood(p_id)`. Saatte bir kayıt, 1–5 arası ondalıklı duygu ve en çok 500 karakter. `shared` değeri `false` olanlar danışmana açılmaz. Son kayıt silinirse yeniden gönderilebilir. |
| `private.video_assignments` | `assigned_videos()` ile yetkili liste, `set_video_assignment(p_student, p_video, p_enabled)` ile ekleme ve kaldırma. Öğrenci ve danışman güncel atamayla eşleşmeli. |

**Bildirim** — 1–2000 karakter, salt boşluk kabul edilmez. Değişmeden yeniden gönderilen taslak aynı UUID'yi kullanır. Yeni kimlik oluşursa tekilleştirme garantisi o denemeye taşınmaz. Gizli gönderimde `student_id` boş kalır.

**Öğrenci girişi** — Supabase Auth e-posta ister. Uygulama okul numarasını `numara@ogrenci.okulda-ben.invalid` adresine çevirir. Bu adrese posta gitmez. Şifreyi Supabase Auth hash olarak saklar, uygulama tablolarına şifre yazılmaz. `account_by_email`, `save_student`, `open_deletion_requests`, `student_summary` ve `delete_student_records` yalnızca secret anahtarla çağrılır.

**Değerlendirme** — Gönderimden sonra uygulama `rate-report` fonksiyonuna yalnızca bildirim kimliğini verir. Fonksiyon metni adsız olarak Cloudflare'e sorar, `save_ai_rating` ile yalnızca boş alanları doldurur. Danışman `rate_report` ile değiştirir, `set_report_handled` ile kapatır. `priority` sütunu sırayı belirler. Açık intihar ve kendine zarar verme ifadeleri yapay zekâ yanıt vermese de acil sayılır. Bu ifade listesi her durumu yakalamaz.

**Tosbi'nin video önerileri** — İzlenmemiş ve listede olmayan uygun video her türde Önerilenler'e eklenir. Liste yalnızca telefonda tutulur. Veritabanına yazılırsa adı gizli bir bildirimi gönderen kişiyi ele verebilir. Olay türleri `reportTypes.ts`, fonksiyon ve SQL kısıtında aynı olmalıdır, test bunu karşılaştırır.

**Görüşme talebi** — Açık talepte `met_at` boştur. Danışman onaylayınca dolar ve kayıt geçmişe geçer. Tekrarlanan istek veya onay ikinci kayıt oluşturmaz. Danışman değişirse açık talep eski danışmanda görünmez. Öğrenci yeniden isteyince yeni danışmanına geçer.

**Öğrenci detayı** — `student_detail(p_student)` yalnızca güncel danışmana açıktır. Bildirimleri `student_id` ile seçer, bu nedenle adı gizli kayıtlar gelmez. Bunların sayısını veya tarihini de ekleme, gönderen kişiyi ele verebilir. Günlük notu ve paylaşılmamış duygu kayıtları da dönmez. Yeni danışman öğrencinin önceki paylaşılan duygularını görür, eski danışmana gönderilen bildirimleri görmez.

Video eklerken katalog kimliği ile SQL tarafındaki izinli kimlikleri birlikte güncelle. Yeni SQL değişikliğini ayrı migration olarak ekle.
