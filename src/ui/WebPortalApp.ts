import {
  ADMINISTRATORS,
  ANTHEM_DATA,
  CREST_DEFINITIONS,
  ECOSYSTEM_INTEGRATIONS,
  FLAG_COLORS,
  FLOOR_LABELS,
  FloorKey,
  HISTORICAL_LEADERS,
  INITIAL_ENROLMENT,
  INITIAL_STAFF_LIST,
  INITIAL_TIMELINE,
  PIAGAM_PELANGGAN,
  PersistedSchoolState,
  ROOMS_DATA,
  RoomData,
  SCHOOL_PROFILE,
  STAFF_SUMMARY_2026,
  loadPersistedState,
  savePersistedState,
} from '../data/schoolData.ts';
import {
  SUPABASE_SETUP_SQL,
  SUPABASE_TABLE,
  fetchSchoolState,
  getSupabaseHostLabel,
  isSupabaseConfigured,
  pushSchoolState,
  testSupabaseConnection,
} from '../data/supabaseClient.ts';
import {AnthemPlayer} from '../scene/AnthemPlayer.ts';
import {
  CameraPreset,
  CampusModel3D,
  FloorViewMode,
} from '../scene/CampusModel3D.ts';
import {EnrolmentChart3D} from '../scene/EnrolmentChart3D.ts';

export type ModuleKey =
  | 'dashboard'
  | 'sejarah'
  | 'direktori'
  | 'lagu'
  | 'statistik'
  | 'pelan'
  | 'integrasi';

const CREST_IMAGE_PATH = '/assets/aistudio/image_9e7b1a5a.png';

const MODULES: Array<{key: ModuleKey; num: string; label: string; subtitle: string}> = [
  {
    key: 'dashboard',
    num: '01',
    label: 'Profil & Pentadbir',
    subtitle: 'Identiti Rasmi, Pentadbir, Piagam Pelanggan & Lencana Sekolah',
  },
  {
    key: 'sejarah',
    num: '02',
    label: 'Sejarah & Mantan',
    subtitle: 'Kronologi Penubuhan 1995–2026 & Arkib Kepimpinan',
  },
  {
    key: 'direktori',
    num: '03',
    label: 'Direktori Staf',
    subtitle: '74 Warga Kerja (64 Guru & 10 AKP/PPM) Tahun 2025–2027',
  },
  {
    key: 'lagu',
    num: '04',
    label: 'Lagu Sekolah',
    subtitle: 'Lagu Sekolah Kebangsaan Bahang · Ciptaan Pn. Muliyati Timbang',
  },
  {
    key: 'statistik',
    num: '05',
    label: 'Statistik Murid',
    subtitle: 'Analisis Enrolmen 925 Murid Semasa & Unjuran 2025–2027',
  },
  {
    key: 'pelan',
    num: '06',
    label: 'Pelan & Kecemasan',
    subtitle: 'Pelan Interaktif 3 Aras & Laluan Pengungsian ke Assembly Point',
  },
  {
    key: 'integrasi',
    num: '07',
    label: 'Ekosistem Awan',
    subtitle: 'Integrasi Supabase, Canva Education & Eksport Data JSON',
  },
];

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  textContent?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (textContent !== undefined) node.textContent = textContent;
  return node;
}

export class WebPortalApp {
  private root: HTMLElement;
  private state: PersistedSchoolState;
  private activeModule: ModuleKey = 'dashboard';
  private sidebarOpen = false;

  // Module UI states
  private historyCategory: 'Semua' | 'Guru Besar' | 'Penolong Kanan' | 'AKP & PPM' = 'Semua';
  private staffYear: '2025' | '2026' | '2027' = '2026';
  private staffUnitFilter: 'Semua' | 'Pentadbir' | 'Pagi' | 'Petang' | 'Pra & PPKI' | 'AKP & PPM' = 'Semua';
  private staffSearchQuery = '';
  private statsYear: '2025' | '2026' | '2027' = '2026';
  private floorView: FloorViewMode = 'all';
  private selectedRoomId = 'pentadbiran';
  private emergencyMode = false;
  private labelsVisible = true;
  private activeCameraPreset: CameraPreset = 'iso';
  private roomSearchQuery = '';

  // Audio player
  private anthemPlayer: AnthemPlayer;
  private anthemStatusText = 'Sedia dimainkan — Ciptaan Puan Muliyati Timbang';
  private activeStanza = -1;

  // Cloud sync state (Supabase)
  private supabaseTone: 'idle' | 'ok' | 'warn' | 'err' = 'idle';
  private supabaseMessage = isSupabaseConfigured()
    ? 'Menyemak sambungan Supabase...'
    : 'Konfigurasi Supabase belum ditetapkan dalam pemboleh ubah persekitaran.';
  private supabaseLastSync: string | null = null;
  private supabaseBusy = false;

  // Persistent interactive Three.js instances
  private campusModel: CampusModel3D | null = null;
  private enrolmentChart: EnrolmentChart3D | null = null;

  // Shell DOM refs
  private sidebarEl!: HTMLElement;
  private scrimEl!: HTMLElement;
  private topbarTitleEl!: HTMLElement;
  private contentEl!: HTMLElement;
  private navButtons = new Map<ModuleKey, HTMLButtonElement>();

  constructor(root: HTMLElement) {
    this.root = root;
    this.state = loadPersistedState();
    this.anthemPlayer = new AnthemPlayer((status) => {
      this.anthemStatusText = status.statusText;
      this.activeStanza = status.activeStanza;
      if (this.activeModule === 'lagu') {
        this.updateAnthemHighlights();
      }
    });

    this.buildShell();
    this.switchModule('dashboard');
    void this.syncFromSupabaseOnBoot();
  }

  private formatSyncTime(iso: string | null): string {
    if (!iso) return 'Tiada rekod penyegerakan lagi';
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toLocaleString('ms-MY', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }

  private persistAndSync(): void {
    savePersistedState(this.state);
    if (isSupabaseConfigured()) {
      void this.pushToSupabase(true);
    }
  }

  private updateSupabaseBannerDOM(): void {
    const banner = document.getElementById('supabase-sync-banner');
    if (banner) {
      banner.className = `sync-banner${
        this.supabaseTone === 'ok'
          ? ' is-ok'
          : this.supabaseTone === 'warn'
            ? ' is-warn'
            : this.supabaseTone === 'err'
              ? ' is-err'
              : ''
      }`;
      banner.textContent = this.supabaseMessage;
    }
    const syncMeta = document.getElementById('supabase-last-sync');
    if (syncMeta) {
      syncMeta.textContent = `Kemaskini terakhir: ${this.formatSyncTime(this.supabaseLastSync)}`;
    }
  }

  private async syncFromSupabaseOnBoot(): Promise<void> {
    if (!isSupabaseConfigured()) return;
    const result = await fetchSchoolState(SCHOOL_PROFILE.code);
    if (!result.ok) {
      this.supabaseTone = result.tableMissing ? 'warn' : 'err';
      this.supabaseMessage = result.tableMissing
        ? "Projek Supabase bersambung, tetapi jadual 'spsms_state' belum dicipta. Buka tab Ekosistem Awan untuk salin skrip SQL."
        : `Ralat membaca Supabase: ${result.error ?? 'Tidak diketahui'}`;
      this.updateSupabaseBannerDOM();
      return;
    }

    if (result.state) {
      this.state = result.state;
      savePersistedState(this.state);
      this.supabaseLastSync = result.updatedAt;
      this.supabaseTone = 'ok';
      this.supabaseMessage = 'Disambung ke Supabase — Data terkini telah dimuat turun.';
      if (this.activeModule === 'sejarah' || this.activeModule === 'direktori' || this.activeModule === 'statistik') {
        const activeTag = document.activeElement?.tagName;
        if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA') {
          this.switchModule(this.activeModule);
        }
      } else {
        this.updateSupabaseBannerDOM();
      }
    } else {
      this.supabaseTone = 'ok';
      this.supabaseMessage =
        "Disambung ke Supabase — Jadual 'spsms_state' bersedia tetapi belum mempunyai rekod XBA4128.";
      this.updateSupabaseBannerDOM();
    }
  }

