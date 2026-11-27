import { Rng } from '../engine/rng'

/**
 * Bank omongan bot. Gayanya obrolan teman nongkrong: ngeselin tapi bercanda,
 * tanpa hinaan fisik/SARA. Tiap bot punya logat sendiri, ditambah omongan umum.
 *
 * Placeholder: {kamu} = nama pemain manusia, {kartu} = kartu yang baru diambil.
 */
export type TauntKind =
  | 'start' // awal ronde
  | 'steal' // bot ngambil kartu biasa dari pemain
  | 'jokerGrabbed' // bot kepaksa ngambil Joker dari pemain
  | 'jokerDumped' // pemain ngambil Joker dari bot
  | 'botPair' // bot naruh pasangan
  | 'humanPair' // pemain naruh pasangan
  | 'botOut' // kartu bot habis (selamat)
  | 'humanOut' // kartu pemain habis (selamat)
  | 'humanTook' // pemain ngambil kartu biasa dari bot
  | 'botLoses' // bot kalah (pegang Joker)
  | 'humanLoses' // pemain kalah
  | 'idle' // bot lagi mikir
  | 'gold' // bot dapat pasangan Angka Emas
  | 'humanGold' // pemain dapat pasangan Angka Emas
  | 'shield' // ada yang kena perisai
  | 'reveal' // Joker dibongkar

type Bank = Record<TauntKind, string[]>

