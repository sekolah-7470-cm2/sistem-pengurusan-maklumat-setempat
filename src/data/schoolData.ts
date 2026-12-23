export interface Administrator {
  role: string;
  name: string;
  phone: string;
  note: string;
  isPrincipal?: boolean;
}

export interface TimelineEvent {
  id: number;
  year: string;
  title: string;
  desc: string;
}

export interface HistoricalLeader {
  id: number;
  name: string;
  category: 'Guru Besar' | 'Penolong Kanan' | 'AKP & PPM';
  role: string;
  period: string;
}

export type StaffUnit =
  | 'Pentadbir'
  | 'Sesi Pagi Perdana'
  | 'Sesi Pagi Pra'
  | 'Sesi Petang Perdana'
  | '2 Alam'
  | 'Guru Prasekolah Petang'
  | 'Guru PPKI Sesi Pagi'
  | 'AKP Pejabat Am'
  | 'PPM Prasekolah'
  | 'PPM PPKI';

export interface StaffMember {
  id: number;
  year: '2025' | '2026' | '2027';
  name: string;
  unit: StaffUnit;
  role: string;
  grade: string;
  gender: 'Lelaki' | 'Perempuan';
  categoryType: 'Guru' | 'AKP & PPM';
}

export interface EnrolmentRow {
  level: string;
  shortLabel: string;
  classes: number;
  boys: number;
  girls: number;
}

export type FloorKey = 'bawah' | 'aras1' | 'aras2';
export type RoomCategory = 'admin' | 'classroom' | 'facility' | 'outdoor';