  private async pushToSupabase(silent: boolean): Promise<void> {
    if (!isSupabaseConfigured()) {
      this.supabaseTone = 'warn';
      this.supabaseMessage = 'Konfigurasi Supabase belum ditetapkan.';
      this.updateSupabaseBannerDOM();
      return;
    }
    if (!silent) {
      this.supabaseBusy = true;
      this.supabaseTone = 'idle';
      this.supabaseMessage = 'Menghantar data terkini ke Supabase...';
      this.updateSupabaseBannerDOM();
    }
    const result = await pushSchoolState(SCHOOL_PROFILE.code, this.state);
    this.supabaseBusy = false;
    if (!result.ok) {
      this.supabaseTone = result.tableMissing ? 'warn' : 'err';
      this.supabaseMessage = result.tableMissing
        ? "Data disimpan setempat. Cipta jadual 'spsms_state' terlebih dahulu menggunakan skrip SQL di bawah."
        : `Gagal menyegerak ke Supabase: ${result.error ?? 'Tidak diketahui'}`;
      this.updateSupabaseBannerDOM();
      return;
    }
    this.supabaseLastSync = result.updatedAt ?? new Date().toISOString();
    this.supabaseTone = 'ok';
    this.supabaseMessage = 'Data berjaya disimpan dan disegerakkan ke Supabase.';
    this.updateSupabaseBannerDOM();
  }

  private async pullFromSupabaseManual(): Promise<void> {
    if (!isSupabaseConfigured()) return;
    this.supabaseBusy = true;
    this.supabaseTone = 'idle';
    this.supabaseMessage = 'Memuat turun data terkini dari Supabase...';
    this.updateSupabaseBannerDOM();
    const result = await fetchSchoolState(SCHOOL_PROFILE.code);
    this.supabaseBusy = false;
    if (!result.ok) {
      this.supabaseTone = result.tableMissing ? 'warn' : 'err';
      this.supabaseMessage = result.tableMissing
        ? "Jadual 'spsms_state' belum wujud dalam Supabase. Jalankan skrip SQL di bawah sekali."
        : `Gagal memuat turun dari Supabase: ${result.error ?? 'Tidak diketahui'}`;
      this.updateSupabaseBannerDOM();
      return;
    }
    if (!result.state) {
      this.supabaseTone = 'warn';
      this.supabaseMessage =
        'Tiada rekod XBA4128 ditemui lagi di Supabase. Tekan "Hantar ke Supabase" untuk memuat naik data semasa.';
      this.updateSupabaseBannerDOM();
      return;
    }
    this.state = result.state;
    savePersistedState(this.state);
    this.supabaseLastSync = result.updatedAt;
    this.supabaseTone = 'ok';
    this.supabaseMessage = 'Data terkini berjaya dimuat turun daripada Supabase.';
    this.updateSupabaseBannerDOM();
  }

  private async checkSupabaseManual(): Promise<void> {
    if (!isSupabaseConfigured()) return;
    this.supabaseBusy = true;
    this.supabaseTone = 'idle';
    this.supabaseMessage = 'Menguji sambungan ke Supabase...';
    this.updateSupabaseBannerDOM();
    const result = await testSupabaseConnection(SCHOOL_PROFILE.code);
    this.supabaseBusy = false;
    if (!result.ok) {
      this.supabaseTone = result.tableMissing ? 'warn' : 'err';
      this.supabaseMessage = result.error ?? 'Gagal menghubungi Supabase.';
      this.updateSupabaseBannerDOM();
      return;
    }
    this.supabaseLastSync = result.updatedAt ?? this.supabaseLastSync;
    this.supabaseTone = 'ok';
    this.supabaseMessage = result.hasRow
      ? 'Sambungan aktif — Rekod sekolah XBA4128 ditemui dalam jadual spsms_state.'
      : 'Sambungan aktif — Jadual spsms_state bersedia. Tekan "Hantar ke Supabase" untuk simpan rekod awal.';
    this.updateSupabaseBannerDOM();
  }

  private buildShell(): void {
    this.root.innerHTML = '';

    const shell = el('div', 'app-shell');

    // Mobile drawer backdrop
    this.scrimEl = el('div', 'backdrop-scrim');
    this.scrimEl.addEventListener('click', () => this.toggleSidebar(false));
    shell.appendChild(this.scrimEl);

    // Sidebar
    this.sidebarEl = el('aside', 'sidebar');
    this.sidebarEl.setAttribute('aria-label', 'Navigasi Utama SPSMS');

    const brandPanel = el('div', 'brand-panel');
    const crestFrame = el('div', 'crest-frame');
    const crestImg = el('img');
    crestImg.src = CREST_IMAGE_PATH;
    crestImg.alt = 'Lencana Rasmi SK Bahang, Penampang';
    crestImg.setAttribute('referrerpolicy', 'no-referrer');
    crestFrame.appendChild(crestImg);

    const brandMeta = el('div', 'brand-meta');
    brandMeta.append(
      el('div', 'brand-kicker', 'SPSMS PORTAL'),
      el('div', 'brand-name', 'SK Bahang, Penampang'),
      el('div', 'brand-code mono', 'XBA4128 · GRED A')
    );
    brandPanel.append(crestFrame, brandMeta);
    this.sidebarEl.appendChild(brandPanel);

    const navList = el('nav', 'nav-list');
    for (const mod of MODULES) {
      const btn = el('button', 'nav-btn') as HTMLButtonElement;
      btn.type = 'button';
      btn.append(el('span', 'nav-index', mod.num), el('span', undefined, mod.label));
      btn.addEventListener('click', () => {
        this.toggleSidebar(false);
        this.switchModule(mod.key);
      });
      this.navButtons.set(mod.key, btn);
      navList.appendChild(btn);
    }
    this.sidebarEl.appendChild(navList);

    const sidebarFooter = el(
      'div',
      'sidebar-footer',
      `Motto: "${SCHOOL_PROFILE.motto}" · 74 Staf · 925 Murid`
    );
    this.sidebarEl.appendChild(sidebarFooter);
    shell.appendChild(this.sidebarEl);

    // Main workspace
    const workspace = el('div', 'workspace');

    // Top bar (3 zones)
    const topbar = el('header', 'topbar');
    const topbarLeft = el('div', 'topbar-left');

    const menuBtn = el('button', 'mobile-menu-btn', 'Menu');
    menuBtn.type = 'button';
    menuBtn.addEventListener('click', () => this.toggleSidebar(!this.sidebarOpen));

    this.topbarTitleEl = el('h1', 'topbar-title', 'Profil & Pentadbir');
    topbarLeft.append(menuBtn, this.topbarTitleEl);

    const topbarMeta = el(
      'div',
      'topbar-meta',
      `${SCHOOL_PROFILE.code} · Km 7 Jln Penampang Baru`
    );

    const topbarActionWrap = el('div', 'topbar-action');
    const quickEvacBtn = el('button', 'btn btn-danger', 'Pelan Kecemasan');
    quickEvacBtn.type = 'button';
    quickEvacBtn.addEventListener('click', () => {
      this.emergencyMode = true;
      this.switchModule('pelan');
    });
    topbarActionWrap.appendChild(quickEvacBtn);

    topbar.append(topbarLeft, topbarMeta, topbarActionWrap);
    workspace.appendChild(topbar);

    this.contentEl = el('main', 'content-area');
    workspace.appendChild(this.contentEl);

    shell.appendChild(workspace);
    this.root.appendChild(shell);
  }