const haji: Bank = {
  start: [
    'Wes, bismillah dulu. Yang kalah traktir gorengan ya.',
    'Hayo siapa nih yang bakal kena Joker. Bapak ngopi dulu.',
    'Bapak main kartu dari jaman pos ronda, Nak. Santai aja kamu.',
    'Ayo ayo, mumpung kopi bapak belum dingin.',
    'Tenang, bapak mainnya pelan-pelan. Kamu yang kalah cepet.',
    'Lho udah dibagi to? Bapak belum siap mental ngalahin kamu.',
  ],
  steal: [
    'Permisi ya Nak, bapak pinjem satu. Gak dibalikin.',
    'Hehe, ambil yang tengah. Biasanya hoki.',
    'Lha kartunya kok pasrah banget.',
    'Makasih lho, kartunya enak dipegang.',
    'Sstt, jangan nangis. Cuma satu kartu.',
    'Tadi bapak liat kamu ngelirik kartu ini. Bapak ambil.',
    'Wah kartumu wangi, bapak ambil ya.',
    'Bapak ambil dikit aja kok, gak banyak.',
  ],
  jokerGrabbed: [
    'Waduh... Joker. Pasti kamu sengaja ya, Nak.',
    'Yo wes, bapak yang pegang. Tapi sebentar doang lho.',
    'Lha kok jadi bapak yang apes. Ora iso ngene iki.',
    'Tak pegang dulu Jokernya. Ntar tak lempar balik ke kamu.',
    'Astaga, orang tua dikasih Joker. Gak sopan.',
    'Wes ndak papa, ntar tak balikin. Pake bunga.',
  ],
  jokerDumped: [
    'Nah itu dia. Selamat ya Nak, dapet temen baru.',
    'Haha Joker pindah! Cocok banget sama kamu. Becanda, Nak.',
    'Bapak lega banget. Kamu aja yang pegang, cocok.',
    'Pegang yang kenceng ya, jangan sampe lepas.',
    'Wah ambil Joker. Mantep, berani juga kamu.',
    'Hati-hati Nak, Joker itu suka nempel kayak utang.',
  ],
  botPair: [
    'Nah ketemu. Mata bapak masih awas.',
    'Taruh ah. Gampang kok, tinggal pake feeling.',
    'Dua-duanya kembar, kayak bapak waktu muda.',
    'Alhamdulillah pasangan ketemu. Ibu pasti bangga.',
    'Satu lagi turun. Santai tapi pasti.',
    'Pasangan lagi nih, rejeki anak soleh.',
  ],
  humanPair: [
    'Lho kamu bisa juga nemu pasangan. Pinter.',
    'Wah lumayan Nak. Ada kemajuan dikit.',
    'Cieee dapet pasangan. Di dunia nyata kapan?',
    'Boleh juga. Tapi jangan seneng dulu, belum kelar.',
    'Itu bapak udah liat dari tadi lho, nunggu kamu sadar doang.',
    'Bagus Nak, bagus. Lanjut sampe Joker dateng.',
  ],
  botOut: [
    'Yey kartu bapak habis. Bapak ngopi dulu ya, kalian lanjut.',
    'Beres. Bapak duluan, jangan kangen.',
    'Wes kelar bapak. Semangat ya, yang kalah traktir.',
    'Alhamdulillah kelar. Jokernya buat yang lain aja.',
    'Habis nih. Bapak mau rebahan.',
    'Dadah, bapak lolos. Ketemu di ronde depan.',
  ],
  humanOut: [
    'Lah kamu udah habis? Cepet amat, curang gak nih.',
    'Wah selamat ya Nak. Hoki doang itu.',
    'Kok bisa sih. Bapak yang tua aja belum.',
    'Mantep. Sekarang kamu nonton bapak ya.',
    'Ya wes, kamu lolos. Jangan sombong lho.',
  ],
  humanTook: [
    'Nah ambil itu. Itu kartu hoki bapak lho.',
    'Hati-hati, kartu itu bapak doain jelek.',
    'Wah berani juga kamu ngambil yang itu.',
    'Silakan, silakan. Bapak ikhlas kok.',
    'Hmm, ketebak banget kamu ambil yang itu.',
  ],
  botLoses: [
    'Yaelah, bapak yang pegang Joker. Kualat nih.',
    'Wes kalah. Ya sudah, bapak yang bayar kopi.',
    'Pasti ada yang curang nih. Bapak curiga sama kamu.',
    'Kalah sih, tapi bapak tetep ganteng.',
    'Ya Allah Joker ini nempel mulu kayak mantan.',
    'Gak papa kalah, besok bapak balas lho.',
  ],
  humanLoses: [
    'Hahaha Jokernya di kamu, Nak. Sini bapak foto dulu.',
    'Wes, kalah itu biasa. Kalah terus juga biasa.',
    'Sabar ya Nak. Besok belajar lagi sama bapak.',
    'Tuh kan, bapak udah bilang jangan dipegang Jokernya.',
    'Gak papa Nak, yang penting semangat. Dan traktir.',
    'Lho kok kamu sih yang megang? Kasian.',
  ],
  idle: [
    'Bentar, bapak lagi mikir. Jangan diliatin gitu.',
    'Hmm... yang ini apa yang itu ya.',
    'Sabar to, bapak pilih dulu yang paling hoki.',
    'Lha kok tegang gitu mukanya.',
    'Pelan-pelan, buru-buru itu kata setan.',
    'Bapak lagi konsentrasi, jangan ngajak ngobrol.',
  ],
  gold: [
    'Alhamdulillah, Angka Emas! Rezeki bapak hari ini.',
    'Nah ini yang bapak tunggu. Bintangnya buat bapak ya.',
    'Emas lho, Nak. Bapak sih udah biasa.',
    'Wah bintang nambah. Bapak jadi semangat.',
  ],
  humanGold: [
    'Lho kamu dapet Angka Emas? Hoki banget kamu Nak.',
    'Yah, bintangnya kamu ambil. Bapak kecolongan.',
    'Wah emas ke kamu. Awas, nanti bapak rebut balik.',
    'Boleh juga, Nak. Tapi jangan sombong.',
  ],
  shield: [
    'Wah ada perisai. Bapak jadi gak bisa ambil. Curang ini.',
    'Perisai? Ya sudah, bapak ambil yang sebelah aja.',
    'Itu perisainya awet gak ya, Nak?',
    'Yaelah, kartunya digembok. Pelit banget.',
  ],
  reveal: [
    'Wah Jokernya ketahuan. Sekarang gak bisa ngumpet lagi.',
    'Nah, sekarang semua tau siapa yang pegang. Hehe.',
    'Ketahuan deh. Hayo siapa yang nervous.',
    'Wes, Jokernya dibuka. Sini, pegang yang bener.',
  ],
}

