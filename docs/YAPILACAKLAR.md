# İş listesi ve kabul testleri

[Başlangıç](../README.md) · [Durum](HAFIZA.md) · [Kontrol sorguları](ISLETIM.md)

14 Aralık 2026 itibarıyla aşağıdaki açık kutular henüz doğrulanmamış işleri gösterir. Bir maddeyi kapatırken tarih, ortam ve kişisel bilgi içermeyen sonucu ekle.

## Önce doğrula

- [ ] **Canlı kurulum.** İşletim rehberindeki sorgularda on RPC bulunuyor, oturumlu rol çağırabiliyor, anonim rol çağıramıyor. Eksik veya hatalı öğrenci atama sayısı sıfır. Tablo kontrolü daha önce geçti.
- [ ] **Cihazda test.** Test ortamında iki öğrenci (A, B), ortak danışman (C), farklı danışman (D) ve bir idareci kullan. Aşağıdaki akışları gerçek öğrenci verisi olmadan tamamla.
- [ ] **Gerçek kullanıma geçmeden önce.** Okulla veri saklama ve silme sürelerini, kimlerin erişeceğini, danışman değişimini ve acil durumlarda izlenecek yolu netleştir. Hesap silme kararı 25 Aralık 2026'da verildi: talepten sonra en geç bir hafta, ayrıca proje bitince veya öğrenci okuldan ayrılınca.

- [ ] **KVKK metinleri.** [infoTexts.ts](../infoTexts.ts) içindeki metni okul onaylasın. Uygulama bir kurumda resmî olarak kullanılırsa veri sorumlusunu ve iletişim bilgisini ekle. Metin değişince `infoVersion` değerini de değiştir.
- [ ] **2204-A izinleri.** [2026-2027 çağrı metninin](https://tubitak.gov.tr/sites/default/files/2026-09/Ek-1b_2204_A_cagri_metni_2026-2027_17.08.2026_onaya_sunulan_v2.pdf) 4.2.7 ve 4.2.8 maddelerindeki MEB araştırma uygulama izni, gönüllü katılım formu ve veli onam formu gereklerini betadan önce danışman öğretmenle netleştir.
- [ ] **Veli izni.** Metin bilgilerin öğrencinin ve velisinin izniyle kullanıldığını söyler. Uygulamadaki işaret bu izin yerine geçmez. İmzalı veli onayı ve öğrenci izni hesap açılmadan önce uygulama dışında alınsın.

## Cihazda kabul senaryoları

| Kontrol | Beklenen sonuç |
| --- | --- |
| A gizli, B kimlikli örnek mesaj yollar. | C iki mesajı görür. Yalnızca B'nin adı, sınıfı, şubesi ve okul numarası görünür. D ve idareci bu mesajlara erişemez. |
| A aynı mesajı bağlantı kesintisinden sonra değiştirmeden tekrar gönderir. | C tek kayıt görür. Taslak varken çıkış onay ister. |
| A ve B Randevu istiyorum der. | C iki talebi görür, D görmez. A'nın düğmesi yerine iletildi bilgisi gelir. |
| C, A için Görüştüm der, önce Hayır sonra Evet seçer. | Hayır hiçbir şeyi değiştirmez. Evet talebi iki tarafta da geçmişe taşır. A yeniden isteyebilir. |
| A duygusunu gönderir, sonra kaydı siler. | Yüz kaydırıcıyla akıcı değişir. Düğme bir saat boyunca Gönderildi olarak kalır. Silinen kayıt grafikten çıkar. C grafikte duyguyu görür, notu göremez. B, D ve idareci hiçbirini göremez. |
| C, A'nın detay sayfasını açar. | Yalnızca A'nın adıyla gönderdikleri görünür. A'nın gizli mesajına dair bir iz yoktur. |
| C yalnız A'ya video atar, ardından kaldırır. | A'nın Öneriler listesi yenilemeyle değişir. B'nin listesi etkilenmez. Hepsi genel havuzu korur. |
| A İzledim işaretler, hesap değiştirir ve geri döner. | İşaret A'nın iki listesinde kalır, B'ye taşınmaz. YouTube'u açmak işaret koymaz. |
| Turu eski sürümde görmüş öğrenci yeni sürüme geçer. | Yalnızca bilgi metinleri adımı çıkar. İki kutu işaretlenmeden uygulama açılmaz. |
| A ilk kez girer, turu bitirir, çıkıp başka bir cihazda yeniden girer. | Tosbi yalnızca ilk girişte çıkar. Ayarlar'daki Tanıtımı yeniden izle turu tekrar açar. Danışman ve idareci turu görmez. |
| A sınav kaygısı, zorbalık ve istismar içeren üç uydurma bildirim gönderir. | Tosbi sırasıyla video önerir, danışmana yönlendirir, 112 ve Alo 183'ü gösterir. C'de en acil olan en üsttedir. |
| C aciliyeti değiştirir ve İlgilendim der. | Sıra yenilemeyle değişir, ilgilenilen bildirim en alta iner. |
| Yeni öğrenci okul numarası ve geçici şifreyle girer. | Önce kendi şifresini belirler, sonra Tosbi turu açılır. Ayarlar'da kendi bilgilerini görür. Danışman e-postasıyla girer. |
| A Hesabımı sil der, önce Vazgeç sonra Evet, sil seçer, ardından talebi geri çeker. | Talep yalnızca Evet, sil ile oluşur ve `talepler` listesinde görünür. Geri çekilince listeden çıkar. A bu sürede uygulamayı kullanır. |
| Uydurma bir deneme öğrencisi `sil` komutuyla silinir. | Öğrenci artık giremez. C'nin listesinde, gelen kutusunda ve randevularında adıyla gönderdikleri kalmaz. Adı gizli bildirim kalır. |
| Küçük ekran, büyük yazı, koyu tema, klavye ve hızlı sekme geçişlerini dene. | Alanlar erişilebilir, vurgu simge ve etiketi birlikte kapsar, Katalog tekrar Öneriler ile açılır. |

## Teknik takip önerileri

- [ ] GitHub Actions'a [katalog](../videos.test.mjs) ve [yerel SQL](../supabase/test.mjs) testlerini ekle. Mevcut iş akışı yalnızca tip kontrolü ve Android derlemesini çalıştırır.
- [ ] SQL testlerine bildirim RLS, tekrar gönderme, öğrenci ataması değişikliği ve eşzamanlı onay denemelerini ekle. Mevcut testte istekler sıralıdır.
- [ ] Nightly #4'te görülen eski Actions sürümü uyarılarını incele. Güncellemenin ardından APK'yı yeniden doğrula.
- [ ] Android dışında güncel iOS cihaz testi yap. Üretim dağıtımından önce kalıcı imzalama ve sürüm artırma süreci belirle.

## Henüz kararlaştırılmamış fikirler

Anonim bildirim takibi, danışmanın bildirim durumunu güncellemesi, okul tatil takvimi, sistem bildirimleri ve kimliksiz toplu istatistikler değerlendirmeye açık. Bunlar mevcut sürümün özellikleri veya onaylanmış geliştirme görevleri değildir.