  private toggleSidebar(open: boolean): void {
    this.sidebarOpen = open;
    this.sidebarEl.classList.toggle('is-open', open);
    this.scrimEl.classList.toggle('is-open', open);
  }

  private cleanup3DViewers(): void {
    if (this.campusModel) {
      this.campusModel.dispose();
      this.campusModel = null;
    }
    if (this.enrolmentChart) {
      this.enrolmentChart.dispose();
      this.enrolmentChart = null;
    }
  }

  public switchModule(key: ModuleKey): void {
    this.cleanup3DViewers();
    this.activeModule = key;

    const meta = MODULES.find((m) => m.key === key);
    if (meta) {
      this.topbarTitleEl.textContent = `${meta.num}. ${meta.label}`;
    }

    for (const [k, btn] of this.navButtons.entries()) {
      btn.classList.toggle('is-active', k === key);
    }

    this.contentEl.innerHTML = '';
    if (key === 'dashboard') this.renderDashboard();
    else if (key === 'sejarah') this.renderSejarah();
    else if (key === 'direktori') this.renderDirektori();
    else if (key === 'lagu') this.renderLagu();
    else if (key === 'statistik') this.renderStatistik();
    else if (key === 'pelan') this.renderPelan();
    else if (key === 'integrasi') this.renderIntegrasi();

    window.scrollTo({top: 0, behavior: 'auto'});
  }

  // =========================================================================
  // 01. PROFIL & PENTADBIR
  // =========================================================================
  private renderDashboard(): void {
    const hero = el('section', 'hero-card');
    const crestBox = el('div', 'hero-crest-box');
    const crestImg = el('img');
    crestImg.src = CREST_IMAGE_PATH;
    crestImg.alt = 'Lencana Rasmi SK Bahang Penampang';
    crestImg.setAttribute('referrerpolicy', 'no-referrer');
    crestBox.appendChild(crestImg);

    const heroInfo = el('div');
    heroInfo.append(
      el('h2', 'hero-title', `${SCHOOL_PROFILE.name} (${SCHOOL_PROFILE.code})`),
      el('p', 'hero-slogan', `${SCHOOL_PROFILE.slogan} · Motto: ${SCHOOL_PROFILE.motto}`),
      el(
        'div',
        'meta-line',
        `${SCHOOL_PROFILE.type} · ${SCHOOL_PROFILE.grade} · Alamat: ${SCHOOL_PROFILE.address}`
      ),
      el(
        'div',
        'meta-line',
        `${SCHOOL_PROFILE.distanceInfo} · Tel/Fax: ${SCHOOL_PROFILE.phone} · Emel: ${SCHOOL_PROFILE.email}`
      )
    );
    hero.append(crestBox, heroInfo);
    this.contentEl.appendChild(hero);

    // 4 KPI Cards
    const kpiGrid = el('section', 'kpi-grid');
    const kpis = [
      {label: 'Warga Kerja (2026)', value: '74', sub: '64 Guru · 10 AKP & PPM'},
      {label: 'Enrolmen Murid (2026)', value: '925', sub: 'Pagi 508 · Ptg 256 · Pra 88 · PPKI 73'},
      {label: 'Tahun Penubuhan', value: '1996/97', sub: '30 Tahun · Kg. Bahang, Penampang'},
      {label: 'Prasarana Kampus', value: '3 Aras', sub: 'Pelan 2025 · PPKI & Prasekolah'},
    ];
    for (const kpi of kpis) {
      const tile = el('div', 'kpi-tile');
      tile.append(
        el('div', 'kpi-label', kpi.label),
        el('div', 'kpi-value tabular-nums', kpi.value),
        el('div', 'kpi-sub', kpi.sub)
      );
      kpiGrid.appendChild(tile);
    }
    this.contentEl.appendChild(kpiGrid);

    // Administrators Table
    const adminCard = el('section', 'card');
    adminCard.append(
      el('h3', 'section-heading', 'Barisan Pentadbir Semasa'),
      el('p', 'section-sub', 'Jawatankuasa Pengurusan Tertinggi SK Bahang, Penampang')
    );
    const wrap = el('div', 'data-table-wrap');
    const table = el('table', 'data-table');
    const thead = el('thead');
    const headRow = el('tr');
    headRow.append(
      el('th', undefined, 'Jawatan'),
      el('th', undefined, 'Nama Pentadbir'),
      el('th', undefined, 'No. Telefon'),
      el('th', undefined, 'Catatan / Rekod Awal')
    );
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = el('tbody');
    for (const admin of ADMINISTRATORS) {
      const tr = el('tr');
      const roleTd = el('td');
      roleTd.style.fontWeight = '700';
      roleTd.textContent = admin.role;
      const phoneTd = el('td', 'mono');
      phoneTd.textContent = admin.phone;
      tr.append(
        roleTd,
        el('td', undefined, admin.name),
        phoneTd,
        el('td', undefined, admin.note)
      );
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    adminCard.appendChild(wrap);
    this.contentEl.appendChild(adminCard);

    // Two-column split: Piagam Pelanggan & Falsafah Lencana/Bendera
    const split = el('section', 'split-2');

    const piagamCard = el('div', 'card');
    piagamCard.append(
      el('h3', 'section-heading', 'Piagam Pelanggan (8 Ikrar Utama)'),
      el('p', 'section-sub', 'Komitmen perkhidmatan kepada murid, ibu bapa dan komuniti')
    );
    const piagamList = el('div', 'list-stack');
    for (const item of PIAGAM_PELANGGAN) {
      piagamList.appendChild(el('div', 'list-row', item));
    }
    piagamCard.appendChild(piagamList);

    const identityCard = el('div', 'card');
    identityCard.append(
      el('h3', 'section-heading', 'Falsafah Lencana & Warna Bendera'),
      el('p', 'section-sub', 'Tafsiran rasmi elemen perisai dan identiti sekolah')
    );
    const crestList = el('div', 'list-stack');
    for (const def of CREST_DEFINITIONS) {
      const row = el('div', 'list-row');
      const title = el('div', undefined, def.title);
      title.style.fontWeight = '700';
      row.append(title, el('div', 'meta-line', def.desc));
      crestList.appendChild(row);
    }
    for (const flag of FLAG_COLORS) {
      const row = el('div', 'list-row swatch-row');
      const swatch = el('span', 'color-swatch');
      swatch.style.backgroundColor = flag.hex;
      const body = el('div');
      const nameEl = el('div', undefined, `Warna Bendera: ${flag.name}`);
      nameEl.style.fontWeight = '700';
      body.append(nameEl, el('div', 'meta-line', flag.desc));
      row.append(swatch, body);
      crestList.appendChild(row);
    }
    identityCard.appendChild(crestList);

    split.append(piagamCard, identityCard);
    this.contentEl.appendChild(split);
  }

  // =========================================================================
  // 02. SEJARAH & MANTAN PENTADBIR
  // =========================================================================
  private renderSejarah(): void {
    // Timeline Card
    const timelineCard = el('section', 'card');
    timelineCard.append(
      el('h2', 'section-heading', 'Kronologi Sejarah Penubuhan (1995 – 2026)'),
      el('p', 'section-sub', 'Jejak pembangunan sekolah dari tapak bekas sawah padi Kampung Bahang hingga era digital')
    );

    const timelineList = el('div', 'list-stack');
    for (const item of this.state.timeline) {
      const row = el('div', 'list-row');
      const header = el('div', undefined, `${item.year} · ${item.title}`);
      header.style.fontWeight = '800';
      header.style.color = '#8b1e24';
      row.append(header, el('div', 'meta-line', item.desc));
      timelineList.appendChild(row);
    }
    timelineCard.appendChild(timelineList);

    const addForm = el('form', 'form-row');
    addForm.style.marginTop = '18px';
    const yearInput = el('input', 'text-input') as HTMLInputElement;
    yearInput.type = 'text';
    yearInput.maxLength = 40;
    yearInput.placeholder = 'Tahun (cth: 2026)';
    yearInput.setAttribute('aria-label', 'Tahun peristiwa');
    yearInput.style.maxWidth = '200px';

    const titleInput = el('input', 'text-input') as HTMLInputElement;
    titleInput.type = 'text';
    titleInput.maxLength = 160;
    titleInput.placeholder = 'Tajuk peristiwa baharu sekolah...';
    titleInput.setAttribute('aria-label', 'Tajuk peristiwa');

    const submitBtn = el('button', 'btn btn-primary', 'Tambah Peristiwa') as HTMLButtonElement;
    submitBtn.type = 'submit';

    addForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const yr = yearInput.value.trim().slice(0, 40);
      const title = titleInput.value.trim().slice(0, 160);
      if (!yr || !title) return;
      this.state.timeline.push({
        id: Date.now(),
        year: yr,
        title,
        desc: 'Rekod sejarah ditambah melalui Portal SPSMS SK Bahang.',
      });
      this.persistAndSync();
      this.switchModule('sejarah');
    });