const dewi: Bank = {
  start: [
    'Yaampun bestie, siap-siap dibantai ya. Sumpah gak ngajak damai.',
    'Dih, mejanya aja udah bau-bau kalah.',
    'Aku main sambil maskeran, tetep menang. Liat aja.',
    'Hai semuaa, siapa yang mau jadi Joker hari ini? Aku sih bukan.',
    'Cepet mulai dong, aku udah gak sabar liat kamu panik.',
    'Jangan baper ya kalau kalah, ini cuma game kok wkwk.',
  ],
  steal: [
    'Dih kartumu aku ambil ya, gak usah nangis.',
    'Eh kepencet. Eh enggak, sengaja sih.',
    'Hmm ini kayaknya bagus, buat aku aja ya.',
    'Awww maaf ya, aku gak sengaja ngambil yang bagus.',
    'Tenang gaes, cuma satu kartu. Gak usah drama.',
    'Ngambil kartu kamu tuh semudah scroll tiktok.',
    'Makasih ya, kamu baik banget deh.',
    'Kasian deh, kartunya diambil mulu.',
  ],
  jokerGrabbed: [
    'IH APAAN INI JOKER?! Tega banget sih kamu!',
    'Yaampun, kamu ngasih aku sampah ya. Awas ya.',
    'Oke fine, aku pegang. Tapi cuma sebentar, catat.',
    'Joker?? Sumpah kamu sengaja kan. Aku inget lho.',
    'Dih nyebelin. Nanti aku lempar balik ke kamu pake dendam.',
    'Hmm, Joker. Gapapa, aku tetep cantik kok.',
  ],
  jokerDumped: [
    'HAHAHA dapet Joker! Cocok banget sama kamu sumpah.',
    'Welcome to the club, pemegang Joker.',
    'Yey Joker pindah! Aku lega banget, makasih ya.',
    'Aww kasian, Joker-nya milih kamu.',
    'Jangan balikin ke aku ya, aku alergi.',
    'Dih ambil Joker, berani banget. Salut deh, serius.',
  ],
  botPair: [
    'Nah, ketemu kan. Aku mah jago, sorry not sorry.',
    'Taruh dong, cepet banget kan aku.',
    'Satu pasang turun! Kamu tuh kapan?',
    'Dua kartu kembar, sama kayak aku sama bestie aku.',
    'Gampang bangeeet, nyari pasangan doang.',
    'Ih lucu, langsung ketemu. Emang jodoh.',
  ],
  humanPair: [
    'Eh kamu nemu pasangan? Wah ada kemajuan wkwk.',
    'Cie cie, akhirnya bisa juga ya.',
    'Ih lama banget nemunya, aku udah ngantuk.',
    'Oke lumayan. Tapi aku udah dari tadi lho.',
    'Dih pasangannya sama kayak aku, kamu niru ya.',
    'Wow pemula bisa nemuin pasangan. Prok prok prok.',
  ],
  botOut: [
    'Yeayy kartuku habis! Dadah semuaa.',
    'Sorry ya, aku keluar duluan. Gak sengaja menang.',
    'Kelar~ kalian lanjut menderita ya.',
    'Aku udah aman nih. Kamu gimana? Aman? Haha.',
    'Habis dong. Siapa yang mau jadi Joker? Aku sih nonton.',
    'Bye bye! Doain kamu gak jadi Joker ya. Eh gak jadi deh.',
  ],
  humanOut: [
    'Hah? Kamu udah habis duluan? Gak adil ih.',
    'Dih hoki banget sih kamu, kesel deh.',
    'Oke selamat. Tapi aku curiga lho.',
    'Wah kamu aman. Ya udah deh, aku support dari sini.',
    'Cie lolos. Jangan sombong ya, gaes.',
  ],
  humanTook: [
    'Ambil aja, aku gak peduli kok. Beneran.',
    'Wah selera kamu aneh ya. Itu kartu paling jelek.',
    'Nah itu jebakan, selamat ya.',
    'Hmm, pilihan yang berani. Atau bodoh. Entah.',
    'Ih jangan yang itu dong... eh gapapa, ambil aja.',
  ],
  botLoses: [
    'Yaampun gak adil! Joker-nya nyasar ke aku!',
    'Dih curang, pasti kalian kerja sama.',
    'Aku kalah tapi tetep cantik, noted.',
    'Gapapa deh, aku sengaja ngalah biar kalian seneng.',
    'Hmph. Ronde depan aku balas, catat ya.',
    'Joker ini salah, bukan aku. Fix.',
  ],
  humanLoses: [
    'HAHAHA kamu Si Joker! Sini aku foto dulu.',
    'Aduh kasian, mau tisu gak?',
    'Tuh kan, udah aku bilang jangan dipegang.',
    'Yaampun lucu banget muka kamu pas megang Joker.',
    'Sabar ya sayang, besok coba lagi. Kalau berani.',
    'Kalah lagi? Aku sampe gak tega. Eh tega sih.',
  ],
  idle: [
    'Bentar ya, aku mikir. Jangan diliatin ih.',
    'Hmm ini apa itu ya... semuanya jelek sih.',
    'Lama ya? Aku lagi nikmatin muka tegang kamu.',
    'Tunggu dong, cantik itu butuh waktu.',
    'Aku pilih yang mana ya... eeny meeny miny moe.',
    'Deg-degan ya? Bagus.',
  ],
  gold: [
    'EMASSS! Bintangnya buat aku dong, yeay!',
    'Ih Angka Emas aku yang dapet. Takdir sih ini.',
    'Dapet emas~ kamu gigit jari aja ya.',
    'Bintang nambah lagi. Aku emang berbakat.',
  ],
  humanGold: [
    'HAH kamu dapet Angka Emas?! Curang ih!',
    'Dih bintangnya diambil kamu. Awas ya.',
    'Yaampun, hoki banget sih kamu hari ini.',
    'Oke oke, emas kamu. Tapi cuma sekali.',
  ],
  shield: [
    'Ih ada perisai, aku gak bisa ngambil. Nyebelin.',
    'Perisai? Dih pelit banget.',
    'Yaudah deh, aku ambil yang sebelah aja.',
    'Kartunya dilindungi? Dasar curang.',
  ],
  reveal: [
    'Ih Jokernya dibuka! Malu dong yang megang.',
    'Nah sekarang ketauan kan siapa yang pegang. Hahaha.',
    'Yaampun, gak bisa ngumpet lagi deh.',
    'Cie yang ketauan pegang Joker.',
  ],
}

