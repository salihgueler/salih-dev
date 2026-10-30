/**
 * The talk in Turkish (talk-live feature): every slide's on-screen text and
 * the speaker notes, in the same order and with the same steps as slides.ts.
 *
 * Only words live here. The structure (drawings, check-ins, links, numbers of
 * steps) comes from the English slides; `slidesFor("tr")` in slides.ts lays
 * these texts over it and stops the build if one is missing or extra.
 *
 * Draft for Salih's review.
 */

export type StepText = Readonly<{
  title?: string;
  byline?: string;
  caption?: string;
  photoSlot?: string;
  qrLabel?: string;
  figure?: string;
  line?: string;
  source?: string;
  ask?: string;
  text?: string;
}>;

export type SlideText = Readonly<{
  act: string;
  name: string;
  steps: readonly StepText[];
  notes: readonly string[];
}>;

const CHECKIN: StepText = {};

export const TR_TITLE = "Eğitmenler bıraktığında geliştiricilere kim öğretecek?";

export const TR_SLIDES: readonly SlideText[] = [
  {
    act: "Açılış",
    name: "Başlık",
    steps: [{ title: TR_TITLE, byline: "Salih Güler, Senior Developer Advocate, AWS" }],
    notes: ["Henüz QR kod yok. Gözler yukarıda, telefonlar cepte.", "Sahnenin ortasına yürü ve salonun sakinleşmesini bekle."],
  },
  {
    act: "Açılış",
    name: "Önce bir soru",
    steps: [{ caption: "Bu yıl hiç yapay zekânın işinizi anlamsızlaştırdığını düşündünüz mü?" }],
    notes: [
      "El kaldırmalarını iste. Önce sen kaldır ve elini indirme.",
      "Gördüğünü söyle: \"Çoğunuz.\"",
      "\"Bu hissi aklınızda tutun. Bugün size dört kez nasıl hissettiğinizi soracağım ve bunu değiştirebilecek miyiz, görmek istiyorum.\"",
    ],
  },
  {
    act: "Açılış",
    name: "Nabız yoklaması 1",
    steps: [CHECKIN],
    notes: [
      "60 saniye ver. İnsanlar yeni katıldığı için en yavaş yoklama bu.",
      "Sonucu yüksek sesle oku ve dürüstçe tepki ver.",
      "\"Endişeli yüzlerden birini seçtiyseniz sorun değil. Ben de aynısını yaşadım. Bundan korkmanız normal. Böyle kalmak zorunda değilsiniz.\"",
      "Tepkiler konuşma boyunca açık: \"Bir şey aklınıza yatarsa ya da sizi kızdırırsa bir çizime dokunun.\"",
    ],
  },
  {
    act: "1. Gürültü",
    name: "Tokyo, 2022",
    steps: [{ caption: "Tokyo, 2022", photoSlot: "Tokyo fotoğrafı: Salih sonra ekleyecek" }],
    notes: [
      "Tokyo'da bir developer relations konferansı. GitHub'dan biri Copilot'un otomatik tamamlamasını gösterdi, sonra \"Hello World\"ü Japoncaya çevirmesini isteyen bir yorum yazdı.",
      "Tepkin: \"Vay canına, bu inanılmaz.\" Heyecanla başla.",
      "Copilot 21 Haziran 2022'de herkese açıldı (GitHub blog).",
      "Geçiş: \"Sonra bunun öğretenleri nasıl etkilediğini gördüm.\"",
    ],
  },
  {
    act: "1. Gürültü",
    name: "Şüphe",
    steps: [{ caption: "\"Yapay zekâ bunu üç saniyede yapabiliyorken ben neden anlatıyorum?\"" }],
    notes: [
      "Eğitmenlerin sana anlattıkları: bir kimlik krizi (ekrandaki cümle), sahtekârlık sendromu (yapay zekâ her gün daha cilalı ve kendinden emin konuşuyor), kaybolan geri bildirim (insanlar yorum yazmak yerine bir sohbet penceresine soruyor) ve ilgiyi toplayan yapay zekâ çöpü.",
      "Bir arkadaşından gelen DM. İsim verme. Havada kalsın ve \"Anladım\"dan sonra dur.",
      "Geçiş: \"Bu şüphe birden ortaya çıkmadı. Gürültüden geldi.\"",
    ],
  },
  {
    act: "1. Gürültü",
    name: "Gürültü",
    steps: [{ caption: "Gürültü" }],
    notes: [
      "Her manşet gerçek ve kelimesi kelimesine alıntı, bu yüzden İngilizce kaldı. İkisini Türkçeye çevirerek düz bir tonla oku, bıktığın manşetler gibi.",
      "\"go extinct this year\" kısmında dur. Salon gülsün ya da homurdansın.",
      "\"Bunların hiçbiri bu gece saat 11'de yeni bir şey öğrenen junior geliştiriciye yardım etmiyor.\" O geliştiriciyi burada tanıt. Sonda ona geri döneceksin.",
    ],
  },
  {
    act: "1. Gürültü",
    name: "Gürültü gerçek",
    steps: [
      {
        figure: "≈ %50",
        line: "internetteki yeni İngilizce makalelerin bu kadarı artık büyük ölçüde yapay zekâyla yazılıyor",
        source: "Graphite, 2026",
      },
    ],
    notes: [
      "İyi eğitmenlerin sesinin neden boğulduğunu bu açıklıyor.",
      "\"Yarıya yakını\" de: Çalışma yapay zekâ tespit araçları kullanıyor ve bu araçlar hata yapıyor.",
      "İnsanların yazdığı makaleler aramada hâlâ yapay zekâ makalelerinin önünde (Graphite, AI content and search). Gürültü yüksek ama kazanmıyor.",
    ],
  },
  {
    act: "1. Gürültü",
    name: "Şu an zor",
    steps: [
      {
        figure: "%45",
        line: "Birleşik Krallık'taki teknoloji iş ilanları pandemi öncesinden bu kadar az. Tüm ilanlarda düşüş %31.",
        source: "Indeed Hiring Lab, Eylül 2026",
      },
      {
        figure: "%27,5",
        line: "ABD'deki yazılım iş ilanları Şubat 2020'den bu kadar az. Düşüş ChatGPT'den önce başladı.",
        source: "Indeed Hiring Lab, Temmuz 2026",
      },
    ],
    notes: [
      "Bu slaytta tepkiler kapalı.",
      "Önce Avrupa: Indeed'in takip ettiği 10 Avrupa ülkesinin hepsinde teknoloji ilanları pandemi öncesinin altında. İstisna veri merkezi işleri, her yerde öncesinin üstünde.",
      "İkinci cümle önemli: Birleşik Krallık'ta teknolojiyle birlikte tüm iş piyasası zayıf.",
      "Sonraki tıklama: ABD. Düşüş 2022'de, ChatGPT'den önce başladı. Yale Budget Lab, yapay zekânın iş piyasasını bozduğuna dair henüz net bir kanıt bulmuyor.",
      "Adil ol: Stanford, ABD'de en çok etkilenen işlerde 22 ile 25 yaş arası için gerçek bir yapay zekâ etkisi buluyor. \"Çoğunlukla ekonomi\" de.",
    ],
  },
  {
    act: "1. Gürültü",
    name: "Avrupa'nın hâlâ bize ihtiyacı var",
    steps: [
      {
        figure: "+%59",
        line: "2015'ten bu yana AB'deki bilişim uzmanı sayısındaki artış. Tüm işlerde bu oran +%9,8.",
        source: "Eurostat, 2026",
        ask: "Avrupa, 2030 hedefinin hâlâ 9,6 milyon uzman gerisinde",
      },
      { caption: "Daha az tıklanan manşetler" },
    ],
    notes: [
      "Tepkiler hâlâ kapalıysa yeniden aç.",
      "2025'te AB'de 10,45 milyon bilişim uzmanı var. AB'nin Dijital On Yıl hedefi 2030'a kadar 20 milyon (Eurostat).",
      "ABD'de yazılım ilanları Şubat 2025'ten bu yana yaklaşık %15 arttı, tüm ilanlar ise %7 düştü (Indeed). Bu artışın %71'i kıdemli pozisyonlardan geliyor.",
      "Sonraki tıklama: daha az tıklanan manşetler. Hepsi gerçek.",
      "\"Asıl soru, onların ihtiyaç duyduğu kişiye nasıl dönüşeceğimiz ve junior'ların oraya daha hızlı ulaşmasına nasıl yardım edeceğimiz.\"",
    ],
  },
  {
    act: "2. Hep kopyaladık",
    name: "Hep kopyaladık",
    steps: [
      {
        figure: "4'te 1",
        line: "Stack Overflow ziyaretçisi beş dakika içinde bir şey kopyaladı",
        source: "Stack Overflow blog, 2021",
      },
    ],
    notes: [
      "İki haftada 40,6 milyon kopyalama.",
      "\"Tam anlamadığınız bir Stack Overflow cevabını yapıştırdıysanız el kaldırın.\" Önce sen kaldır.",
      "Ön sıradan birine ne yapıştırdığını sor.",
    ],
  },
  {
    act: "2. Hep kopyaladık",
    name: "Bazen bedelini ödedik",
    steps: [{ caption: "Bazen kopyalamanın bedelini ödedik" }],
    notes: [
      "1,3 milyon Android uygulamasının %15,4'ü Stack Overflow'dan kopyalanmış güvenlik kodu içeriyordu ve bunların %97,9'unda en az bir güvensiz parça vardı (Fischer ve ark., IEEE S&P 2017).",
      "Tek nefeste: İnsanlar çalışan kodu kopyaladı, yayınladı ve kod güvensizdi.",
      "Süre uzarsa çıkarılabilir.",
    ],
  },
  {
    act: "2. Hep kopyaladık",
    name: "Koca bir özellik",
    steps: [{ caption: "Artık cevap koca bir özellik" }],
    notes: [
      "Aynı alışkanlık, daha büyük kopya. Risk hep kimsenin anlamadığı kodu yayınlamaktı.",
      "\"İyi iş çıkaran geliştiriciler cevabı yapıştırmadan önce okudu. Bugün de aynı beceri.\"",
    ],
  },
  {
    act: "2. Hep kopyaladık",
    name: "Nabız yoklaması 2",
    steps: [CHECKIN],
    notes: ["30 saniye. Değişime tepki ver. Hiçbir şey kıpırdamadıysa: \"Olsun, 25 dakikam daha var.\""],
  },
  {
    act: "3. Direksiyonda",
    name: "Bir saat, bir spec",
    steps: [{ caption: "Tek bir spec'ten bir saatte bir web sitesi", qrLabel: "salih.dev" }],
    notes: [
      "Bir dakika. Bunu bir tekniğin çalışan örneği olarak anlat.",
      "Bir spec dosyası, bir tasarım görseli, bir kodlama asistanı, içe aktarılan 19 blog yazısı.",
      "Kodlama asistanının adını slaytlarda asla söyleme.",
    ],
  },
  {
    act: "3. Direksiyonda",
    name: "Spec ne işe yaradı",
    steps: [{ caption: "Koddan önce spec'i yazın" }],
    notes: [
      "Herhangi bir koddan önce hedefler ve kapsam dışı olanlar. MUST ve SHOULD NOT olarak yazılmış kurallar. Ajan önce plan yapar ve onay ister.",
      "\"Bir sonraki yan projenizde önce bu üçünü yazın.\"",
      "\"Biz yazılım mühendisiyiz. Ne yaparsak sorumluluğu bizde.\"",
    ],
  },
  {
    act: "3. Direksiyonda",
    name: "Direksiyon döngüsü",
    steps: [{ caption: "Direksiyonu bırakmayın" }],
    notes: [
      "Döngüyü elini ekrandan geçirerek anlat. Döngüde iki kez sen devreye giriyorsun.",
      "O iki an, \"yapıştırmadan önce cevabı oku\" adımı.",
    ],
  },
  {
    act: "3. Direksiyonda",
    name: "Prompt'un ötesi",
    steps: [1, 2, 3, 4, 5].map(() => ({ caption: "Prompt'un ötesine geçin" })),
    notes: [
      "Her tıklamada bir basamak: prompt, spec, PRD, grill me, steering ve skill'ler.",
      "Spec, işin ne zaman bitmiş sayılacağını söyler. PRD, işin kimin için olduğunu söyler. Grill me'de roller değişir ve planını ajan sorgular (Matt Pocock'un skill'leri). Steering ve skill'ler kuralları oturumlar arasında taşır.",
      "Bu konuşma bir grill-me oturumunda planlandı.",
      "Detaylar: \"7 Tips to Make Your AI Agent More Predictable\" yazın.",
    ],
  },
  {
    act: "3. Direksiyonda",
    name: "Zorluk kaybolunca",
    steps: [
      {
        figure: "%67 ile %50",
        line: "yeni bir kütüphaneyi elle ve yapay zekâyla öğrendikten sonraki sınav puanları",
        source: "Anthropic, Ocak 2026, InfoQ üzerinden",
      },
    ],
    notes: ["Yapay zekâ grubu kayda değer ölçüde daha hızlı değildi. 52 geliştirici, rastgele atanmış.", "Sade anlat."],
  },
  {
    act: "3. Direksiyonda",
    name: "Nedenini sormak",
    steps: [
      {
        figure: "%86 ile %39",
        line: "en yüksek sınav puanları: yapay zekâya nedenini soranlar ve yalnızca kodu yazdıranlar",
        source: "Anthropic, Ocak 2026, InfoQ üzerinden",
      },
    ],
    notes: [
      "Tam aralıklar: nedenini soranlarda %65 ile %86, yalnızca kodu yazdıranlarda %24 ile %39. Slayt her aralığın en üstünü gösteriyor.",
      "Dönüm noktası. Yavaşla ve gülümse.",
    ],
  },
  {
    act: "3. Direksiyonda",
    name: "Akılda kalan",
    steps: [{ text: "Akılda kalan, zorlandığınız kısımdır" }],
    notes: [
      "\"Arzu edilen zorluk\" (Bjork ve Bjork, UCLA, 2020).",
      "\"Yıllar sonra hâlâ hatırladığınız bir hatayı düşünün. Şimdi de geçen hafta düzeltmesini yapıştırdığınız birini düşünün.\" Beş saniye sessizlik.",
      "\"Peki bu, kariyerin farklı noktalarında ne anlama geliyor?\"",
    ],
  },
  {
    act: "4. Üç seviye",
    name: "Kariyerin başı",
    steps: [{ caption: "Kariyerin başı: Nedenini sorun ve insanlarla konuşun" }],
    notes: [
      "Rahat hissettiğinden daha fazla insanla konuş: ayda bir meetup, her konferansta koridor sohbetleri, her hafta bir kıdemliye bir soru. İhtiyacın olanların çoğu hiçbir yerde yazılı değil.",
      "İş bulmadan önce de bir yol var: spec'i kodun yanında duran açık bir proje ve küçük bir açık kaynak katkısı.",
      "Bu gece: Bir sonraki yan projenden önce bir sayfalık bir spec yaz ve repoya koy.",
    ],
  },
  {
    act: "4. Üç seviye",
    name: "Deneyimli geliştiriciler",
    steps: [
      {
        figure: "%69,3",
        line: "2026 başında ABD'deki yazılım iş ilanlarının bu kadarı kıdemli pozisyonlardı",
        source: "Indeed Hiring Lab, Temmuz 2026",
        ask: "Junior işe almaya devam edin",
      },
    ],
    notes: [
      "Cevaba nasıl ulaştığını söyle. Bir junior'ın kodundan önce spec'ini incele.",
      "Ekip için: Kod incelemesinde önce spec'i iste.",
      "Yöneticilere: \"Şimdi kimse junior almazsa beş yıl sonra kıdemli kalmaz.\"",
    ],
  },
  {
    act: "4. Üç seviye",
    name: "Kıdemliler ve junior'lar",
    steps: [{ text: "Bu hafta bir junior'la eşli çalışın" }],
    notes: [
      "Sadece neyi değil, nedenini de açıklayan bir PR yorumu yaz.",
      "En junior ekip arkadaşınla 30 dakikalık eşli çalışma ayarla.",
      "\"Bilmiyorum, birlikte çözelim\" cümlesini yüksek sesle söyle.",
      "Bu ay yaptığın bir hatayı paylaş.",
      "Kodlarını sessizce düzeltme ve \"Google'a bir bak\" deme. Yoksa karşılarına yapay zekâ çöpü çıkar.",
    ],
  },
  {
    act: "4. Üç seviye",
    name: "Öğretenler",
    steps: [{ text: "Nasıl karar verdiğinizi ve hata ayıkladığınızı öğretin" }],
    notes: [
      "İnsanların yaşadığı bir sorundan başla.",
      "Denemek için bir format: Katılımcılar ihtiyaç duydukları bir şey için kısa bir spec yazar, sonra bir ajanla geliştirir. Sen de ajanı nasıl yönlendirdiklerine koçluk yaparsın.",
    ],
  },
  {
    act: "4. Üç seviye",
    name: "Birbirimize borcumuz, nabız yoklaması 3",
    steps: [{ text: "Birbirimize ne borçluyuz" }, CHECKIN],
    notes: [
      "Junior'lar: Sadece \"bunu yaz\" değil, \"neden\" diye sorun.",
      "Deneyimli geliştiriciler: Cevaba nasıl ulaştığınızı gösterin.",
      "Eğitmenler: Henüz bilmediklerinizi dürüstçe söyleyin.",
      "Herkes: İnsan yapımı içeriği paylaşarak, parasını ödeyerek, gelerek destekleyin. \"Bugün burada olmanız da sayılır.\"",
      "Sonraki tıklama 3. yoklamayı açar. 30 saniye.",
    ],
  },
  {
    act: "5. İçeriden",
    name: "Hâlâ karşılık bulanlar",
    steps: [{ caption: "Hâlâ karşılık bulanlar" }],
    notes: [
      "Atölyeler: İnsanlar bir şey yapar ve yardım yakındayken takılır.",
      "Konuşmalar: sonrasındaki koridor sohbeti.",
      "Videolar: İnsanlar birinin düşündüğünü, kafasının karıştığını ve toparlandığını görür.",
      "Bloglar: Bugün yazdığın bir yazıyı yıllar sonra takılmış biri bulur.",
      "Dokümantasyon hâlâ geliştiricilerin bir numaralı öğrenme yolu (%59), yapay zekâ araçları ikinci (%53). Stack Overflow anketi 2026.",
    ],
  },
  {
    act: "5. İçeriden",
    name: "Yerel içerik",
    steps: [
      {
        figure: "32 milyon",
        line: "Hindistan'daki GitHub geliştiricisi, ABD'den sonra ikinci sırada",
        source: "GitHub Octoverse 2026, Digit üzerinden",
      },
    ],
    notes: [
      "Brezilya: 10,2 milyon.",
      "Yapay zekâ genel İngilizce içeriğin maliyetini neredeyse sıfıra indiriyor. Birinin kendi dilinde, yerel örneklerle hazırlanmış içeriği taklit etmek daha zor.",
      "Spec'indeki dil bilgisini düzeltmek için bir yapay zekâ aracı kullandın. Yapay zekâ yazmana yardım edebilir. Senin şehrinden olamaz.",
      "\"Ana diliniz İngilizce değilse el kaldırın.\" Türkiye'de neredeyse herkes kaldırır, bunu fark ettir.",
    ],
  },
  {
    act: "5. İçeriden",
    name: "Yapay zekâ çöpü",
    steps: [
      {
        figure: "%25",
        line: "açık kaynağa gelen pull request'lerin bu kadarının yapay zekâ çöpü olduğu tahmin ediliyor",
        source: "Linux Foundation Research, Ekim 2026",
      },
    ],
    notes: [
      "curl, doğrulanan raporlar %15'in üstünden %5'in altına düştükten sonra Ocak 2026'da bug bounty programını kapattı (Daniel Stenberg).",
      "Çöp, kimse bir fikir getirmediğinde ya da sonucu kontrol etmediğinde yapay zekânın ürettiği şeydir.",
      "15. slayta bağla: Fikir spec'ti ve çıktıyı sen kontrol ettin.",
    ],
  },
  {
    act: "5. İçeriden",
    name: "Benim hatam",
    steps: [{ text: "Eskiden üründen başlardım" }],
    notes: [
      "Uzun süre içeriğin, bir ürünün bilinirliğini artırmak için yapılmış basit bir uygulamaydı. Az katılım, az yorum, az beğeni.",
      "Artık bir sorundan başlıyorsun ve başarıyı aldığın sorularla ölçüyorsun.",
      "\"Bundan sonra gelip bana kendi işinizle ilgili soru sorarsanız, bu konuşmanın işe yaradığını öyle anlarım.\"",
    ],
  },
  {
    act: "Kapanış",
    name: "Bildiklerim ve bilmediklerim",
    steps: [{ text: "Bildiklerim ve bilmediklerim" }],
    notes: [
      "\"Size her işin güvende olduğunu söyleyemem. 2030'un nasıl olacağını bilmiyorum.\"",
      "\"Bildiğim şu: Avrupa'da milyonlarca geliştirici açığı var. Nedenini sorduğunuzda öğrenme hâlâ işe yarıyor. Ve bu yıl kendi işimde zor kısımları hâlâ ben yaptım.\"",
      "\"Yapay zekâ benim yaratıcılığımı işe yansıtıyor. Benim aklıma gelmeyeni o bulmuyor.\"",
      "Yavaş, sakin, bu kısımda şaka yok.",
    ],
  },
  {
    act: "Kapanış",
    name: "Nabız yoklaması 4, önce ve sonra",
    steps: [CHECKIN, CHECKIN],
    notes: [
      "İnsanlar oy verirken yorum yapma. 30 saniye.",
      "Sonraki tıklama 1. yoklamayı 4. yoklamanın yanında gösterir. Değişimi dürüstçe oku.",
      "\"Kırk dakika önce bu salon, 2022'de Tokyo'da benim hissettiklerimi hissediyordu.\"",
      "Telefonlarda artık bir sonraki adım kartı var. Salona söyle: \"Telefonunuza bakın. Nerede olduğunuzu seçin, bu hafta yapacağınız bir şey çıksın.\"",
    ],
  },
];