    addForm.append(yearInput, titleInput, submitBtn);
    timelineCard.appendChild(addForm);
    this.contentEl.appendChild(timelineCard);

    // Historical Leaders Archive Card
    const leadersCard = el('section', 'card');
    leadersCard.append(
      el('h3', 'section-heading', 'Arkib Mantan Pentadbir, Guru Besar & AKP'),
      el('p', 'section-sub', 'Tapis senarai kepimpinan terdahulu dan semasa mengikut kategori perjawatan')
    );

    const categories: Array<'Semua' | 'Guru Besar' | 'Penolong Kanan' | 'AKP & PPM'> = [
      'Semua',
      'Guru Besar',
      'Penolong Kanan',
      'AKP & PPM',
    ];
    const filterGroup = el('div', 'btn-group');
    filterGroup.style.marginBottom = '16px';
    for (const cat of categories) {
      const btn = el(
        'button',
        `btn ${this.historyCategory === cat ? 'btn-active' : ''}`,
        cat
      ) as HTMLButtonElement;
      btn.type = 'button';
      btn.addEventListener('click', () => {
        this.historyCategory = cat;
        this.switchModule('sejarah');
      });
      filterGroup.appendChild(btn);
    }
    leadersCard.appendChild(filterGroup);

    const filtered =
      this.historyCategory === 'Semua'
        ? HISTORICAL_LEADERS
        : HISTORICAL_LEADERS.filter((l) => l.category === this.historyCategory);