const jago: Bank = {
  start: [
    'Lo semua siap kalah kan? Ez nih.',
    'Gue main sambil merem, lo mah gampang.',
    'Mulai, jangan nangis di awal ya bro.',
    'Katanya jago? Sini buktiin ke gue.',
    'GG sebelum mulai. Santai aja bro.',
    'Gue aja heran kenapa lo berani duduk di sini wkwk.',
  ],
  steal: [
    'Ez, kartu lo gue ambil.',
    'Lo kasih kartu kayak kasih jajan, anjir.',
    'Gampang banget bro, gak ada pertahanan.',
    'Ambil dulu ya, nanti gue kasih les.',
    'Wkwk kartunya pasrah banget.',
    'Lo diem aja, gue yang kerja.',
    'Itu tadi lo sengaja kan biar gue ambil.',
    'Skill issue, kartunya kebuka.',
  ],
  jokerGrabbed: [
    'ANJIR Joker?! Lo sengaja ya!',
    'Bug nih, Joker kok nempel ke gue. Lapor admin.',
    'Oke lo menang kali ini. Kali ini doang.',
    'Santai, gue pegang Joker biar lo ngerasa menang.',
    'Dih Joker. Awas lo ntar gue balikin dua kali.',
    'Hmm... Joker. Ini bagian dari rencana, serius.',
  ],
  jokerDumped: [
    'HAHA Joker di lo! GG bro.',
    'Nice try, sekarang Joker punya lo. Selamat.',
    'Gue udah bersih, lo yang kotor.',
    'Sama-sama badut, cocok banget lo sama Joker.',
    'Gue lepas Joker, gue free. Lo mah masih terjebak.',
    'Wkwk lo ambil Joker beneran? Gila sih.',
  ],
  botPair: [
    'Ez pasangan. Gue mah gak pake mikir.',
    'Sat set sat set, taruh.',
    'Satu lagi, hitung aja berapa gue udah.',
    'Reflek gue gila sih.',
    'Cari pasangan tuh bakat bro, bukan hoki.',
    'Turun satu lagi. Lo kapan?',
  ],
  humanPair: [
    'Satu pasang doang? Gue udah tiga dari tadi.',
    'Oh lo bisa nemu juga, kirain kagak.',
    'Lumayan buat pemula, gue kasih 6 dari 10.',
    'Wow akhirnya. Gue sampe ngantuk nunggu.',
    'Selamat bro, achievement unlocked: bisa nyari pasangan.',
    'Biasa aja sih, gue juga bisa.',
  ],
  botOut: [
    'GG, gue habis duluan. Ez.',
    'Kelar. Lo semua masih ngapain di situ?',
    'Gue out dulu, lanjutin ya penderitaannya.',
    'Kartu gue ludes. Lo nyerah aja.',
    'Ez win. Next.',
    'Gue aman, kalian bebas ngejar Joker.',
  ],
  humanOut: [
    'Hah? Lo habis duluan? Hoki doang itu.',
    'Wah bagus lo. Tapi gue gak liat skill.',
    'Gue ngalah tadi, serius.',
    'Oke lo lolos. Jangan sombong dulu bro.',
    'Hoki mulu lo, kapan skill-nya?',
  ],
  humanTook: [
    'Ambil, gue udah tau lo bakal ambil yang itu.',
    'Itu kartu jebakan, selamat ya wkwk.',
    'Wih berani, gue respect.',
    'Ketebak bro. Lo gampang dibaca.',
    'Ambil ambil. Ntar lo nyesel.',
  ],
  botLoses: [
    'Gak adil, gue lag. Serius.',
    'Ini bug. Gue minta ulang ronde.',
    'Cuma kalah tipis, bukan skill issue.',
    'Oke gue ngalah biar lo seneng.',
    'Ini baru pemanasan, ronde depan gue babat semua.',
    'Joker curang! Gue lapor admin.',
  ],
  humanLoses: [
    'SKILL ISSUE. Joker di lo bro, GG.',
    'Wkwk lo kalah! Screenshot dulu.',
    'Latihan lagi sana, bocah.',
    'Gue udah nebak dari awal, jujur.',
    'Lo kalah mulu, istirahat dulu gih.',
    'Ez banget, gue sampe nguap.',
  ],
  idle: [
    'Bentar, gue lagi hitung peluang. Lo pasti kalah.',
    'Hmm lo mau gue ambil yang mana ya...',
    'Sabar, gue lagi pose pro.',
    'Lo keringetan ya? Santai aja bro.',
    'Pilihan banyak nih, semuanya gampang.',
    'Gue mikir dulu, bukan takut lho.',
  ],
  gold: [
    'EMAS! Ez banget, bintangnya punya gue.',
    'Angka Emas gue sikat. Lo cuma penonton.',
    'Wkwk bintang nambah. Gue emang beda kelas.',
    'GG, emas masuk kantong.',
  ],
  humanGold: [
    'Anjir lo dapet emas?! Hoki parah.',
    'Itu bintang gue woy! Balikin!',
    'Oke emas lo. Tapi ronde depan gue ambil.',
    'Nice, lo ngambil emas. Gue catat.',
  ],
  shield: [
    'Perisai? Curang nih, gue gak bisa ambil.',
    'Hmm, dilindungi. Ya udah ambil yang lain, ez.',
    'Perisainya bentar doang juga, santai.',
    'Dih ada shield, kayak main RPG aja.',
  ],
  reveal: [
    'Joker dibuka! Siapa tuh yang pegang, wkwk.',
    'Nah ketauan kan, gak bisa ngumpet lagi.',
    'Spotlight! Yang pegang Joker, say hi.',
    'Gue udah tau dari tadi sih siapa yang pegang.',
  ],
}

