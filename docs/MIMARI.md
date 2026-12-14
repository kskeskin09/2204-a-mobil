# Uygulama ve veri akışı

[Başlangıç](../README.md) · [Kararlar](HAFIZA.md) · [Kurulum ve işletim](ISLETIM.md)

Expo SDK 54, React Native 0.81, React 19, TypeScript ve Supabase kullanılır. Bağımlılıklar [package.json](../package.json) ve [kilit dosyasında](../package-lock.json) kayıtlıdır. Mobil istemci Supabase Auth, PostgREST ve PostgreSQL fonksiyonlarına doğrudan bağlanır. Depoda ayrı bir uygulama sunucusu yoktur.

## Nerede değişiklik yapmalı?

| Dosya | Sorumluluk |
| --- | --- |
| [App.tsx](../App.tsx) | Oturum, profil yönlendirme, tema, menü, öğrenci bildirimi, katalog filtreleri ve izleme işaretleri |
| [AccountForm.tsx](../AccountForm.tsx) | E-posta ve şifre girişi, şifre güncelleme, taslak varken çıkış onayı |
| [supabaseClient.ts](../supabaseClient.ts) | İstemci yapılandırması, SecureStore oturumu, oturum kilidi |
| [CounselorInbox.tsx](../CounselorInbox.tsx) | Danışmanın onarlı sayfaları, kart açma ve arka planda kapatma |
| [Appointments.tsx](../Appointments.tsx) | Randevu sorguları, haftalık seçim, istek ve kararlar, uyarılar, kart tarihleri |
| [StudentSupport.tsx](../StudentSupport.tsx) | Günlük ve öneri ekranları, öğrenci seçme ve video atama. Bazı ortak stiller Appointments dosyasından gelir. |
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
| AsyncStorage | Cihazdaki tema tercihi |
| SecureStore | Auth oturumu ve hesap başına izleme işaretleri. İzleme bilgisi diğer cihazlara eşitlenmez. |
| Supabase | Profiller, atamalar, bildirimler, randevular ve haftalık kayıtlar. Günlük erişimi uygulama rollerinde öğrenciyle sınırlıdır. Bu, veritabanı yöneticilerinden gizleyen uçtan uca şifreleme anlamına gelmez. |

## Veritabanı sözleşmeleri

| Tablo | Erişim ve davranış |
| --- | --- |
| `public.account_profiles` | Auth kullanıcı kimliği ve rol. Kullanıcı kendi profilini okur. |
| `private.counselor_assignments` | Öğrenci başına tek danışman. Danışman değişikliği eski bildirimleri taşımaz. |
| `public.reports` | Öğrenci `submit_report(p_message, p_hide_name, p_report_id)` ile gönderir. Danışman yalnızca kendisine yönlendirilen kayıtları RLS üzerinden okur. |
| `private.appointments` | `appointment_overview(p_week)`, `request_appointment(p_day, p_lesson)`, `appointment_action(p_id, p_action)` |
| `private.weekly_journal` | `weekly_diary(p_action, p_mood, p_note)` ile listeleme, geçerli haftayı kaydetme veya silme. Pazartesi başlangıçlı hafta, 1–5 seçenek ve en çok 500 karakter. |
| `private.video_assignments` | `assigned_videos()` ile yetkili liste, `set_video_assignment(p_student, p_video, p_enabled)` ile ekleme ve kaldırma. Öğrenci ve danışman güncel atamayla eşleşmeli. |

**Bildirim** — 1–2000 karakter, salt boşluk kabul edilmez. Değişmeden yeniden gönderilen taslak aynı UUID'yi kullanır. Yeni kimlik oluşursa tekilleştirme garantisi o denemeye taşınmaz. Gizli gönderimde `student_id` boş kalır. Kategori ve risk alanları otomatik doldurulmuyor.

**Randevu** — Veritabanında gün hesabı `Europe/Istanbul` ile yapılır. Ders saatleri bulunmadığından bugünün dersleri gün boyunca seçilebilir. Resmî tatil takvimi yoktur.

| İşlem | Sonuç |
| --- | --- |
| Öğrenci talebi | `pending`. Öğrenci aynı tarihe ikinci bekleyen veya onaylı kayıt ekleyemez. |
| Danışman `approve` | `approved`. Aynı danışman ve gündeki diğer bekleyenler `declined` olur. |
| Danışman `decline` | Bekleyen istek `declined` olur. |
| Danışman `cancel` | Onaylı randevu `cancelled` olur. Gün yeniden açılır. Diğer eski istekler otomatik canlanmaz. |
| Öğrenci `read` | İlgili iptal veya ret uyarısının okunmamış işareti kalkar. |
| Tarih geçişi | Geçmiş onaylı kayıtta arayüz Bitti gösterir. Veritabanında ayrı bir katılım veya bitti durumu yoktur. Geçmiş bekleyenler aktif listeden çıkar. |

Danışman ve gün için işlem kilidi ile kısmi benzersiz indeks çifte onayı önler. Ekran seçimini tek güvence olarak kullanma. Video eklerken katalog kimliği ile SQL tarafındaki izinli kimlikleri birlikte güncelle. Yeni SQL değişikliğini ayrı migration olarak ekle.