    const wrap = el('div', 'data-table-wrap');
    const table = el('table', 'data-table');
    const thead = el('thead');
    const hr = el('tr');
    hr.append(
      el('th', undefined, 'Bil.'),
      el('th', undefined, 'Nama'),
      el('th', undefined, 'Kategori'),
      el('th', undefined, 'Jawatan'),
      el('th', undefined, 'Tempoh')
    );
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = el('tbody');
    filtered.forEach((leader, idx) => {
      const tr = el('tr');
      const numTd = el('td', 'mono', String(idx + 1));
      const nameTd = el('td', undefined, leader.name);
      nameTd.style.fontWeight = '700';
      tr.append(
        numTd,
        nameTd,
        el('td', undefined, leader.category),
        el('td', undefined, leader.role),
        el('td', 'mono', leader.period)
      );
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    leadersCard.appendChild(wrap);
    this.contentEl.appendChild(leadersCard);
  }

  // =========================================================================
  // 03. DIREKTORI STAF
  // =========================================================================
  private renderDirektori(): void {
    // Summary Card
    const summaryCard = el('section', 'card');
    const gradesSummary = STAFF_SUMMARY_2026.grades
      .map((g) => `${g.grade}: ${g.count}`)
      .join(' · ');
    summaryCard.append(
      el('h2', 'section-heading', 'Demografi & Gred Perjawatan (2026: 74 Staf)'),
      el(
        'div',
        'meta-line',
        `64 Guru · 10 AKP/PPM · Lelaki: ${STAFF_SUMMARY_2026.male} (16.2%) · Perempuan: ${STAFF_SUMMARY_2026.female} (83.8%) · Muslim ${STAFF_SUMMARY_2026.muslim} · Non-Muslim ${STAFF_SUMMARY_2026.nonMuslim}`
      ),
      el('div', 'meta-line mono', `Taburan Gred: ${gradesSummary}`)
    );
    this.contentEl.appendChild(summaryCard);

    // Filter & Table Card
    const dirCard = el('section', 'card');
    dirCard.append(
      el('h3', 'section-heading', 'Direktori Guru & Anggota Kumpulan Pelaksana'),
      el('p', 'section-sub', 'Pilih tahun, tapis mengikut unit atau cari nama dan gred jawatan')
    );

    const years: Array<'2025' | '2026' | '2027'> = ['2025', '2026', '2027'];
    const yearGroup = el('div', 'btn-group');
    yearGroup.style.marginBottom = '12px';
    for (const yr of years) {
      const btn = el(
        'button',
        `btn ${this.staffYear === yr ? 'btn-active' : ''}`,
        yr === '2026' ? 'Tahun 2026 (74 Staf)' : `Tahun ${yr}`
      ) as HTMLButtonElement;
      btn.type = 'button';
      btn.addEventListener('click', () => {
        this.staffYear = yr;
        this.switchModule('direktori');
      });
      yearGroup.appendChild(btn);
    }

    const units: Array<'Semua' | 'Pentadbir' | 'Pagi' | 'Petang' | 'Pra & PPKI' | 'AKP & PPM'> = [
      'Semua',
      'Pentadbir',
      'Pagi',
      'Petang',
      'Pra & PPKI',
      'AKP & PPM',
    ];
    const unitGroup = el('div', 'btn-group');
    unitGroup.style.marginBottom = '14px';
    for (const u of units) {
      const btn = el(
        'button',
        `btn ${this.staffUnitFilter === u ? 'btn-gold' : ''}`,
        u
      ) as HTMLButtonElement;
      btn.type = 'button';
      btn.addEventListener('click', () => {
        this.staffUnitFilter = u;
        this.switchModule('direktori');
      });
      unitGroup.appendChild(btn);
    }

    const searchInput = el('input', 'text-input') as HTMLInputElement;
    searchInput.type = 'search';
    searchInput.value = this.staffSearchQuery;
    searchInput.placeholder = 'Cari nama, unit atau gred (cth: Lawrence, DG10, PPKI)...';
    searchInput.setAttribute('aria-label', 'Cari staf');
    searchInput.style.width = '100%';
    searchInput.style.marginBottom = '14px';

    const tableContainer = el('div');
    const renderFilteredTable = () => {
      const q = this.staffSearchQuery.trim().toLowerCase();
      const filtered = this.state.staffList.filter((s) => {
        if (s.year !== this.staffYear) return false;
        if (this.staffUnitFilter === 'Pentadbir' && s.unit !== 'Pentadbir') return false;
        if (this.staffUnitFilter === 'Pagi' && !s.unit.includes('Pagi')) return false;
        if (this.staffUnitFilter === 'Petang' && !s.unit.includes('Petang')) return false;
        if (
          this.staffUnitFilter === 'Pra & PPKI' &&
          !s.unit.includes('Pra') &&
          !s.unit.includes('PPKI')
        ) {
          return false;
        }
        if (this.staffUnitFilter === 'AKP & PPM' && s.categoryType !== 'AKP & PPM') {
          return false;
        }
        if (q) {
          const hay = `${s.name} ${s.unit} ${s.role} ${s.grade}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      tableContainer.innerHTML = '';
      const countLine = el(
        'div',
        'meta-line',
        `Tahun ${this.staffYear} · Unit: ${this.staffUnitFilter} · ${filtered.length} rekod dipaparkan`
      );
      countLine.style.marginBottom = '10px';
      tableContainer.appendChild(countLine);

      if (filtered.length === 0) {
        tableContainer.appendChild(
          el('div', 'list-row', 'Tiada rekod staf ditemui bagi penapis atau carian ini.')
        );
        return;
      }

      const wrap = el('div', 'data-table-wrap');
      const table = el('table', 'data-table');
      const thead = el('thead');
      const hr = el('tr');
      hr.append(
        el('th', undefined, 'Bil.'),
        el('th', undefined, 'Nama'),
        el('th', undefined, 'Unit'),
        el('th', undefined, 'Jawatan'),
        el('th', undefined, 'Gred'),
        el('th', undefined, 'Jantina')
      );
      thead.appendChild(hr);
      table.appendChild(thead);

      const tbody = el('tbody');
      filtered.forEach((s, i) => {
        const tr = el('tr');
        const nameTd = el('td', undefined, s.name);
        nameTd.style.fontWeight = '700';
        tr.append(
          el('td', 'mono', String(i + 1)),
          nameTd,
          el('td', undefined, s.unit),
          el('td', undefined, s.role),
          el('td', 'mono', s.grade),
          el('td', undefined, s.gender)
        );
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      wrap.appendChild(table);
      tableContainer.appendChild(wrap);
    };

    searchInput.addEventListener('input', () => {
      this.staffSearchQuery = searchInput.value;
      renderFilteredTable();
    });

    renderFilteredTable();
    dirCard.append(yearGroup, unitGroup, searchInput, tableContainer);
    this.contentEl.appendChild(dirCard);

    // Add Staff Card
    const addCard = el('section', 'card');
    addCard.append(
      el('h3', 'section-heading', 'Tambah Rekod Staf Baharu'),
      el('p', 'section-sub', `Rekod akan disimpan secara setempat bagi Tahun ${this.staffYear}`)
    );
    const addForm = el('form', 'form-row');
    const nameIn = el('input', 'text-input') as HTMLInputElement;
    nameIn.maxLength = 140;
    nameIn.placeholder = 'Nama Penuh Staf...';
    nameIn.setAttribute('aria-label', 'Nama Penuh Staf');

    const roleIn = el('input', 'text-input') as HTMLInputElement;
    roleIn.maxLength = 140;
    roleIn.placeholder = 'Jawatan (cth: Guru Akademik DG10)';
    roleIn.setAttribute('aria-label', 'Jawatan Staf');

    const saveBtn = el('button', 'btn btn-primary', 'Simpan Rekod Staf') as HTMLButtonElement;
    saveBtn.type = 'submit';

    addForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = nameIn.value.trim().slice(0, 140);
      const role = roleIn.value.trim().slice(0, 140) || 'Guru Akademik';
      if (!name) return;
      this.state.staffList.unshift({
        id: Date.now(),
        year: this.staffYear,
        name,
        unit: 'Sesi Pagi Perdana',
        role,
        grade: 'DG10',
        gender: 'Perempuan',
        categoryType: 'Guru',
      });
      this.persistAndSync();
      this.switchModule('direktori');
    });

    addForm.append(nameIn, roleIn, saveBtn);
    addCard.appendChild(addForm);
    this.contentEl.appendChild(addCard);
  }

  // =========================================================================
  // 04. LAGU SEKOLAH
  // =========================================================================
  private renderLagu(): void {
    const headerCard = el('section', 'card');
    headerCard.append(
      el('h2', 'section-heading', ANTHEM_DATA.title),
      el(
        'p',
        'section-sub',
        `Ciptaan Lagu & Lirik: ${ANTHEM_DATA.composer} · Motto Utama: "${ANTHEM_DATA.mottoHighlight}"`
      )
    );

    const btnGroup = el('div', 'btn-group');
    btnGroup.style.marginBottom = '14px';

    const playOfficialBtn = el('button', 'btn btn-primary', 'Mainkan Audio Rasmi') as HTMLButtonElement;
    playOfficialBtn.type = 'button';
    playOfficialBtn.addEventListener('click', () => void this.anthemPlayer.toggleOfficialAudio());

    const playSynthBtn = el('button', 'btn btn-gold', 'Mainkan Melodi Sandaran') as HTMLButtonElement;
    playSynthBtn.type = 'button';
    playSynthBtn.addEventListener('click', () => this.anthemPlayer.toggleSynthMelody());

    const stopBtn = el('button', 'btn btn-danger', 'Hentikan Audio') as HTMLButtonElement;
    stopBtn.type = 'button';
    stopBtn.addEventListener('click', () => this.anthemPlayer.stop());

    btnGroup.append(playOfficialBtn, playSynthBtn, stopBtn);

    const statusBanner = el('div', 'status-banner', this.anthemStatusText);
    statusBanner.id = 'anthem-status-banner';

    headerCard.append(btnGroup, statusBanner);
    this.contentEl.appendChild(headerCard);

    const grid = el('section', 'stanza-grid');
    ANTHEM_DATA.stanzas.forEach((lines, idx) => {
      const box = el(
        'div',
        `stanza-box ${idx === 2 ? 'is-motto' : ''} ${this.activeStanza === idx ? 'is-playing' : ''}`
      );
      box.dataset.stanzaIdx = String(idx);
      box.append(
        el('div', 'stanza-title', idx === 2 ? `RANGKAP ${idx + 1} · MOTTO SEKOLAH` : `RANGKAP ${idx + 1}`),
        el('div', 'stanza-lines', lines.join('\n'))
      );
      grid.appendChild(box);
    });
    this.contentEl.appendChild(grid);
  }

  private updateAnthemHighlights(): void {
    const statusBanner = document.getElementById('anthem-status-banner');
    if (statusBanner) {
      statusBanner.textContent = this.anthemStatusText;
    }
    const boxes = this.contentEl.querySelectorAll<HTMLElement>('.stanza-box');
    boxes.forEach((box) => {
      const idx = Number(box.dataset.stanzaIdx);
      box.classList.toggle('is-playing', idx === this.activeStanza);
    });
  }

  // =========================================================================
  // 05. STATISTIK MURID (2025 – 2027)
  // =========================================================================
  private renderStatistik(): void {
    const controlsCard = el('section', 'card');
    controlsCard.append(
      el('h2', 'section-heading', 'Analisis Enrolmen & Unjuran Murid (2025 – 2027)'),
      el('p', 'section-sub', 'Pilih tahun untuk membandingkan enrolmen murid dan melaras data secara langsung')
    );

    const years: Array<'2025' | '2026' | '2027'> = ['2025', '2026', '2027'];
    const yrGroup = el('div', 'btn-group');
    for (const yr of years) {
      const label =
        yr === '2026' ? 'Tahun 2026 (Semasa: 925)' : yr === '2027' ? 'Unjuran 2027' : 'Tahun 2025';
      const btn = el(
        'button',
        `btn ${this.statsYear === yr ? 'btn-active' : ''}`,
        label
      ) as HTMLButtonElement;
      btn.type = 'button';
      btn.addEventListener('click', () => {
        this.statsYear = yr;
        this.switchModule('statistik');
      });
      yrGroup.appendChild(btn);
    }
    controlsCard.appendChild(yrGroup);
    this.contentEl.appendChild(controlsCard);

    const split = el('section', 'split-3d');

    // Table Card
    const tableCard = el('div', 'card');
    const rows = this.state.enrolment[this.statsYear];
    let totalClasses = 0;
    let totalBoys = 0;
    let totalGirls = 0;
    rows.forEach((r) => {
      totalClasses += r.classes;
      totalBoys += r.boys;
      totalGirls += r.girls;
    });
    const grandTotal = totalBoys + totalGirls;

    const summaryEl = el(
      'h3',
      'section-heading tabular-nums',
      `Tahun ${this.statsYear}: ${grandTotal} Murid (${totalClasses} Kelas)`
    );
    const subEl = el(
      'p',
      'section-sub tabular-nums',
      `Lelaki: ${totalBoys} · Perempuan: ${totalGirls}`
    );
    tableCard.append(summaryEl, subEl);

    const wrap = el('div', 'data-table-wrap');
    const table = el('table', 'data-table');
    const thead = el('thead');
    const hr = el('tr');
    hr.append(
      el('th', undefined, 'Aliran / Program'),
      el('th', 'num-col', 'Kelas'),
      el('th', 'num-col', 'Lelaki'),
      el('th', 'num-col', 'Perempuan'),
      el('th', 'num-col', 'Jumlah'),
      el('th', undefined, 'Pelarasan')
    );
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = el('tbody');
    rows.forEach((row, idx) => {
      const tr = el('tr');
      const levelTd = el('td', undefined, row.level);
      levelTd.style.fontWeight = '700';

      const actionTd = el('td');
      const adjGroup = el('div', 'btn-group');
      const minusBtn = el('button', 'btn btn-compact', '-1') as HTMLButtonElement;
      minusBtn.type = 'button';
      minusBtn.setAttribute('aria-label', `Kurangkan 1 murid bagi ${row.level}`);
      minusBtn.addEventListener('click', () => {
        row.boys = Math.max(0, row.boys - 1);
        this.persistAndSync();
        this.switchModule('statistik');
      });

      const plusBtn = el('button', 'btn btn-primary btn-compact', '+1') as HTMLButtonElement;
      plusBtn.type = 'button';
      plusBtn.setAttribute('aria-label', `Tambah 1 murid bagi ${row.level}`);
      plusBtn.addEventListener('click', () => {
        row.boys = Math.min(5000, row.boys + 1);
        this.persistAndSync();
        this.switchModule('statistik');
      });
      adjGroup.append(minusBtn, plusBtn);
      actionTd.appendChild(adjGroup);

      tr.append(
        levelTd,
        el('td', 'num-col', String(row.classes)),
        el('td', 'num-col', String(row.boys)),
        el('td', 'num-col', String(row.girls)),
        el('td', 'num-col', String(row.boys + row.girls)),
        actionTd
      );
      tbody.appendChild(tr);

      // Keep index clean
      void idx;
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    tableCard.appendChild(wrap);

    // 3D Chart Viewport Card (Pure WebGL OrbitControls, NO WebXR)
    const chartCard = el('div', 'card');
    chartCard.append(
      el('h3', 'section-heading', 'Carta Bar 3D Interaktif'),
      el('p', 'section-sub', 'Maroon: Pagi · Biru: Petang · Emas: Prasekolah · Hijau: PPKI')
    );
    const viewport = el('div', 'viewport-3d viewport-3d-chart');
    chartCard.append(
      viewport,
      el('div', 'viewport-hint', 'Seret untuk memusing carta 3D · Tatal tetikus untuk zum.')
    );

    split.append(tableCard, chartCard);
    this.contentEl.appendChild(split);

    this.enrolmentChart = new EnrolmentChart3D(viewport, rows);
  }

  // =========================================================================
  // 06. PELAN BANGUNAN 3D & LALUAN KECEMASAN
  // =========================================================================
  private renderPelan(): void {
    const topCard = el('section', 'card');
    topCard.append(
      el('h2', 'section-heading', 'Kawalan Aras & Keselamatan Kampus 3D'),
      el(
        'p',
        'section-sub',
        'Pilih pandangan semua 3 aras atau fokus satu aras, tukar sudut kamera, atau klik terus blok bilik pada model 3D'
      )
    );

    // Row 1: Floor View Mode
    const floorWrap = el('div', 'toolbar-section');
    floorWrap.appendChild(el('div', 'toolbar-label', 'Pilih Paparan Aras'));
    const floorGroup = el('div', 'btn-group');
    const floorButtons = new Map<FloorViewMode, HTMLButtonElement>();
    const modes: Array<{key: FloorViewMode; label: string}> = [
      {key: 'all', label: 'Semua 3 Aras (Cerai 3D)'},
      {key: 'bawah', label: 'Aras Bawah (G)'},
      {key: 'aras1', label: 'Aras 1'},
      {key: 'aras2', label: 'Aras 2'},
    ];

    const syncPelanHeading = () => {
      const heading = document.getElementById('campus-model-heading');
      if (heading) {
        heading.textContent =
          this.floorView === 'all'
            ? 'Model Kampus 3D · Semua 3 Aras (Pandangan Cerai)'
            : `Model Kampus 3D · ${FLOOR_LABELS[this.floorView]}`;
      }
      for (const [modeKey, btn] of floorButtons.entries()) {
        btn.className = `btn ${this.floorView === modeKey ? 'btn-active' : ''}`;
      }
    };

    for (const m of modes) {
      const btn = el(
        'button',
        `btn ${this.floorView === m.key ? 'btn-active' : ''}`,
        m.label
      ) as HTMLButtonElement;
      btn.type = 'button';
      btn.addEventListener('click', () => {
        this.floorView = m.key;
        this.campusModel?.setFloorView(m.key);
        syncPelanHeading();
      });
      floorButtons.set(m.key, btn);
      floorGroup.appendChild(btn);
    }
    floorWrap.appendChild(floorGroup);
    topCard.appendChild(floorWrap);

    // Row 2: Camera Presets, Labels & Emergency Route
    const toolWrap = el('div', 'toolbar-section');
    toolWrap.appendChild(el('div', 'toolbar-label', 'Sudut Kamera, Label & Keselamatan'));
    const toolGroup = el('div', 'btn-group');

    const camButtons = new Map<CameraPreset, HTMLButtonElement>();
    const presets: Array<{key: CameraPreset; label: string}> = [
      {key: 'iso', label: 'Isometrik'},
      {key: 'top', label: 'Dari Atas (Pelan)'},
      {key: 'front', label: 'Pandangan Hadapan'},
    ];
    for (const p of presets) {
      const btn = el(
        'button',
        `btn ${this.activeCameraPreset === p.key ? 'btn-gold' : ''}`,
        p.label
      ) as HTMLButtonElement;
      btn.type = 'button';
      btn.addEventListener('click', () => {
        this.activeCameraPreset = p.key;
        this.campusModel?.setCameraPreset(p.key);
        for (const [k, b] of camButtons.entries()) {
          b.className = `btn ${k === p.key ? 'btn-gold' : ''}`;
        }
      });
      camButtons.set(p.key, btn);
      toolGroup.appendChild(btn);
    }

    const labelBtn = el(
      'button',
      `btn ${this.labelsVisible ? 'btn-active' : ''}`,
      this.labelsVisible ? 'Label Bilik: Hidup' : 'Label Bilik: Sembunyi'
    ) as HTMLButtonElement;
    labelBtn.type = 'button';
    labelBtn.addEventListener('click', () => {
      this.labelsVisible = !this.labelsVisible;
      this.campusModel?.setLabelsVisible(this.labelsVisible);
      labelBtn.className = `btn ${this.labelsVisible ? 'btn-active' : ''}`;
      labelBtn.textContent = this.labelsVisible
        ? 'Label Bilik: Hidup'
        : 'Label Bilik: Sembunyi';
    });

    const alertBanner = el(
      'div',
      'emergency-banner',
      'MOD KECEMASAN AKTIF (Talian 999): Ikuti anak panah laluan merah pada pelan 3D menuju ke AP 1 (Padang Gana Bontugan) atau AP 2 (Dataran Hadapan).'
    );
    alertBanner.style.marginBottom = '12px';
    alertBanner.style.display = this.emergencyMode ? 'block' : 'none';

    const evacBtn = el(
      'button',
      `btn ${this.emergencyMode ? 'btn-active' : 'btn-danger'}`,
      this.emergencyMode
        ? 'Sembunyikan Laluan Kecemasan'
        : 'Papar Laluan Kecemasan'
    ) as HTMLButtonElement;
    evacBtn.type = 'button';
    evacBtn.addEventListener('click', () => {
      this.emergencyMode = !this.emergencyMode;
      this.campusModel?.setEmergencyMode(this.emergencyMode);
      evacBtn.className = `btn ${this.emergencyMode ? 'btn-active' : 'btn-danger'}`;
      evacBtn.textContent = this.emergencyMode
        ? 'Sembunyikan Laluan Kecemasan'
        : 'Papar Laluan Kecemasan';
      alertBanner.style.display = this.emergencyMode ? 'block' : 'none';
    });

    toolGroup.append(labelBtn, evacBtn);
    toolWrap.appendChild(toolGroup);
    topCard.append(toolWrap, alertBanner);

    // Search + quick room chips
    const searchInput = el('input', 'text-input') as HTMLInputElement;
    searchInput.type = 'search';
    searchInput.value = this.roomSearchQuery;
    searchInput.placeholder = 'Cari bilik (cth: ICT Lab, Surau, 4 Wawasan, Padang)...';
    searchInput.setAttribute('aria-label', 'Cari bilik sekolah');
    searchInput.style.width = '100%';
    searchInput.style.marginBottom = '12px';

    const roomChipButtons = new Map<string, HTMLButtonElement>();
    const syncRoomChips = () => {
      for (const [rid, b] of roomChipButtons.entries()) {
        b.className = `btn ${this.selectedRoomId === rid ? 'btn-gold' : ''}`;
      }
    };

    searchInput.addEventListener('input', () => {
      this.roomSearchQuery = searchInput.value;
      const q = this.roomSearchQuery.trim().toLowerCase();
      if (!q) return;
      const match = ROOMS_DATA.find((r) =>
        `${r.name} ${r.shortName} ${r.zone}`.toLowerCase().includes(q)
      );
      if (match) {
        if (this.floorView !== 'all') {
          this.floorView = match.floor;
          this.campusModel?.setFloorView(match.floor);
          syncPelanHeading();
        }
        this.selectedRoomId = match.id;
        this.campusModel?.selectRoom(match.id);
        this.updateRoomInspector(match);
        syncRoomChips();
      }
    });
    topCard.appendChild(searchInput);

    const quickGroup = el('div', 'btn-group');
    for (const room of ROOMS_DATA) {
      const floorTag =
        room.floor === 'bawah' ? 'Bwh' : room.floor === 'aras1' ? 'A1' : 'A2';
      const btn = el(
        'button',
        `btn ${this.selectedRoomId === room.id ? 'btn-gold' : ''}`,
        `${room.shortName} (${floorTag})`
      ) as HTMLButtonElement;
      btn.type = 'button';
      btn.addEventListener('click', () => {
        if (this.floorView !== 'all') {
          this.floorView = room.floor;
          this.campusModel?.setFloorView(room.floor);
          syncPelanHeading();
        }
        this.selectedRoomId = room.id;
        this.campusModel?.selectRoom(room.id);
        this.updateRoomInspector(room);
        syncRoomChips();
      });
      roomChipButtons.set(room.id, btn);
      quickGroup.appendChild(btn);
    }
    topCard.appendChild(quickGroup);
    this.contentEl.appendChild(topCard);

    // Split: 3D Campus Viewport + Room Inspector
    const split = el('section', 'split-3d');

    const modelCard = el('div', 'card');
    const modelHeading = el(
      'h3',
      'section-heading',
      this.floorView === 'all'
        ? 'Model Kampus 3D · Semua 3 Aras (Pandangan Cerai)'
        : `Model Kampus 3D · ${FLOOR_LABELS[this.floorView]}`
    );
    modelHeading.id = 'campus-model-heading';
    modelCard.append(
      modelHeading,
      el(
        'p',
        'section-sub',
        'Peta interaktif waktu siang dengan label bilik, tangga penghubung, padang dan jalan utama'
      )
    );
    const viewport = el('div', 'viewport-3d');

    // Clean static Legend below the canvas (no viewport obstruction)
    const legend = el('div', 'campus-legend');
    const legendItems: Array<{label: string; color: string}> = [
      {label: 'Pentadbiran', color: '#9f2329'},
      {label: 'Bilik Darjah', color: '#2563eb'},
      {label: 'Kemudahan / Dewan', color: '#d97706'},
      {label: 'Padang & Dataran', color: '#059669'},
      {label: 'Bilik Dipilih', color: '#eab308'},
      {label: 'Laluan Kecemasan', color: '#dc2626'},
    ];
    for (const item of legendItems) {
      const li = el('div', 'legend-item');
      const sw = el('span', 'legend-swatch');
      sw.style.backgroundColor = item.color;
      li.append(sw, el('span', undefined, item.label));
      legend.appendChild(li);
    }

    modelCard.append(
      viewport,
      legend,
      el(
        'div',
        'viewport-hint',
        'Klik mana-mana blok bilik untuk butiran penuh · Seret untuk putar · Tatal tetikus untuk zum.'
      )
    );

    const inspectorCard = el('div', 'card');
    inspectorCard.id = 'room-inspector-card';
    split.append(modelCard, inspectorCard);
    this.contentEl.appendChild(split);

    const initialRoom =
      ROOMS_DATA.find((r) => r.id === this.selectedRoomId) ?? ROOMS_DATA[0];
    this.updateRoomInspector(initialRoom);

    this.campusModel = new CampusModel3D(viewport, (picked) => {
      this.selectedRoomId = picked.id;
      this.updateRoomInspector(picked);
      syncRoomChips();
    });
    this.campusModel.setFloorView(this.floorView, true);
    this.campusModel.selectRoom(this.selectedRoomId);
    this.campusModel.setLabelsVisible(this.labelsVisible);
    this.campusModel.setEmergencyMode(this.emergencyMode);
  }

  private updateRoomInspector(room: RoomData): void {
    const card = document.getElementById('room-inspector-card');
    if (!card) return;
    card.innerHTML = '';

    card.append(
      el('div', 'meta-line', `${FLOOR_LABELS[room.floor]} · ${room.zone}`),
      el('h3', 'section-heading', room.name),
      el('p', 'section-sub', room.desc)
    );

    const facHeading = el('div', undefined, 'Kemudahan Utama:');
    facHeading.style.fontWeight = '800';
    facHeading.style.marginBottom = '8px';
    card.appendChild(facHeading);

    const facStack = el('div', 'list-stack');
    facStack.style.marginBottom = '16px';
    for (const fac of room.facilities) {
      facStack.appendChild(el('div', 'list-row', fac));
    }
    card.appendChild(facStack);

    const evacBox = el(
      'div',
      'emergency-banner',
      `Prosedur Laluan Kecemasan: ${room.evacRoute}`
    );
    card.appendChild(evacBox);
  }

  // =========================================================================
  // 07. EKOSISTEM AWAN & DATA
  // =========================================================================
  private renderIntegrasi(): void {
    const supabaseCard = el('section', 'card');
    supabaseCard.append(
      el('h2', 'section-heading', 'Pangkalan Data Awan Supabase'),
      el(
        'p',
        'section-sub',
        `Projek: ${getSupabaseHostLabel()} · Jadual: public.${SUPABASE_TABLE} · Kod Sekolah: ${SCHOOL_PROFILE.code}`
      )
    );

    const syncBanner = el(
      'div',
      `sync-banner${
        this.supabaseTone === 'ok'
          ? ' is-ok'
          : this.supabaseTone === 'warn'
            ? ' is-warn'
            : this.supabaseTone === 'err'
              ? ' is-err'
              : ''
      }`,
      this.supabaseMessage
    );
    syncBanner.id = 'supabase-sync-banner';
    supabaseCard.appendChild(syncBanner);

    const syncMeta = el(
      'div',
      'meta-line mono',
      `Kemaskini terakhir: ${this.formatSyncTime(this.supabaseLastSync)}`
    );
    syncMeta.id = 'supabase-last-sync';
    syncMeta.style.marginBottom = '14px';
    supabaseCard.appendChild(syncMeta);

    const sbActions = el('div', 'btn-group');
    const testBtn = el('button', 'btn', 'Uji Sambungan') as HTMLButtonElement;
    testBtn.type = 'button';
    testBtn.dataset.supabaseAction = 'test';
    testBtn.disabled = !isSupabaseConfigured() || this.supabaseBusy;
    testBtn.addEventListener('click', () => void this.checkSupabaseManual());

    const pullBtn = el('button', 'btn btn-gold', 'Muat Turun dari Supabase') as HTMLButtonElement;
    pullBtn.type = 'button';
    pullBtn.dataset.supabaseAction = 'pull';
    pullBtn.disabled = !isSupabaseConfigured() || this.supabaseBusy;
    pullBtn.addEventListener('click', () => void this.pullFromSupabaseManual());

    const pushBtn = el('button', 'btn btn-primary', 'Hantar ke Supabase') as HTMLButtonElement;
    pushBtn.type = 'button';
    pushBtn.dataset.supabaseAction = 'push';
    pushBtn.disabled = !isSupabaseConfigured() || this.supabaseBusy;
    pushBtn.addEventListener('click', () => void this.pushToSupabase(false));

    sbActions.append(testBtn, pullBtn, pushBtn);
    supabaseCard.appendChild(sbActions);

    const sqlBox = el('div', 'sql-box');
    const sqlHeader = el('div', 'sql-header');
    sqlHeader.appendChild(
      el('span', 'sql-title', 'Skrip SQL Jadual Supabase (Jalankan sekali di Supabase SQL Editor)')
    );
    const copySqlBtn = el('button', 'btn btn-gold', 'Salin Skrip SQL') as HTMLButtonElement;
    copySqlBtn.type = 'button';
    copySqlBtn.addEventListener('click', () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        void navigator.clipboard.writeText(SUPABASE_SETUP_SQL).then(() => {
          copySqlBtn.textContent = 'SQL Disalin';
          window.setTimeout(() => {
            copySqlBtn.textContent = 'Salin Skrip SQL';
          }, 2000);
        });
      }
    });
    sqlHeader.appendChild(copySqlBtn);
    const sqlPre = el('pre', 'sql-pre', SUPABASE_SETUP_SQL);
    sqlBox.append(sqlHeader, sqlPre);
    supabaseCard.appendChild(sqlBox);
    this.contentEl.appendChild(supabaseCard);

    const introCard = el('section', 'card');
    introCard.append(
      el('h3', 'section-heading', 'Sandaran & Tetapan Semula Data'),
      el(
        'p',
        'section-sub',
        'Muat turun salinan JSON setempat atau pulihkan semua rekod kepada data rasmi asal SK Bahang'
      )
    );

    const actions = el('div', 'btn-group');
    const exportBtn = el('button', 'btn btn-primary', 'Muat Turun Sandaran Data (JSON)') as HTMLButtonElement;
    exportBtn.type = 'button';
    exportBtn.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(this.state, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `spsms-sk-bahang-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    const resetBtn = el(
      'button',
      'btn btn-danger',
      'Tetapkan Semula Data ke Rekod Rasmi Asal'
    ) as HTMLButtonElement;
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', () => {
      this.state = {
        timeline: [...INITIAL_TIMELINE],
        staffList: [...INITIAL_STAFF_LIST],
        enrolment: structuredClone(INITIAL_ENROLMENT),
      };
      this.persistAndSync();
      this.switchModule('integrasi');
    });

    actions.append(exportBtn, resetBtn);
    introCard.appendChild(actions);
    this.contentEl.appendChild(introCard);

    const listCard = el('section', 'card');
    listCard.append(el('h3', 'section-heading', 'Komponen Ekosistem Terpaut'));
    const stack = el('div', 'list-stack');
    for (const item of ECOSYSTEM_INTEGRATIONS) {
      const row = el('div', 'list-row');
      const title = el('div', undefined, item.name);
      title.style.fontWeight = '800';
      const status = el('div', 'meta-line mono', item.status);
      status.style.margin = '4px 0';
      row.append(title, status, el('div', 'meta-line', item.desc));
      stack.appendChild(row);
    }
    listCard.appendChild(stack);
    this.contentEl.appendChild(listCard);
  }
}