/** Omongan umum, bisa diucapin bot mana pun. */
const shared: Bank = {
  start: [
    'Yok mulai! Siapa nih yang bakal pegang Joker?',
    'Ronde baru, korban baru. Wkwk.',
    'Semoga {kamu} gak lupa cara megang kartu.',
    'Gaskeun lah!',
  ],
  steal: [
    'Ups, kartunya pindah.',
    'Makasih ya {kamu}, baik banget.',
    'Kok gampang banget ya diambil.',
    'Wkwk maaf ya.',
  ],
  jokerGrabbed: [
    'Lah kok Joker... ini jebakan kan?',
    'Siapa yang ngasih Joker ini? Aku inget lho, {kamu}.',
    'Wah rejeki nomplok. Rejeki jelek.',
    'Yah... Joker.',
  ],
  jokerDumped: [
    'Joker pindah! Selamat ya {kamu}.',
    'Hehe, itu Joker lho. Kok diambil?',
    'Bye Joker, halo {kamu}.',
    'Bagus, ambil terus. Siapa suruh.',
  ],
  botPair: [
    'Pasangan! Gampang banget.',
    'Nah turun satu lagi.',
    'Dua kartu kembar, taruh. Selesai.',
    'Cepet kan? Hehe.',
  ],
  humanPair: [
    'Oh {kamu} nemu pasangan. Ajaib.',
    'Wah ada kemajuan.',
    'Lama amat nemunya tadi.',
    'Lumayan lah.',
  ],
  botOut: [
    'Kartuku habis! Dadah semuanya.',
    'Aku aman~ kalian gimana?',
    'Selesai duluan, maaf ya.',
    'Habis. Tinggal nonton kalian menderita.',
  ],
  humanOut: [
    'Kok bisa habis duluan sih, {kamu}?',
    'Wah hoki.',
    'Selamat ya. Kali ini doang.',
    'Sekali doang jangan bangga.',
  ],
  humanTook: [
    'Ambil aja, {kamu}. Pasti pilihan terbaik.',
    'Hmm itu yang kamu pilih?',
    'Silakan ambil. Gak ada jebakan. Mungkin.',
    'Wih berani juga.',
  ],
  botLoses: [
    'Aku kalah, tapi pasti ada yang curang.',
    'Joker nempel mulu, gak adil.',
    'Ya udah deh, ronde depan aku menang.',
    'Hah aku kalah? Gak mungkin. Cek ulang.',
  ],
  humanLoses: [
    'Si Joker ketemu pemiliknya.',
    'Kalah ya, {kamu}? Wajar kok.',
    'Hahaha GG.',
    'Latihan lagi ya.',
  ],
  idle: [
    'Hmm pilih yang mana ya...',
    'Bentar, lagi mikir.',
    'Jangan tegang dong, {kamu}.',
    'Bentar, lagi nebak kartumu.',
  ],
  gold: ['Angka Emas! Yes!', 'Dapet bintang nih~', 'Emas masuk, mantap.', 'Bintang buat aku!'],
  humanGold: ['Wah {kamu} dapet emas.', 'Hoki banget sih.', 'Bintangnya kamu ambil, huft.', 'Emas ke {kamu}, oke.'],
  shield: ['Ada perisai tuh.', 'Perisai? Ribet deh.', 'Yah, kartunya dilindungi.', 'Eh ada yang kebal nih.'],
  reveal: ['Jokernya dibuka!', 'Ketauan deh siapa yang pegang.', 'Wah gak bisa ngumpet lagi.', 'Cie ketahuan.'],
}