/** The takeaway cards on the phones, by card id. */
export const TR_TAKEAWAYS: Readonly<Record<string, Readonly<{ label: string; steps: readonly string[] }>>> = {
  learning: {
    label: "Kod yazmayı öğreniyorum",
    steps: [
      "Kendiniz için istediğiniz küçük bir proje seçin. Başlamadan önce bir sayfa yazın: ne yapacak, ne yapmayacak ve ne zaman bitmiş sayılacak.",
      "Yapay zekâyla geliştirin ve her adımda nedenini sorun. Sayfayı kodun yanına, repoya koyun.",
      "Bu ay bir meetup'a gidin ve birine ne geliştirdiğini sorun.",
    ],
  },
  early: {
    label: "Kariyerimin başındayım",
    steps: [
      "Önce kendiniz deneyin. Sonra yapay zekâya bunun neden çalıştığını ve neyin onu bozabileceğini sorun.",
      "Daha çok insanla konuşun: her hafta bir kıdemliye bir soru, her etkinlikte koridor sohbetleri.",
      "Yan projelerinizin spec'ini ya da PRD'sini repoya ekleyin, böylece işe alım yapan biri nasıl düşündüğünüzü okuyabilir.",
      "Bir açık kaynak proje bulun ve net bir açıklamayla küçük bir değişiklik gönderin.",
    ],
  },
  experienced: {
    label: "Deneyimli bir geliştiriciyim",
    steps: [
      "Bu hafta en junior ekip arkadaşınızla 30 dakikalık eşli çalışma ayarlayın.",
      "Bir sonraki kod incelemenizde kodu okumadan önce spec'i isteyin.",
      "Bir junior size bir şey sorduğunda cevabın yanında onu nasıl bulduğunuzu da gösterin.",
    ],
  },
  lead: {
    label: "Ekip yönetiyorum ya da işe alım yapıyorum",
    steps: [
      "Junior almaya devam edin. Kıdemliler junior'lardan yetişir.",
      "Spec'i ya da PRD'yi ekibinizin inceleme sürecine katın.",
      "Yeni gelenlere gerçek problemler ve bunlarla uğraşacak zaman verin.",
    ],
  },
  teach: {
    label: "Öğretiyorum ya da içerik üretiyorum",
    steps: [
      "Bir sonraki atölyenize, konuşmanıza ya da yazınıza insanların yaşadığı bir sorundan başlayın. Ürünü bunu çözmenin bir yolu olarak getirin.",
      "Öğrencilere ihtiyaç duydukları bir şey için spec yazdırın, sonra onlar geliştirirken koçluk yapın.",
    ],
  },
};

/** The resource group titles, in order. The links keep their original titles. */
export const TR_RESOURCE_TITLES: readonly string[] = [
  "Salih'ten",
  "İşler ve piyasa",
  "Öğrenme ve yapay zekâ",
  "İçerik, gürültü ve topluluk",
  "6 ve 9. slaytlardaki manşetler",
];