export interface RoomData {
  id: string;
  floor: FloorKey;
  name: string;
  shortName: string;
  zone: string;
  category: RoomCategory;
  desc: string;
  facilities: string[];
  evacRoute: string;
  // 3D normalized coordinates relative to campus model center
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

export interface CanvaItem {
  id: number;
  title: string;
  category: string;
  url: string;
  desc: string;
}

export const SCHOOL_PROFILE = {
  name: 'SK Bahang, Penampang',
  code: 'XBA4128',
  grade: 'GRED A',
  type: 'Sekolah Rendah Harian (2 Sesi)',
  slogan: 'BONTUGAN SKB PEMACU KEMENJADIAN MURID',
  motto: 'BERILMU BERAMAL',
  address: 'Peti Surat 712, 89507 Penampang (Km 7, Jln Penampang Baru)',
  distanceInfo: '4.6 km dari PPD Penampang • 5 km dari Pekan Donggongon',
  phone: '088-723949',
  email: 'xba4128@moe.gov.my',
  foundedYear: '1996/97',
  foundedNote: 'Kg. Bahang, Km 7 Jln Penampang Baru (30 Tahun)',
  levelsSummary: '3 Aras (Pelan 2025) • Perdana, Blok Integrasi PPKI & Prasekolah',
};

export const ADMINISTRATORS: Administrator[] = [
  {
    role: 'Guru Besar',
    name: 'Tn. Lawrence Bin George (2026)',
    phone: '016-8017636',
    note: "Terdahulu: Pn. Hajah Sa'adiah binti Zakaria",
    isPrincipal: true,
  },
  {
    role: 'PK Pentadbiran',
    name: 'Pn. Emilia Soh @ Emilia Mad Ariffin',
    phone: '010-9827410',
    note: 'Rekod Awal: Pn. Mary Jusili',
  },
  {
    role: 'PK Hal Ehwal Murid (HEM)',
    name: 'Pn. Odette Oh Dee Leng',
    phone: '019-9400166',
    note: 'Kebajikan, Disiplin & Bantuan Murid',
  },
  {
    role: 'PK Kokurikulum',
    name: 'Pn. Laini Karihi',
    phone: '016-8016475',
    note: 'Rekod Awal: En. Abu Bakar bin Latip',
  },
  {
    role: 'PK Petang',
    name: 'En. Sopian bin Mohamad',
    phone: '010-2184253',
    note: 'Pengurusan Operasi Sesi Petang',
  },
  {
    role: 'PK Pendidikan Khas (PPKI)',
    name: 'Pn. Rohani Abdul Karim',
    phone: '011-2663 6221',
    note: 'Program Pendidikan Khas Integrasi',
  },
];

export const PIAGAM_PELANGGAN: string[] = [
  '1. Memastikan proses PdP berjalan dengan lancar, berkesan dan berkualiti mengikut jadual waktu yang ditetapkan.',
  '2. Melahirkan murid yang seimbang dan harmonis dari segi intelek, rohani, emosi dan jasmani berlandaskan Falsafah Pendidikan Kebangsaan.',
  '3. Memberikan peluang pendidikan yang adil dan saksama kepada semua murid termasuk Prasekolah dan Program Pendidikan Khas Integrasi (PPKI).',
  '4. Memastikan tahap keselamatan, kebersihan dan keceriaan kawasan sekolah sentiasa kondusif dan selamat.',
  '5. Menguruskan kebajikan, bantuan persekolahan dan hal ehwal murid dengan cekap, telus dan penuh tanggungjawab.',
  '6. Menyediakan program kokurikulum yang terancang bagi mencungkil bakat, potensi dan kepimpinan murid di peringkat daerah, negeri dan kebangsaan.',
  '7. Memberi layanan mesra, segera dan profesional kepada ibu bapa, penjaga serta masyarakat.',
  '8. Menjalin hubungan kerjasama strategik yang erat antara pihak sekolah, PIBG dan komuniti setempat.',
];

export const CREST_DEFINITIONS = [
  {
    title: 'Motto: "BERILMU BERAMAL"',
    desc: 'Ilmu pengetahuan yang dipelajari hendaklah diamalkan dalam kehidupan seharian demi kebaikan diri, agama, bangsa dan negara.',
  },
  {
    title: 'Obor Menyala',
    desc: 'Semangat perjuangan yang membara serta cahaya ilmu yang menerangi kehidupan murid ke arah kejayaan.',
  },
  {
    title: 'Buku Terbuka',
    desc: 'Simbol sumber ilmu pengetahuan, budaya membaca dan pendidikan sepanjang hayat sebagai teras akademik.',
  },
  {
    title: 'Tangkai Padi Kuning',
    desc: 'Asal-usul tapak sekolah di kawasan bekas sawah padi Kampung Bahang serta sifat rendah diri ("resmi padi").',
  },
  {
    title: 'Tiga Gegelung Bercantum',
    desc: 'Perpaduan erat antara tiga komponen utama: Sekolah (Guru), Ibu Bapa (PIBG) dan Murid.',
  },
  {
    title: 'Perisai Merah Tua & Putih',
    desc: 'Ketahanan jati diri & keberanian (Merah Tua) berteraskan keikhlasan dan kesucian hati (Putih).',
  },
];

export const FLAG_COLORS = [
  {
    name: 'Merah Tua (Maroon)',
    hex: '#8B1E24',
    desc: 'Keberanian, kegigihan, kecekalan dan semangat juang yang tinggi warga SK Bahang dalam mencapai kecemerlangan.',
  },
  {
    name: 'Putih',
    hex: '#FFFFFF',
    desc: 'Kesucian, keikhlasan, kejujuran serta keluhuran budi pekerti warga pendidik dan murid.',
  },
  {
    name: 'Kuning Emas',
    hex: '#EAB308',
    desc: 'Kedaulatan undang-undang, kepatuhan kepada peraturan sekolah serta cita-cita murni ke arah kegemilangan.',
  },
];

export const INITIAL_TIMELINE: TimelineEvent[] = [
  {
    id: 1,
    year: '1995 – 1996',
    title: 'Penubuhan Awal di Kampung Bahang',
    desc: 'Sekolah dibina di kawasan bekas sawah padi Kampung Bahang, Km 7 Jalan Penampang Baru. Tahun 1996 tertera pada lencana rasmi sebagai simbol kelahiran sekolah.',
  },
  {
    id: 2,
    year: '1996 / 1997',
    title: 'Pengoperasian Rasmi Sesi Pertama',
    desc: 'Memulakan operasi sebagai Sekolah Rendah Harian (Kod XBA4128) bagi menampung keperluan pendidikan komuniti Penampang dan Donggongon.',
  },
  {
    id: 3,
    year: '2004 – 2012',
    title: 'Perluasan Prasekolah & Integrasi PPKI',
    desc: 'Penubuhan kelas Prasekolah (sesi pagi & petang) serta Blok Program Pendidikan Khas Integrasi (PPKI) bagi pendidikan inklusif.',
  },
  {
    id: 4,
    year: '2018 – 2023',
    title: 'Pembangunan Dewan Tan Sri Bernard & Prasarana 3 Aras',
    desc: 'Naik taraf prasarana blok utama 3 aras, Padang Gana Bontugan, Linimput Pitimungan, Longkod Pinsingilaan serta Dewan Tan Sri Bernard.',
  },
  {
    id: 5,
    year: '2025 – 2026',
    title: 'Era Digital & Slogan "Bontugan SKB"',
    desc: 'Diterajui Guru Besar Tn. Lawrence Bin George bersama 74 warga kerja (64 Guru, 10 AKP/PPM) dan 925 murid merentasi 2 sesi dengan pelan keselamatan kampus 2025.',
  },
];

export const HISTORICAL_LEADERS: HistoricalLeader[] = [
  { id: 1, name: 'Tn. Lawrence Bin George', category: 'Guru Besar', role: 'Guru Besar (Semasa)', period: '2026 – Kini' },
  { id: 2, name: "Pn. Hajah Sa'adiah binti Zakaria", category: 'Guru Besar', role: 'Mantan Guru Besar', period: 'Terdahulu (hingga 2025)' },
  { id: 3, name: 'Mantan Guru Besar Terawal SK Bahang', category: 'Guru Besar', role: 'Perintis Kepimpinan Sekolah', period: '1996 – 2003' },
  { id: 4, name: 'Pn. Emilia Soh @ Emilia Mad Ariffin', category: 'Penolong Kanan', role: 'PK Pentadbiran (Semasa)', period: 'Kini' },
  { id: 5, name: 'Pn. Mary Jusili', category: 'Penolong Kanan', role: 'PK Pentadbiran (Rekod Awal)', period: 'Rekod Awal' },
  { id: 6, name: 'Pn. Odette Oh Dee Leng', category: 'Penolong Kanan', role: 'PK Hal Ehwal Murid (HEM)', period: 'Kini' },
  { id: 7, name: 'Pn. Laini Karihi', category: 'Penolong Kanan', role: 'PK Kokurikulum (Semasa)', period: 'Kini' },
  { id: 8, name: 'En. Abu Bakar bin Latip', category: 'Penolong Kanan', role: 'PK Kokurikulum (Rekod Awal)', period: 'Rekod Awal' },
  { id: 9, name: 'En. Sopian bin Mohamad', category: 'Penolong Kanan', role: 'PK Petang (Semasa)', period: 'Kini' },
  { id: 10, name: 'Pn. Rohani Abdul Karim', category: 'Penolong Kanan', role: 'PK Pendidikan Khas (PPKI)', period: 'Kini' },
  { id: 11, name: 'Ketua Pembantu Tadbir & AKP Pejabat Am (3 Orang)', category: 'AKP & PPM', role: 'Pentadbiran Pejabat Am (Gred N1/N2)', period: '2025 – 2026' },
  { id: 12, name: 'Pembantu Pengurusan Murid (PPM) Prasekolah (4 Orang)', category: 'AKP & PPM', role: 'PPM Prasekolah Pagi & Petang', period: '2025 – 2026' },
  { id: 13, name: 'Pembantu Pengurusan Murid (PPM) PPKI (5 Orang)', category: 'AKP & PPM', role: 'PPM Program Pendidikan Khas Integrasi', period: '2025 – 2026' },
  { id: 14, name: 'Pembantu Operasi / Am (Gred H1)', category: 'AKP & PPM', role: 'Operasi & Penyelenggaraan Kampus', period: '2026' },
];

export const STAFF_SUMMARY_2026 = {
  total: 74,
  teachers: 64,
  akpAndPpm: 10,
  male: 12,
  female: 62,
  muslim: 36,
  nonMuslim: 38,
  grades: [
    { grade: 'DG6', count: 1 },
    { grade: 'DG7', count: 1 },
    { grade: 'DG8', count: 2 },
    { grade: 'DG9', count: 19 },
    { grade: 'DG10', count: 38 },
    { grade: 'DG11', count: 3 },
    { grade: 'N1', count: 3 },
    { grade: 'N2', count: 6 },
    { grade: 'H1', count: 1 },
  ],
  unitsSummary: [
    { unit: 'Pentadbir', count: 6 },
    { unit: 'Sesi Pagi Perdana', count: 21 },
    { unit: 'Sesi Pagi Pra', count: 3 },
    { unit: 'Sesi Petang Perdana', count: 22 },
    { unit: '2 Alam', count: 1 },
    { unit: 'Guru Prasekolah Petang', count: 1 },
    { unit: 'Guru PPKI Sesi Pagi', count: 10 },
    { unit: 'AKP Pejabat Am', count: 3 },
    { unit: 'PPM Prasekolah', count: 4 },
    { unit: 'PPM PPKI', count: 5 },
  ],
};

export const INITIAL_STAFF_LIST: StaffMember[] = [
  // Pentadbir (6)
  { id: 1, year: '2026', name: 'Tn. Lawrence Bin George', unit: 'Pentadbir', role: 'Guru Besar', grade: 'DG6', gender: 'Lelaki', categoryType: 'Guru' },
  { id: 2, year: '2026', name: 'Pn. Emilia Soh @ Emilia Mad Ariffin', unit: 'Pentadbir', role: 'PK Pentadbiran', grade: 'DG7', gender: 'Perempuan', categoryType: 'Guru' },
  { id: 3, year: '2026', name: 'Pn. Odette Oh Dee Leng', unit: 'Pentadbir', role: 'PK Hal Ehwal Murid', grade: 'DG8', gender: 'Perempuan', categoryType: 'Guru' },
  { id: 4, year: '2026', name: 'Pn. Laini Karihi', unit: 'Pentadbir', role: 'PK Kokurikulum', grade: 'DG8', gender: 'Perempuan', categoryType: 'Guru' },
  { id: 5, year: '2026', name: 'En. Sopian bin Mohamad', unit: 'Pentadbir', role: 'PK Petang', grade: 'DG9', gender: 'Lelaki', categoryType: 'Guru' },
  { id: 6, year: '2026', name: 'Pn. Rohani Abdul Karim', unit: 'Pentadbir', role: 'PK Pendidikan Khas (PPKI)', grade: 'DG9', gender: 'Perempuan', categoryType: 'Guru' },
  // Sesi Pagi Perdana (representative roster + unit slots)
  { id: 7, year: '2026', name: 'Pn. Muliyati Timbang', unit: 'Sesi Pagi Perdana', role: 'Guru Muzik & Pencipta Lagu Sekolah', grade: 'DG10', gender: 'Perempuan', categoryType: 'Guru' },
  { id: 8, year: '2026', name: 'Ketua Panitia Bahasa Melayu (Tahap 2)', unit: 'Sesi Pagi Perdana', role: 'Guru Akademik Biasa', grade: 'DG9', gender: 'Perempuan', categoryType: 'Guru' },
  { id: 9, year: '2026', name: 'Ketua Panitia Bahasa Inggeris (Tahap 2)', unit: 'Sesi Pagi Perdana', role: 'Guru Akademik Biasa', grade: 'DG10', gender: 'Perempuan', categoryType: 'Guru' },
  { id: 10, year: '2026', name: 'Penyelaras Makmal ICT & Digital', unit: 'Sesi Pagi Perdana', role: 'Guru Penyelaras Bestari / ICT', grade: 'DG10', gender: 'Lelaki', categoryType: 'Guru' },
  { id: 11, year: '2026', name: 'Guru Bimbingan & Kaunseling', unit: '2 Alam', role: 'Guru Bimbingan & Kaunseling (2 Alam)', grade: 'DG9', gender: 'Perempuan', categoryType: 'Guru' },
  { id: 12, year: '2026', name: 'Guru Prasekolah Sesi Pagi (3 Orang)', unit: 'Sesi Pagi Pra', role: 'Guru Prasekolah Pagi', grade: 'DG10', gender: 'Perempuan', categoryType: 'Guru' },
  { id: 13, year: '2026', name: 'Barisan Guru Sesi Petang Perdana (22 Orang)', unit: 'Sesi Petang Perdana', role: 'Guru Akademik Tahap 1', grade: 'DG10', gender: 'Perempuan', categoryType: 'Guru' },
  { id: 14, year: '2026', name: 'Guru Prasekolah Sesi Petang', unit: 'Guru Prasekolah Petang', role: 'Guru Prasekolah Petang', grade: 'DG10', gender: 'Perempuan', categoryType: 'Guru' },
  { id: 15, year: '2026', name: 'Barisan Guru PPKI Sesi Pagi (10 Orang)', unit: 'Guru PPKI Sesi Pagi', role: 'Guru Pendidikan Khas', grade: 'DG10', gender: 'Perempuan', categoryType: 'Guru' },
  { id: 16, year: '2026', name: 'Anggota Kumpulan Pelaksana Pejabat Am (3 Orang)', unit: 'AKP Pejabat Am', role: 'Pembantu Tadbir / Operasi', grade: 'N1 / H1', gender: 'Perempuan', categoryType: 'AKP & PPM' },
  { id: 17, year: '2026', name: 'Pembantu Pengurusan Murid Prasekolah (4 Orang)', unit: 'PPM Prasekolah', role: 'PPM Prasekolah', grade: 'N2', gender: 'Perempuan', categoryType: 'AKP & PPM' },
  { id: 18, year: '2026', name: 'Pembantu Pengurusan Murid PPKI (5 Orang)', unit: 'PPM PPKI', role: 'PPM Pendidikan Khas', grade: 'N2', gender: 'Perempuan', categoryType: 'AKP & PPM' },
  // 2025 & 2027 entries
  { id: 19, year: '2025', name: "Pn. Hajah Sa'adiah binti Zakaria", unit: 'Pentadbir', role: 'Guru Besar (2025)', grade: 'DG6', gender: 'Perempuan', categoryType: 'Guru' },
  { id: 20, year: '2025', name: 'Pn. Emilia Soh @ Emilia Mad Ariffin', unit: 'Pentadbir', role: 'PK Pentadbiran', grade: 'DG7', gender: 'Perempuan', categoryType: 'Guru' },
  { id: 21, year: '2025', name: 'En. Sopian bin Mohamad', unit: 'Pentadbir', role: 'PK Petang', grade: 'DG9', gender: 'Lelaki', categoryType: 'Guru' },
  { id: 22, year: '2027', name: 'Tn. Lawrence Bin George', unit: 'Pentadbir', role: 'Guru Besar (Unjuran 2027)', grade: 'DG6', gender: 'Lelaki', categoryType: 'Guru' },
  { id: 23, year: '2027', name: 'Unjuran Pengisian Guru Baharu Tahap 1 & 2', unit: 'Sesi Pagi Perdana', role: 'Guru Akademik & ICT', grade: 'DG9 / DG10', gender: 'Perempuan', categoryType: 'Guru' },
];

export const ANTHEM_DATA = {
  title: 'LAGU SEKOLAH KEBANGSAAN BAHANG',
  composer: 'Puan Muliyati Timbang',
  mottoHighlight: 'Berilmu Serta Beramal',
  audioUrl:
    'https://www.google.com/goto?url=CAESZgHEIkXXhBlXBf6dmbXdY3ocdBSvXItvIbYny9wzopBtpEMlmnB5oX2ZEB6hOfY_d7hXjeiaZZS56xmiW46GIlcNAmaf5dasgKPQuu4MLqvDrw5wKrfmhCsrnny4YjAnHuC69a7n7g&gsessionid=254c6etb7QHjoSR__7RqDKs2klm_DMoFfPu7IYi7W1to3laWnYWszQ',
  stanzas: [
    [
      'SK BAHANG NAMA SEKOLAHKU',
      'BERDIRI MEGAH TERKENAL INDAH',
      'PARA PENDIDIK BIJAK TERPILIH',
      'RELA BERKORBAN DAN MENCURAH ILMU',
    ],
    [
      'KAMI PELAJAR YANG BERDISIPLIN',
      'MEMBINA TEKAD MAJUKAN DIRI',
      'MINDA CEMERLANG SEMPURNA IMAN',
      'MENCAPAI CITA DAN WAWASAN NEGARA',
    ],
    [
      'BERILMU SERTA BERAMAL',
      'LAFAZ MOTTO SUCI DAN MURNI',
      'SEKOLAH TERUNGGUL MENABUR JASA',
      'MELAHIR INSAN MULIA BERKETRAMPILAN',
    ],
    [
      'KAMI BERJANJI TAAT SETIA',
      'KEPADA GURU DAN IBU BAPA',
      'PERPADUAN MARI CIPTAKAN',
      'SEKOLAH TERCINTA MARI MASYHURKAN',
    ],
  ],
};

export const INITIAL_ENROLMENT: Record<'2025' | '2026' | '2027', EnrolmentRow[]> = {
  '2025': [
    { level: 'Perdana Sesi Pagi', shortLabel: 'Pagi', classes: 16, boys: 252, girls: 244 },
    { level: 'Perdana Sesi Petang', shortLabel: 'Petang', classes: 9, boys: 132, girls: 120 },
    { level: 'Prasekolah (Pagi & Petang)', shortLabel: 'Pra', classes: 4, boys: 44, girls: 42 },
    { level: 'PPKI (Pendidikan Khas)', shortLabel: 'PPKI', classes: 7, boys: 45, girls: 25 },
  ],
  '2026': [
    { level: 'Perdana Sesi Pagi', shortLabel: 'Pagi', classes: 17, boys: 258, girls: 250 },
    { level: 'Perdana Sesi Petang', shortLabel: 'Petang', classes: 9, boys: 132, girls: 124 },
    { level: 'Prasekolah (Pagi & Petang)', shortLabel: 'Pra', classes: 4, boys: 45, girls: 43 },
    { level: 'PPKI (Pendidikan Khas)', shortLabel: 'PPKI', classes: 7, boys: 47, girls: 26 },
  ],
  '2027': [
    { level: 'Perdana Sesi Pagi', shortLabel: 'Pagi', classes: 17, boys: 266, girls: 258 },
    { level: 'Perdana Sesi Petang', shortLabel: 'Petang', classes: 10, boys: 138, girls: 130 },
    { level: 'Prasekolah (Pagi & Petang)', shortLabel: 'Pra', classes: 4, boys: 46, girls: 44 },
    { level: 'PPKI (Pendidikan Khas)', shortLabel: 'PPKI', classes: 7, boys: 49, girls: 29 },
  ],
};

export const FLOOR_LABELS: Record<FloorKey, string> = {
  bawah: 'Aras Bawah (Ground Floor)',
  aras1: 'Aras 1 (First Floor)',
  aras2: 'Aras 2 (Second Floor)',
};

export const ROOMS_DATA: RoomData[] = [
  // ARAS BAWAH
  {
    id: 'pentadbiran',
    floor: 'bawah',
    name: 'Bilik Pentadbiran & Pejabat Am',
    shortName: 'Pentadbiran',
    zone: 'Management Street',
    category: 'admin',
    desc: 'Pusat pengurusan utama SK Bahang yang menempatkan Pejabat Am, Bilik Guru Besar, Bilik Penolong Kanan, Bilik Fail & Rekod serta kaunter urusan rasmi.',
    facilities: ['Pejabat Am & Kaunter Rasmi', 'Bilik Guru Besar (Tn. Lawrence)', 'Bilik Penolong Kanan & Fail', 'Peti Alat Pemadam Api (APA)'],
    evacRoute: 'Keluar melalui Management Street menuju ke Dataran Hadapan (Assembly Point 2) atau Padang Gana Bontugan (Assembly Point 1).',
    x: -0.22, z: 0.14, w: 0.34, d: 0.16, h: 0.08,
  },
  {
    id: 'dewan',
    floor: 'bawah',
    name: 'Dewan Tan Sri Bernard',
    shortName: 'Dewan Utama',
    zone: 'Zon Tengah',
    category: 'facility',
    desc: 'Dewan serbaguna utama bagi perhimpunan rasmi, majlis anugerah kecemerlangan, peperiksaan, sukan dalaman dan program komuniti PIBG.',
    facilities: ['Pentas Utama & Sistem PA', 'Ruang Perhimpunan Tertutup', '2 Pintu Keluar Kecemasan Lebar', 'Pili Bomba & APA Berhampiran'],
    evacRoute: 'Gunakan pintu keluar utama sisi dewan terus ke Padang Gana Bontugan (Assembly Point 1).',
    x: 0.22, z: 0.14, w: 0.36, d: 0.2, h: 0.11,
  },
  {
    id: 'integrasi',
    floor: 'bawah',
    name: 'Blok Integrasi PPKI & Prasekolah',
    shortName: 'PPKI & Pra',
    zone: 'Sayap Timur (Aras Bawah)',
    category: 'facility',
    desc: 'Menempatkan 4 kelas Prasekolah (88 murid) dan 7 kelas Program Pendidikan Khas Integrasi / PPKI (73 murid) dengan akses mesra OKU.',
    facilities: ['4 Bilik Prasekolah (Pagi & Petang)', '7 Bilik PPKI & Terapi', 'Tandas Mesra OKU & Ruang Makan', 'Laluan Landai (Ramp) Terus ke Luar'],
    evacRoute: 'Murid Prasekolah & PPKI dibimbing PPM keluar melalui laluan landai terus ke Padang Gana Bontugan (AP 1).',
    x: 0.24, z: -0.18, w: 0.34, d: 0.18, h: 0.08,
  },
  {
    id: 'padang',
    floor: 'bawah',
    name: 'Padang Gana Bontugan (Assembly Point 1)',
    shortName: 'Gana Bontugan',
    zone: 'Zon Terbuka Utara',
    category: 'outdoor',
    desc: 'Padang sukan utama sekolah ("Gana Bontugan") dan Zon Berkumpul Selamat Pertama (Assembly Point 1) semasa latihan atau kecemasan kebakaran.',
    facilities: ['Trek & Padang Bola Sepak', 'Zon Assembly Point 1 (Utama)', 'Papan Tanda Titik Berkumpul Mengikut Aliran', 'Akses Terbuka Kenderaan Bomba'],
    evacRoute: 'Zon selamat akhir. Semua guru kelas menyemak kehadiran murid berdasarkan buku rekod kedatangan.',
    x: -0.22, z: -0.22, w: 0.42, d: 0.24, h: 0.02,
  },
  {
    id: 'dropzone',
    floor: 'bawah',
    name: 'Dataran Hadapan & Dropzone (Assembly Point 2)',
    shortName: 'Dataran Hadapan',
    zone: 'Pintu Utama',
    category: 'outdoor',
    desc: 'Kawasan parkir pelawat, laluan turun/naik murid (Dropzone) dan Zon Berkumpul Selamat Kedua (Assembly Point 2) bagi staf pentadbiran.',
    facilities: ['Pondok Pengawal Keselamatan', 'Laluan Dropzone Berbumbung', 'Zon Assembly Point 2', 'Pili Bomba Utama Pintu Masuk'],
    evacRoute: 'Zon selamat kedua berhadapan Pejabat Am. Pastikan laluan masuk jentera bomba tidak terhalang.',
    x: 0.0, z: 0.34, w: 0.56, d: 0.11, h: 0.02,
  },

  // ARAS 1
  {
    id: 'linimput',
    floor: 'aras1',
    name: 'Linimput Pitimungan (Bilik Gerakan / Mesyuarat)',
    shortName: 'Linimput',
    zone: 'Blok Akademik (Aras 1)',
    category: 'admin',
    desc: 'Bilik mesyuarat dan taklimat rasmi sekolah yang dinamakan dengan identiti budaya tempatan Penampang ("Linimput Pitimungan").',
    facilities: ['Meja Persidangan & Projektor Pintar', 'Papan Informasi Data SPSMS', 'Pendingin Hawa & Sistem Audio'],
    evacRoute: 'Keluar ke koridor Aras 1, turun melalui Tangga Tengah terus ke Dataran Hadapan atau Padang Gana Bontugan.',
    x: -0.22, z: 0.14, w: 0.28, d: 0.14, h: 0.08,
  },
  {
    id: 'teachers',
    floor: 'aras1',
    name: 'Teachers Clique & Bilik BOSS (SPBT)',
    shortName: 'Teachers Clique',
    zone: 'Blok Akademik (Aras 1)',
    category: 'admin',
    desc: 'Bilik Guru Utama ("Teachers Clique") bagi penyelarasan PdP 64 guru serta Bilik Operasi Skim Pinjaman Buku Teks (BOSS).',
    facilities: ['Ruang Kerja Guru Pagi & Petang', 'Bilik Operasi SPBT (BOSS)', 'Ruang Cetak & Dokumentasi', 'Alat Pemadam Api di Pintu Tangga'],
    evacRoute: 'Turun melalui Tangga Timur atau Tangga Tengah menuju terus ke Padang Gana Bontugan (Assembly Point 1).',
    x: 0.16, z: 0.14, w: 0.34, d: 0.14, h: 0.08,
  },
  {
    id: 'wawasan4',
    floor: 'aras1',
    name: 'Bilik Darjah 4 Wawasan & Tahap 2',
    shortName: '4 Wawasan',
    zone: 'Sayap Kelas Aras 1',
    category: 'classroom',
    desc: 'Deretan bilik darjah Tahap 2 termasuk 4 Wawasan, kelas Tahun 4 & Tahun 5 Sesi Pagi serta Tahun 1 & 2 Sesi Petang.',
    facilities: ['Kelas 4 Wawasan & Seangkatan', 'Papan Putih Interaktif & Sudut Bacaan', 'Pelan Laluan Kecemasan di Pintu Kelas'],
    evacRoute: 'Beratur mengikut barisan, turun melalui tangga terdekat (Tangga Barat/Timur) tanpa berlari ke Padang Gana Bontugan.',
    x: -0.2, z: -0.14, w: 0.36, d: 0.14, h: 0.08,
  },
  {
    id: 'ictlab',
    floor: 'aras1',
    name: 'Makmal ICT & Pusat Akses Digital',
    shortName: 'ICT Lab',
    zone: 'Sayap Teknologi (Aras 1)',
    category: 'facility',
    desc: 'Makmal komputer dan pembelajaran digital murid SK Bahang bagi subjek TMK, Reka Bentuk & Teknologi serta literasi digital.',
    facilities: ['40 Stesen Komputer & Rangkaian', 'Papan Pintar & Projektor', 'Suis Pemutus Elektrik Kecemasan', 'Alat Pemadam Api CO2'],
    evacRoute: 'Matikan suis utama sekiranya selamat, keluar ke koridor dan turun melalui Tangga Timur ke Padang Gana Bontugan.',
    x: 0.24, z: -0.14, w: 0.28, d: 0.14, h: 0.08,
  },

  // ARAS 2
  {
    id: 'surau',
    floor: 'aras2',
    name: 'Surau Sekolah & Bilik Mozart Class',
    shortName: 'Surau & Mozart',
    zone: 'Sayap Barat (Aras 2)',
    category: 'facility',
    desc: 'Surau ibadah warga sekolah serta Bilik Muzik ("Mozart Class") tempat latihan lagu rasmi sekolah ciptaan Pn. Muliyati Timbang.',
    facilities: ['Ruang Solat & Tempat Wuduk', 'Mozart Class (Peralatan Muzik)', 'Ruang Simpanan Alatan Kesenian'],
    evacRoute: 'Turun segera melalui Tangga Barat ke Aras Bawah dan berkumpul di Padang Gana Bontugan (Assembly Point 1).',
    x: -0.22, z: 0.14, w: 0.32, d: 0.14, h: 0.08,
  },
  {
    id: 'longkod',
    floor: 'aras2',
    name: 'Longkod Pinsingilaan (Pusat Sumber Sekolah)',
    shortName: 'Longkod PSS',
    zone: 'Zon Ilmu (Aras 2)',
    category: 'facility',
    desc: 'Pusat Sumber Sekolah ("Longkod Pinsingilaan") yang menghimpunkan koleksi buku rujukan, sudut NILAM dan ruang bacaan digital.',
    facilities: ['Koleksi Buku Fiksyen & Rujukan', 'Sudut Bacaan NILAM', 'Ruang Tayangan & Aktiviti PSS'],
    evacRoute: 'Keluar melalui pintu utama PSS ke koridor Aras 2, turun Tangga Tengah terus ke Padang Gana Bontugan.',
    x: 0.2, z: 0.14, w: 0.34, d: 0.14, h: 0.08,
  },
  {
    id: 'tahun6',
    floor: 'aras2',
    name: 'Bilik Darjah Tahun 5 & Tahun 6',
    shortName: 'Kelas Thn 5 & 6',
    zone: 'Sayap Kelas Aras 2',
    category: 'classroom',
    desc: 'Deretan bilik darjah murid senior Tahun 5 dan Tahun 6 serta Bilik Pemulihan Khas dan Bilik Sains.',
    facilities: ['6 Bilik Darjah Tahun 5 & 6', 'Makmal Sains Rendah', 'Sudut Informasi Kecemasan Aras 2'],
    evacRoute: 'Murid tahun 5 & 6 turun dengan tenang melalui Tangga Barat dan Tangga Timur ke Padang Gana Bontugan.',
    x: 0.0, z: -0.14, w: 0.64, d: 0.14, h: 0.08,
  },
];

export const ECOSYSTEM_INTEGRATIONS = [
  {
    name: '1. Pangkalan Data Awan Supabase',
    status: 'Skema SQL: spsms_state (school_code, payload jsonb)',
    desc: 'Menyimpan profil sekolah, sejarah, direktori 74 staf dan enrolmen 925 murid secara masa nyata merentasi peranti.',
  },
  {
    name: '2. Hab Visual & Embed Canva Education',
    status: '3 Reka Bentuk Rasmi Terpaut',
    desc: 'Profil Korporat SK Bahang 2026, Infografik Pelan Laluan Kecemasan ke Padang Gana Bontugan, dan Carta Organisasi 74 Warga Kerja.',
  },
  {
    name: '3. Penerbitan Web Pantas GitHub Pages',
    status: 'Sokongan Eksport JSON & Akses 24/7',
    desc: 'Membolehkan warga sekolah dan ibu bapa mengakses SPSMS dari mana-mana pelayar desktop atau peranti XR.',
  },
];

export interface PersistedSchoolState {
  timeline: TimelineEvent[];
  staffList: StaffMember[];
  enrolment: Record<'2025' | '2026' | '2027', EnrolmentRow[]>;
}

const STORAGE_KEY = 'spsms_sk_bahang_xr_state_v1';

export function loadPersistedState(): PersistedSchoolState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedSchoolState>;
      return {
        timeline: Array.isArray(parsed.timeline) && parsed.timeline.length > 0 ? parsed.timeline : [...INITIAL_TIMELINE],
        staffList: Array.isArray(parsed.staffList) && parsed.staffList.length > 0 ? parsed.staffList : [...INITIAL_STAFF_LIST],
        enrolment: parsed.enrolment ?? structuredClone(INITIAL_ENROLMENT),
      };
    }
  } catch {
    // Ignore storage read errors and fall back to defaults.
  }
  return {
    timeline: [...INITIAL_TIMELINE],
    staffList: [...INITIAL_STAFF_LIST],
    enrolment: structuredClone(INITIAL_ENROLMENT),
  };
}

export function savePersistedState(state: PersistedSchoolState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors.
  }
}