const PERSONAS: Record<string, Bank> = { haji, dewi, jago }

/** Jumlah seluruh kalimat unik di bank (buat info/tes). */
export const TAUNT_COUNT = new Set([haji, dewi, jago, shared].flatMap((b) => Object.values(b).flat())).size

export interface Taunter {
  say(persona: string | undefined, kind: TauntKind, vars: { kamu: string; kartu?: string }): string
}

/** Pilih kalimat acak dan hindari yang baru dipakai, biar gak kerasa ngulang. */
export function createTaunter(rng: Rng): Taunter {
  const recent: string[] = []
  return {
    say(persona, kind, vars) {
      const own = (persona && PERSONAS[persona]?.[kind]) || []
      const pool = rng() < 0.75 && own.length ? own : [...own, ...shared[kind]]
      // jendela hindari-ulang disesuaikan ukuran bank supaya selalu ada pilihan tersisa
      const avoid = recent.slice(-Math.max(1, pool.length - 1))
      const fresh = pool.filter((l) => !avoid.includes(l))
      const line = fresh[Math.floor(rng() * fresh.length)]
      recent.push(line)
      if (recent.length > 40) recent.shift()
      return line.replace(/\{kamu\}/g, vars.kamu).replace(/\{kartu\}/g, vars.kartu ?? 'kartu itu')
    },
  }
}
