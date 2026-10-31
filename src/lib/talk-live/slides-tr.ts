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
  photoAlt?: string;
  qrLabel?: string;
  figure?: string;
  line?: string;
  source?: string;
  ask?: string;
  text?: string;
  question?: string;
  answer?: string;
  answerAfter?: string;
}>;

export type SlideText = Readonly<{
  act: string;
  name: string;
  steps: readonly StepText[];
  notes: readonly string[];
}>;

const CHECKIN: StepText = {};

export const TR_TITLE = "Bütün eğitmenler öğretmeyi bıraktığında, yazılımcılar nasıl öğrenecekler?";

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
    steps: [{ caption: "Bu yıl hiç yapay zekâ işinizi elinizden alacak mı diye düşündünüz mü?" }],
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
    name: "Yokohama, 2023",
    steps: [{ caption: "Yokohama, 2023", photoAlt: "DevRelCon Yokohama 2023'te etkinlik tabelasını tutan Salih" }],
    notes: [
      "DevRelCon Yokohama, Mart 2023. GitHub'dan biri Copilot'un otomatik tamamlamasını gösterdi, sonra \"Hello World\"ü Japoncaya çevirmesini isteyen bir yorum yazdı.",
      "Tepkin: \"Vay canına, bu inanılmaz.\" Heyecanla başla.",
      "Copilot 21 Haziran 2022'den beri herkese açıktı (GitHub blog).",
      "Geçiş: \"O konferanstan birkaç ay önce de ChatGPT çıkmıştı.\"",
    ],
  },
  {
    act: "1. Gürültü",
    name: "Üç saniye",
    steps: [false, true].map(() => ({
      question: "CSS'te bir butonu nasıl ortalarım?",
      answer: "En kolay yol, butonu saran öğeyi flex kapsayıcısı yapmak:",
      answerAfter: "`justify-content` butonu yatayda, `align-items` dikeyde ortalar.",
      caption: "ChatGPT, Kasım 2022",
    })),
    notes: [
      "ChatGPT 30 Kasım 2022'de çıktı (OpenAI).",
      "Tıklamadan önce: \"CSS'te bir şeyi nasıl ortalayacağınızı hiç aradıysanız el kaldırın.\" Önce sen kaldır.",
      "Tıkla, cevap gelsin. \"Üç saniye.\"",
      "\"Eskiden bu sorunun arkasında birinin yazdığı bir blog yazısı ya da bir Stack Overflow cevabı vardı. Şimdi cevap üç saniyede geliyor ve kimse yorum bırakmıyor.\"",
      "Geçiş: \"Aynısı makalelerde de oldu.\"",
    ],
  },
  {
    act: "1. Gürültü",
    name: "Gürültü gerçek",
    steps: [
      {
        figure: "≈ %50",
        line: "İnternetteki yeni İngilizce makalelerin yüzde ellisi artık yapay zekâyla yazılıyor",
        source: "Graphite, 2026",
      },
    ],
    notes: [
      "İyi eğitmenlerin sesinin neden boğulduğunu bu açıklıyor.",
      "\"Yarıya yakını\" de: Çalışma yapay zekâ tespit araçları kullanıyor ve bu araçlar hata yapıyor.",
      "İnsanların yazdığı makaleler aramada hâlâ yapay zekâ makalelerinin önünde (Graphite, AI content and search). Gürültü yüksek ama kazanmıyor.",
      "Geçiş: \"Ama en yüksek gürültü manşetlerde.\"",
    ],
  },
  {
    act: "1. Gürültü",
    name: "Gürültü",
    steps: [{ caption: "Gürültü" }],
    notes: [
      "Her manşet gerçek ve kelimesi kelimesine alıntı, bu yüzden İngilizce kaldı. İkisini Türkçeye çevirerek düz bir tonla oku, bıktığın manşetler gibi.",
      "\"go extinct this year\" kısmında dur. Salon gülsün ya da homurdansın.",
      "\"Bunların hiçbiri bu gece saat 11'de yeni bir şey öğrenen junior yazılımcıya yardım etmiyor.\" O yazılımcıyı burada tanıt. Sonda ona geri döneceksin.",
      "Geçiş: \"Sonra bütün bunların öğretenleri nasıl etkilediğini gördüm.\"",
    ],
  },
  {
    act: "1. Gürültü",
    name: "Şüphe",
    steps: [{ caption: "\"Yapay zekâ bunu üç saniyede yapabiliyorken ben neden anlatıyorum?\"" }],
    notes: [
      "Eğitmenlerin sana anlattıkları: bir kimlik krizi (ekrandaki cümle), sahtekârlık sendromu (yapay zekâ her gün daha cilalı ve kendinden emin konuşuyor), kaybolan geri bildirim (insanlar yorum yazmak yerine bir sohbet penceresine soruyor) ve ilgiyi toplayan AI slop.",
      "\"Üç saniye\" ChatGPT slaytına geri bağlanıyor. Bağlantıyı salon kursun.",
      "Bir arkadaşından gelen DM. İsim verme. Havada kalsın ve \"Anladım\"dan sonra dur.",
      "Geçiş: \"Yazılımcılar da bunu hissediyor. Şu an iş bulmak zor.\"",
    ],
  },
  {
    act: "1. Gürültü",
    name: "Şu an zor",
    steps: [
      {
        figure: "%45",
        line: "İngiltere'de teknoloji iş ilanları pandemi öncesine göre %45 az. Tüm ilanlarda düşüş %31.",
        source: "Indeed Hiring Lab, Eylül 2026",
      },
      {
        figure: "%27,5",
        line: "ABD'de yazılım iş ilanları Şubat 2020'ye göre %27,5 az. Düşüş ChatGPT'den önce başladı.",
        source: "Indeed Hiring Lab, Temmuz 2026",
      },
    ],
    notes: [
      "Bu slaytta tepkiler kapalı.",
      "Önce Avrupa: Indeed'in takip ettiği 10 Avrupa ülkesinin hepsinde teknoloji ilanları pandemi öncesinin altında. İstisna veri merkezi işleri, her yerde öncesinin üstünde.",
      "İkinci cümle önemli: İngiltere'de teknolojiyle birlikte tüm iş piyasası zayıf.",
      "Sonraki tıklama: ABD. Düşüş 2022'de, ChatGPT'den önce başladı. Yale Budget Lab, yapay zekânın iş piyasasını bozduğuna dair henüz net bir kanıt bulmuyor.",
      "Adil ol: Stanford, ABD'de en çok etkilenen işlerde 22 ile 25 yaş arası için gerçek bir yapay zekâ etkisi buluyor. \"Çoğunlukla ekonomi\" de.",
      "Geçiş: \"Durum zor, ama sebebi tek başına yapay zekâ değil. Ve yazılımcılar yeni bir araç yüzünden ilk kez tartışmıyor.\"",
    ],
  },
  {
    act: "1. Gürültü",
    name: "Geçici heves",
    steps: [{ text: "Yeni araçlara hep önce \"geçici heves\" dendi" }],
    notes: [
      "Tepkiler bu slaytta kendiliğinden açılır. Hâlâ kapalıysa aç.",
      "Douglas Crockford, \"JavaScript: The Good Parts\" kitabının yazarı. Öğrenciyken San Francisco State Üniversitesi'nde delikli kartlarla program yazıyordu.",
      "Kampüste iki yol vardı: kartları toplu iş olarak teslim etmek ya da terminalden zaman paylaşımıyla çalışmak. Bilgisayar merkezinin bodrumundaki programcılarla hangisinin daha iyi olduğunu tartışırmış.",
      "Kartları savunanlar zaman paylaşımına \"a fad\", yani geçici bir heves diyordu. Gerekçeleri disiplindi: programı baştan sona düşünüp kusursuz teslim etmek.",
      "Crockford'un vardığı sonuç (kendin çevir): \"they had never tried it and they never understood it.\"",
      "Bağla: \"Yapay zekâ için de aynısını duyacaksınız: Gerçek programlama değil, insan düşünmeyi bırakıyor. Crockford'un sözü hâlâ geçerli. Denemeden yargılamayın.\"",
      "Geçiş: \"Şimdi iyi haberler. Avrupa'nın hâlâ yazılımcılara ihtiyacı var.\" Buradan sonra konuşma pozitife dönüyor.",
      "Kaynak: \"Crockford on JavaScript, Volume One: The Early Years\", Yahoo! YUI Theater, 25 Ocak 2010.",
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
      "2025'te AB'de 10,45 milyon bilişim uzmanı var. AB'nin Dijital On Yıl hedefi 2030'a kadar 20 milyon (Eurostat).",
      "ABD'de yazılım ilanları Şubat 2025'ten bu yana yaklaşık %15 arttı, tüm ilanlar ise %7 düştü (Indeed). Bu artışın %71'i senior pozisyonlardan geliyor.",
      "Sonraki tıklama: daha az tıklanan manşetler. Hepsi gerçek.",
      "Geçiş: \"Yani işler orada. İşin kendisi de tanıdık geliyor, çünkü yapay zekâ kopyala-yapıştırın yeni hâli.\"",
    ],
  },
  {
    act: "2. Hep kopyaladık",
    name: "Kopyala-yapıştırın yeni hâli",
    steps: [{ caption: "Yapay zekâ, kopyala-yapıştırın yeni hâli" }],
    notes: [
      "Eskiden Stack Overflow'dan tek bir cevap kopyalardık. Şimdi bir ajanın yazdığı koca bir özelliği kabul ediyoruz. Aynı alışkanlık, daha büyük kopya.",
      "\"İyi iş çıkaran yazılımcılar cevabı yapıştırmadan önce okudu. Bugün de aynı beceri.\"",
      "Geçiş: \"Kopyalamak yeni değil. Rakamlara bakın.\"",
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
      "Geçiş: \"Artık kopyaladığımız şey yapay zekâdan geliyor. Ne kadar kullandığımıza bakın.\"",
    ],
  },
  {
    act: "2. Hep kopyaladık",
    name: "Herkes kullanıyor",
    steps: [
      {
        figure: "%90",
        line: "Yazılımcıların %90'ı işte düzenli olarak yapay zekâ aracı kullanıyor. Bir yıl önce %85'ti.",
        source: "JetBrains, 2025 ve Ocak 2026",
      },
      {
        figure: "%42",
        line: "Yazılımcıların tahminine göre commit edilen kodun %42'sini yapay zekâ yazıyor.",
        source: "Sonar State of Code, Ocak 2026",
      },
      {
        figure: "%9,6",
        line: "Yapay zekânın cevabını olduğu gibi kullanan yazılımcıların oranı",
        source: "Stack Overflow Developer Survey 2026",
      },
    ],
    notes: [
      "Mesaj: Kullanım yüksek ve artıyor. Kodun yarısından azını yapay zekâ yazıyor ve çoğu insan hâlâ kontrol ediyor.",
      "Bu %42 yazılımcıların kendi tahmini, ölçüm değil. 2027 için %65 bekliyorlar (Sonar).",
      "Son adımda: Yazılımcıların %76'sı yapay zekânın cevabını önce kendi makinesinde çalıştırıyor (Stack Overflow 2026).",
      "Biri Google'ı sorarsa: Sundar Pichai Nisan 2026'da yeni kodun %75'inin yapay zekâyla yazıldığını söyledi. Bu tek bir şirketin iddiası ve yöntemi açıklanmadı.",
      "Geçiş (Sonar): \"%96'mız yapay zekânın yazdığı koda tam güvenmiyor. Ama yalnızca %48'imiz commit etmeden önce her seferinde kontrol ediyor. Kimse kontrol etmeyince bedelini ödüyoruz.\"",
    ],
  },
  {
    act: "2. Hep kopyaladık",
    name: "Bazen bedelini ödedik",
    steps: [{ caption: "Bazen bedelini ödedik" }],
    notes: [
      "Moltbook, Şubat 2026. Kurucusu açıkça yazmıştı: \"I didn't write a single line of code.\"",
      "Wiz'in araştırmacıları sitenin üretim veri tabanını dakikalar içinde açık buldu. 1,5 milyon API anahtarı ve 35.000 e-posta adresi açıktaydı (Wiz).",
      "axios, 31 Mart 2026: Saldırganlar bakımcının npm hesabını ele geçirip arka kapılı iki sürüm yayınladı. Sürümler yaklaşık 3 saat yayında kaldı. OpenAI'ın Mac uygulamalarını imzalayan sistemi bu sürümü otomatik çekti ve OpenAI tüm Mac kullanıcılarına güncelleme yaptırdı.",
      "axios'ta yapay zekâ yok, sebep sosyal mühendislik. Sahnede yapay zekâya bağlama.",
      "İkisinde de kimsenin okumadığı kod üretime çıktı.",
      "Geçiş: Sonraki slayt salondaki herkesin sorusu. Yüksek sesle sor.",
    ],
  },
  {
    act: "3. Direksiyonda",
    name: "Geride kalmamak",
    steps: [{ text: "Peki geride kalmamak için ne yapmam gerekiyor?" }],
    notes: [
      "Kendi sorun olarak sor, çünkü senin de sorundu. İki saniye bekle.",
      "\"Direksiyonu bırakmayın. Kendi sitemi yapay zekâyla yaparken bu nasıl oldu, anlatayım.\"",
    ],
  },
  {
    act: "3. Direksiyonda",
    name: "Bir saat, bir spec",
    steps: [{ caption: "Tek bir spec'ten bir saatte bir web sitesi", qrLabel: "salih.dev" }],
    notes: [
      "Hikâye olarak anlat, 90 saniyeyi geçme.",
      "Aylarca salih.dev başka bir adrese yönleniyordu ve oturup bir gün ayıracak vaktin yoktu. Sen de soruyu değiştirdin: \"Bir saatte ne yapabilirim?\"",
      "Oğlunu okula bıraktıktan sonra yakındaki bir kafeye oturdun. Önce yapay zekâya bir tasarım görseli hazırlattın, sonra bir sayfalık bir spec yazdın.",
      "Asistan önce plan yaptı ve onayını istedi. Sen de izledin. Bir noktada onun mantığına uyan ama sana uymayan bir şey kuruyordu, düzelttin.",
      "Bir saat sonra 19 blog yazısı aktarılmış, çalışan bir siten vardı. Aktarma betiği her yazı için senin onayladığın bilgileri istiyordu, yani bakmadığın hiçbir yazı siteye girmedi.",
      "Kodlama asistanının adını slaytlarda asla söyleme.",
      "Geçiş: \"O bir saat, prompt'un ötesine geçtiğim için işe yaradı.\"",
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
      "Geçiş: \"Sitemin spec'i de şöyleydi.\"",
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
      "Geçiş: \"Bu döngüde kalmak ne kadar öğrendiğinizi de belirliyor.\"",
    ],
  },
  {
    act: "3. Direksiyonda",
    name: "Zorluk kaybolunca",
    steps: [
      {
        figure: "%67 ile %50",
        line: "Yeni bir kütüphaneyi kendi başına öğrenenlerin ve yapay zekâyla öğrenenlerin sınav puanı",
        source: "Anthropic, Ocak 2026, InfoQ üzerinden",
      },
      {
        figure: "%86 ile %39",
        line: "En yüksek puanlar: yapay zekâya nedenini soranlar ve kodu yalnızca ona yazdıranlar",
        source: "Anthropic, Ocak 2026, InfoQ üzerinden",
      },
    ],
    notes: [
      "Yapay zekâ grubu kayda değer ölçüde daha hızlı değildi. 52 yazılımcı, rastgele atanmış. Sade anlat.",
      "Sonraki tıklama. Tam aralıklar nedenini soranlarda %65 ile %86, yalnızca kodu yazdıranlarda %24 ile %39. Slayt her aralığın en üstünü gösteriyor.",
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
      "Geçiş: \"Şimdi nabzınıza bakıyorum.\"",
    ],
  },
  {
    act: "3. Direksiyonda",
    name: "Nabız yoklaması 2",
    steps: [CHECKIN],
    notes: ["30 saniye. Değişime tepki ver. Hiçbir şey kıpırdamadıysa: \"Olsun, daha bitmedi.\""],
  },
  {
    act: "4. Siz",
    name: "Nasıl öğrenecekler?",
    steps: [
      { text: "Peki bütün eğitmenler öğretmeyi bıraktığında, yazılımcılar nasıl öğrenecekler?" },
      { text: "Sizden! Birbirinize siz öğreteceksiniz." },
    ],
    notes: [
      "Soruyu salona sor ve iki saniye bekle.",
      "Sonraki tıklamada cevabı sen ver, yüksek sesle.",
      "\"Her birinize bir görevim var. Önce junior'lar.\"",
    ],
  },
  {
    act: "4. Siz",
    name: "Junior'lar",
    steps: [{ text: "Junior'lar" }],
    notes: ["\"Kariyerinizin başındaysanız ya da hâlâ öğreniyorsanız, bu kısım sizin için.\""],
  },
  {
    act: "4. Siz",
    name: "Kariyerin başı",
    steps: [{ caption: "Nedenini sorun ve insanlarla konuşun" }],
    notes: [
      "Önce kendin dene. Sonra yapay zekâya bunun neden çalıştığını ve neyin onu bozabileceğini sor. Anthropic çalışmasında en yüksek puanları nedenini soranlar aldı.",
      "Rahat hissettiğinden daha fazla insanla konuş: ayda bir meetup, her konferansta koridor sohbetleri, her hafta bir senior'a bir soru. İhtiyacın olanların çoğu hiçbir yerde yazılı değil.",
      "İş bulmadan önce de bir yol var: spec'i kodun yanında duran açık bir proje ve küçük bir açık kaynak katkısı.",
      "Bu gece: Bir sonraki yan projenden önce bir sayfalık bir spec yaz ve repoya koy.",
    ],
  },
  {
    act: "4. Siz",
    name: "Senior'lar",
    steps: [{ text: "Senior'lar" }],
    notes: ["\"Bu işi bir süredir yapıyorsanız, piyasanın şu an aradığı kişi sizsiniz.\""],
  },
  {
    act: "4. Siz",
    name: "Deneyimli yazılımcılar",
    steps: [
      {
        figure: "%69,3",
        line: "2026 başında ABD'deki yazılım iş ilanlarının %69,3'ü senior pozisyonlardı",
        source: "Indeed Hiring Lab, Temmuz 2026",
        ask: "Junior işe almaya devam edin",
      },
    ],
    notes: [
      "Cevaba nasıl ulaştığını söyle. Bir junior'ın kodundan önce spec'ini incele.",
      "Ekip için: Kod incelemesinde önce spec'i iste.",
      "Yöneticilere: \"Şimdi kimse junior almazsa beş yıl sonra senior kalmaz.\"",
    ],
  },
  {
    act: "4. Siz",
    name: "Senior'lar ve junior'lar",
    steps: [{ text: "Bu hafta bir junior'la pair programming yapın" }],
    notes: [
      "Sadece neyi değil, nedenini de açıklayan bir PR yorumu yaz.",
      "En junior ekip arkadaşınla 30 dakikalık bir pair programming oturumu ayarla.",
      "\"Bilmiyorum, birlikte çözelim\" cümlesini yüksek sesle söyle.",
      "Bu ay yaptığın bir hatayı paylaş.",
      "Kodlarını sessizce düzeltme ve \"Google'a bir bak\" deme. Yoksa karşılarına AI slop çıkar.",
    ],
  },
  {
    act: "4. Siz",
    name: "Birbirimize borcumuz, nabız yoklaması 3",
    steps: [{ text: "Birbirimize ne borçluyuz" }, CHECKIN],
    notes: [
      "\"Bu da hepimiz için, kariyerimizin neresinde olursak olalım.\"",
      "İnsan yapımı içeriği paylaşarak, parasını ödeyerek ve gelerek destekleyin. \"Bugün burada olmanız da sayılır.\"",
      "\"Bugün koridorda henüz tanımadığınız biriyle konuşun.\"",
      "Sonraki tıklama 3. yoklamayı açar. 30 saniye.",
    ],
  },
  {
    act: "5. Eğitmenler geri dönüyor",
    name: "Eğitmenler ve içerik üreticileri",
    steps: [{ text: "Ya eğitmenler ve içerik üreticileri?" }],
    notes: [
      "Salon sana soruyormuş gibi sor. Sen de onlardan birisin.",
      "\"Merak etmeyin. Eğitmenleriniz, ben de dâhil, yeniden ayağa kalkıyor. Neyin işe yarayıp neyin yaramadığından öğreniyoruz.\"",
      "Eğitmenler: Henüz bilmediklerinizi dürüstçe söyleyin.",
      "\"Hâlâ karşılık bulanlar şunlar.\"",
    ],
  },
  {
    act: "5. Eğitmenler geri dönüyor",
    name: "Hâlâ karşılık bulanlar",
    steps: [{ caption: "Hâlâ karşılık bulanlar" }],
    notes: [
      "Atölyeler: İnsanlar bir şey yapar ve yardım yakındayken takılır.",
      "Konuşmalar: sonrasındaki koridor sohbeti.",
      "Videolar: İnsanlar birinin düşündüğünü, kafasının karıştığını ve toparlandığını görür.",
      "Bloglar: Bugün yazdığın bir yazıyı yıllar sonra takılmış biri bulur.",
      "Dokümantasyon hâlâ yazılımcıların bir numaralı öğrenme yolu (%59), yapay zekâ araçları ikinci (%53). Stack Overflow anketi 2026.",
    ],
  },
  {
    act: "5. Eğitmenler geri dönüyor",
    name: "Öğretenler",
    steps: [{ text: "Nasıl karar verdiğinizi ve hata ayıkladığınızı öğretin" }],
    notes: [
      "İnsanların yaşadığı bir sorundan başla.",
      "Denemek için bir format: Katılımcılar ihtiyaç duydukları bir şey için kısa bir spec yazar, sonra bir ajanla geliştirir. Sen de ajanı nasıl yönlendirdiklerine koçluk yaparsın.",
    ],
  },
  {
    act: "5. Eğitmenler geri dönüyor",
    name: "Yerel içerik",
    steps: [
      {
        figure: "32 milyon",
        line: "Hindistan'daki GitHub yazılımcısı, ABD'den sonra ikinci sırada",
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
    act: "5. Eğitmenler geri dönüyor",
    name: "AI slop",
    steps: [
      {
        figure: "%25",
        line: "Açık kaynağa gelen pull request'lerin %25'inin AI slop olduğu tahmin ediliyor",
        source: "Linux Foundation Research, Ekim 2026",
      },
    ],
    notes: [
      "curl, doğrulanan raporlar %15'in üstünden %5'in altına düştükten sonra Ocak 2026'da bug bounty programını kapattı (Daniel Stenberg).",
      "AI slop, kimse bir fikir getirmediğinde ya da sonucu kontrol etmediğinde yapay zekânın ürettiği şeydir.",
      "19. slayta bağla: Fikir spec'ti ve çıktıyı sen kontrol ettin.",
    ],
  },
  {
    act: "Kapanış",
    name: "Bildiklerim ve bilmediklerim",
    steps: [{ text: "Bildiklerim ve bilmediklerim" }],
    notes: [
      "\"Size her işin güvende olduğunu söyleyemem. 2030'un nasıl olacağını bilmiyorum.\"",
      "\"Bildiğim şu: Avrupa'da milyonlarca yazılımcı açığı var. Nedenini sorduğunuzda öğrenme hâlâ işe yarıyor. Ve bu yıl kendi işimde zor kısımları hâlâ ben yaptım.\"",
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
      "\"Kırk dakika önce bu salon, 2023'te Yokohama'da benim hissettiklerimi hissediyordu.\"",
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
      "Daha çok insanla konuşun: her hafta bir senior'a bir soru, her etkinlikte koridor sohbetleri.",
      "Yan projelerinizin spec'ini ya da PRD'sini repoya ekleyin, böylece işe alım yapan biri nasıl düşündüğünüzü okuyabilir.",
      "Bir açık kaynak proje bulun ve net bir açıklamayla küçük bir değişiklik gönderin.",
    ],
  },
  experienced: {
    label: "Deneyimli bir yazılımcıyım",
    steps: [
      "Bu hafta en junior ekip arkadaşınızla 30 dakikalık bir pair programming oturumu ayarlayın.",
      "Bir sonraki kod incelemenizde kodu okumadan önce spec'i isteyin.",
      "Bir junior size bir şey sorduğunda cevabın yanında onu nasıl bulduğunuzu da gösterin.",
    ],
  },
  lead: {
    label: "Ekip yönetiyorum ya da işe alım yapıyorum",
    steps: [
      "Junior almaya devam edin. Senior'lar junior'lardan yetişir.",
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
  "7 ve 11. slaytlardaki manşetler",
];
