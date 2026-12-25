/**
 * Information texts for students. The school should check them before real students use the app. Keep
 * them true to supabase/migrations and to what is sent to the AI.
 * Change the version when a text changes, so that every student is shown the new one.
 */
export const infoVersion = '2026-12-25.7';

export type InfoText = {
  id: string;
  icon: 'file-text' | 'eye' | 'cpu' | 'life-buoy';
  title: string;
  sections: readonly { heading: string; body: string }[];
};

export const infoTexts: readonly InfoText[] = [
  {
    id: 'kvkk',
    icon: 'file-text',
    title: 'KVKK aydınlatma metni',
    sections: [
      {
        heading: 'Verilerinden kim sorumlu?',
        body: 'Bu uygulama, TÜBİTAK 2204-A Lise Öğrencileri Araştırma Projeleri Yarışması kapsamında prototip olarak geliştirildi. Bir kurum uygulamayı resmî olarak kullanmaya başlarsa veri sorumlusunu o kurum belirler ve iletişim bilgileri seninle paylaşılır.',
      },
      {
        heading: 'Neleri kaydediyoruz?',
        body: 'Adını soyadını, sınıfını, şubeni, okul numaranı, danışmanına yazdığın mesajları, duygu kayıtlarını ve notlarını, randevu isteklerini, danışmanının sana önerdiği videoları ve bu metinleri ne zaman okuduğunu. Şifreni kimsenin okuyamayacağı biçimde saklarız. Adını, sınıfını, şubeni ve numaranı okul ekler. Diğerlerini sen uygulamayı kullandıkça elektronik olarak alırız.',
      },
      {
        heading: 'Neden?',
        body: 'Bilgilerini hesabına girebilesin, danışmanın seni tanıyıp sana destek olabilsin ve acil mesajları önce görebilsin diye kullanırız.',
      },
      { heading: 'İzin', body: 'Bilgilerini senin ve velinin izniyle kullanırız.' },
      {
        heading: 'Başka kime gidiyor?',
        body: "Kayıtların Supabase adlı hizmette saklanır. Sunucu Almanya'dadır. Danışmanına yazdığın mesajın metni, yapay zekâ için ABD'deki Cloudflare şirketine gönderilir.",
      },
      {
        heading: 'Ne kadar saklanıyor?',
        body: "Hesabın açık olduğu sürece. Silinmesini Ayarlar'dan isteyebilirsin. Hesabını ve adınla gönderdiğin kayıtları en geç bir hafta içinde sileriz. Proje bittiğinde veya okuldan ayrıldığında da hesabın silinir. Adını gizleyerek gönderdiğin mesajların kime ait olduğunu bilmediğimiz için onları bulup silemeyiz.",
      },
      {
        heading: 'Hakların',
        body: "Hangi verilerinin tutulduğunu ve kime aktarıldığını sorabilir, yanlışsa düzeltilmesini, şartları varsa silinmesini isteyebilirsin. Yalnızca otomatik değerlendirmeyle aleyhine çıkan bir sonuca itiraz edebilir, zarar görürsen giderilmesini isteyebilirsin. Bu haklar Kişisel Verilerin Korunması Kanunu'nun 11. maddesinde yazar. Velin de senin adına başvurabilir.",
      },
    ],
  },
  {
    id: 'access',
    icon: 'eye',
    title: 'Kimler görebilir?',
    sections: [
      {
        heading: 'Psikolojik danışmanın',
        body: 'Adını, sınıfını, şubeni ve okul numaranı, ona yazdığın mesajları, randevu isteklerini ve duygu kayıtlarını görür.',
      },
      {
        heading: 'Adını gizlersen',
        body: 'Danışmanın mesajın kimden geldiğini görmez. Yine de yazdıkların seni belli edebilir.',
      },
      {
        heading: 'Diğer kişiler',
        body: 'Öğretmenlerin, okul idaresi ve diğer öğrenciler uygulamada bunları göremez. Sistemin bakımını yapan yetkili kişi kayıtlara teknik olarak erişebilir.',
      },
      {
        heading: 'Güvenliğin için',
        body: 'Sen ya da bir başkası tehlikedeyse danışmanın yardım için başkalarına haber verebilir.',
      },
    ],
  },
  {
    id: 'ai',
    icon: 'cpu',
    title: 'Yapay zekâ ne yapıyor?',
    sections: [
      {
        heading: 'Neyi okur?',
        body: 'Yalnızca danışmanına yazdığın mesajın metnini. Adın, diğer bilgilerin, duygu kayıtların, notların ve randevu isteklerin gönderilmez.',
      },
      {
        heading: 'Ne için?',
        body: 'Danışmanına mesajın ne kadar acil olduğunu ve konusunu önerir. Sana da uygulamadaki videolardan birini önerebilir.',
      },
      {
        heading: 'Kararı kim verir?',
        body: 'Danışmanın. Yapay zekâ yanılabilir, bu yüzden danışmanın bütün mesajları kendisi de görür.',
      },
    ],
  },
  {
    id: 'emergency',
    icon: 'life-buoy',
    title: 'Acil bir durumda',
    sections: [
      {
        heading: 'Yanıt bekleme',
        body: "Mesajlar hemen okunmayabilir. Sen ya da bir başkası tehlikedeyse güvendiğin bir yetişkine söyle veya 112'yi ara.",
      },
      {
        heading: 'Uygulamanın sınırı',
        body: 'Okulda Ben danışmanına ulaşmanı kolaylaştırır. Tanı koymaz, tedavi yerine geçmez.',
      },
    ],
  },
];

/** Reading confirmations, not consent. KVKK asks for "okudum, anladım" here instead of "onaylıyorum". */
export const infoChecks = [
  'KVKK aydınlatma metnini okudum, anladım.',
  'Diğer bilgi metinlerini okudum, anladım.',
] as const;
