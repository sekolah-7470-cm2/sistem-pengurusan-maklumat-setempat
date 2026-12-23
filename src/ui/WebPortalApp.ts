import {
  ADMINISTRATORS,
  ANTHEM_DATA,
  Administrator,
  CREST_DEFINITIONS,
  ECOSYSTEM_INTEGRATIONS,
  FLAG_COLORS,
  FLOOR_LABELS,
  HISTORICAL_LEADERS,
  INITIAL_ENROLMENT,
  INITIAL_STAFF_LIST,
  INITIAL_TIMELINE,
  PIAGAM_PELANGGAN,
  PersistedSchoolState,
  ROOMS_DATA,
  RoomData,
  SCHOOL_PROFILE,
  StaffMember,
  StaffUnit,
  loadPersistedState,
  savePersistedState,
} from '../data/schoolData.ts';
import {
  GRED_SUMMARY_ORDER,
  KATEGORI_OPTIONS,
  UNIT_LABELS_UPPER,
  UNIT_ORDER,
  buildCsvExport,
  buildOfficial2026StaffList,
  extractGradeBucket,
  inferCategoryType,
  parseBulkStaffText,
  sortStaffByUnit,
} from '../data/staffBulkUtils.ts';
import {
  SUPABASE_SETUP_SQL,
  SUPABASE_TABLE,
  fetchSchoolState,
  getCurrentAdminEmail,
  getSupabaseHostLabel,
  isSupabaseConfigured,
  pushSchoolState,
  signInAdmin,
  signOutAdmin,
  signUpAdmin,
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
  | 'integrasi'
  | 'admin';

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
  {
    key: 'admin',
    num: '08',
    label: 'Pentadbir Sistem',
    subtitle: 'Log Masuk Supabase Auth & Kawalan Suntingan Data Rasmi',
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
  private editingTimelineId: number | null = null;
  private editAdminsMode = false;
  private staffYear: '2025' | '2026' | '2027' = '2026';
  private staffUnitFilter: 'Semua' | 'Pentadbir' | 'Pagi' | 'Petang' | 'Pra & PPKI' | 'AKP & PPM' = 'Semua';
  private staffSearchQuery = '';
  private bulkEditMode = false;
  private bulkPanelOpen = false;
  private bulkPasteDraft = '';
  private bulkFeedback = '';
  private bulkFeedbackTone: 'idle' | 'ok' | 'warn' | 'err' = 'idle';
  private statsYear: '2025' | '2026' | '2027' = '2026';
  private floorView: FloorViewMode = 'all';
  private selectedRoomId = 'pentadbiran';
  private emergencyMode = false;
  private labelsVisible = true;
  private activeCameraPreset: CameraPreset = 'iso';
  private roomSearchQuery = '';

  // Admin auth state (in-memory Supabase Auth session)
  private adminEmail: string | null = null;
  private adminBusy = false;
  private adminAuthMode: 'login' | 'signup' = 'login';
  private adminFeedback = '';
  private adminFeedbackTone: 'idle' | 'ok' | 'warn' | 'err' = 'idle';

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
  private adminTopbarBtnEl!: HTMLButtonElement;
  private sidebarFooterEl!: HTMLElement;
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
    if (isSupabaseConfigured()) {
      void getCurrentAdminEmail().then((email) => {
        if (email) {
          this.adminEmail = email;
          this.updateAdminTopbarButton();
        }
      });
    }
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

  private isAdminLoggedIn(): boolean {
    return Boolean(this.adminEmail);
  }

  private getAdmins(): Administrator[] {
    if (!Array.isArray(this.state.administrators) || this.state.administrators.length === 0) {
      this.state.administrators = structuredClone(ADMINISTRATORS);
    }
    return this.state.administrators;
  }

  private updateSidebarFooter(): void {
    if (!this.sidebarFooterEl) return;
    const staff2026 = this.state.staffList.filter((s) => s.year === '2026').length;
    const pupils2026 = this.state.enrolment['2026'].reduce((acc, r) => acc + r.boys + r.girls, 0);
    this.sidebarFooterEl.textContent = `Motto: "${SCHOOL_PROFILE.motto}" · ${staff2026} Staf · ${pupils2026} Murid`;
  }

  private updateAdminTopbarButton(): void {
    if (!this.adminTopbarBtnEl) return;
    if (this.adminEmail) {
      this.adminTopbarBtnEl.textContent = 'Pentadbir Aktif';
      this.adminTopbarBtnEl.className = 'btn admin-chip-btn is-authed';
      this.adminTopbarBtnEl.title = `Log masuk sebagai ${this.adminEmail}`;
    } else {
      this.adminTopbarBtnEl.textContent = 'Log Masuk Pentadbir';
      this.adminTopbarBtnEl.className = 'btn admin-chip-btn';
      this.adminTopbarBtnEl.title = 'Log masuk pentadbir sistem untuk suntingan data';
    }
  }

  private renderReadOnlyAdminNotice(message: string): HTMLElement {
    const box = el('div', 'admin-notice');
    box.appendChild(el('span', undefined, message));
    const btn = el('button', 'btn btn-primary btn-xs', 'Log Masuk Pentadbir') as HTMLButtonElement;
    btn.type = 'button';
    btn.addEventListener('click', () => this.switchModule('admin'));
    box.appendChild(btn);
    return box;
  }

  private createSqlCopyBox(headingText: string): HTMLElement {
    const sqlBox = el('div', 'sql-box');
    const sqlHeader = el('div', 'sql-header');
    sqlHeader.appendChild(el('span', 'sql-title', headingText));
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
    return sqlBox;
  }

  private persistAndSync(): void {
    savePersistedState(this.state);
    this.updateSidebarFooter();
    if (isSupabaseConfigured() && this.adminEmail) {
      void this.pushToSupabase(true);
    } else if (isSupabaseConfigured()) {
      this.supabaseTone = 'warn';
      this.supabaseMessage =
        'Perubahan disimpan setempat. Log masuk Pentadbir Sistem untuk menyegerakkan perubahan ke Supabase.';
      this.updateSupabaseBannerDOM();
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
      this.state = {
        administrators:
          result.state.administrators && result.state.administrators.length > 0
            ? result.state.administrators
            : structuredClone(ADMINISTRATORS),
        timeline: result.state.timeline,
        staffList: result.state.staffList,
        enrolment: result.state.enrolment,
      };
      savePersistedState(this.state);
      this.updateSidebarFooter();
      this.supabaseLastSync = result.updatedAt;
      this.supabaseTone = 'ok';
      this.supabaseMessage = 'Disambung ke Supabase — Data terkini telah dimuat turun.';
      if (
        this.activeModule === 'dashboard' ||
        this.activeModule === 'sejarah' ||
        this.activeModule === 'direktori' ||
        this.activeModule === 'statistik'
      ) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT') {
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
    if (!this.adminEmail) {
      this.supabaseTone = 'warn';
      this.supabaseMessage =
        'Sila log masuk di tab 08. Pentadbir Sistem sebelum menghantar perubahan ke Supabase.';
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
      const msg = (result.error ?? '').toLowerCase();
      const isRlsDenied = msg.includes('row-level security') || msg.includes('permission');
      this.supabaseTone = result.tableMissing || isRlsDenied ? 'warn' : 'err';
      this.supabaseMessage = result.tableMissing
        ? "Data disimpan setempat. Cipta jadual 'spsms_state' terlebih dahulu menggunakan skrip SQL di bawah."
        : isRlsDenied
          ? 'Akses menulis ditolak oleh polisi Supabase. Pastikan anda log masuk sebagai pentadbir dan telah menjalankan skrip SQL terkini.'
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

    this.sidebarFooterEl = el('div', 'sidebar-footer');
    this.updateSidebarFooter();
    this.sidebarEl.appendChild(this.sidebarFooterEl);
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
    this.adminTopbarBtnEl = el('button', 'btn admin-chip-btn', 'Log Masuk Pentadbir') as HTMLButtonElement;
    this.adminTopbarBtnEl.type = 'button';
    this.adminTopbarBtnEl.addEventListener('click', () => this.switchModule('admin'));
    this.updateAdminTopbarButton();

    const quickEvacBtn = el('button', 'btn btn-danger', 'Pelan Kecemasan');
    quickEvacBtn.type = 'button';
    quickEvacBtn.addEventListener('click', () => {
      this.emergencyMode = true;
      this.switchModule('pelan');
    });
    topbarActionWrap.append(this.adminTopbarBtnEl, quickEvacBtn);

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
    else if (key === 'admin') this.renderAdmin();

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

    // 4 KPI Cards (dynamic totals from current state)
    const staff2026 = this.state.staffList.filter((s) => s.year === '2026');
    const guru2026 = staff2026.filter((s) => s.categoryType === 'Guru').length;
    const akp2026 = staff2026.length - guru2026;
    const enrol2026 = this.state.enrolment['2026'];
    const totalPupils2026 = enrol2026.reduce((sum, r) => sum + r.boys + r.girls, 0);
    const pupilsBreakdown = enrol2026
      .map((r) => `${r.shortLabel} ${r.boys + r.girls}`)
      .join(' · ');

    const kpiGrid = el('section', 'kpi-grid');
    const kpis = [
      {
        label: 'Warga Kerja (2026)',
        value: String(staff2026.length),
        sub: `${guru2026} Guru · ${akp2026} AKP & PPM`,
      },
      {
        label: 'Enrolmen Murid (2026)',
        value: String(totalPupils2026),
        sub: pupilsBreakdown,
      },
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
    const admins = this.getAdmins();
    const adminCard = el('section', 'card');
    const headerRow = el('div', 'section-header-row');
    const headingWrap = el('div');
    headingWrap.append(
      el('h3', 'section-heading', 'Barisan Pentadbir Semasa'),
      el('p', 'section-sub', 'Jawatankuasa Pengurusan Tertinggi SK Bahang, Penampang')
    );
    headerRow.appendChild(headingWrap);

    if (this.isAdminLoggedIn()) {
      const toggleBtn = el(
        'button',
        `btn ${this.editAdminsMode ? 'btn-gold' : 'btn-primary'} btn-xs`,
        this.editAdminsMode ? 'Keluar Mod Edit' : 'Edit Barisan Pentadbir'
      ) as HTMLButtonElement;
      toggleBtn.type = 'button';
      toggleBtn.addEventListener('click', () => {
        this.editAdminsMode = !this.editAdminsMode;
        this.switchModule('dashboard');
      });
      headerRow.appendChild(toggleBtn);
    }
    adminCard.appendChild(headerRow);

    const wrap = el('div', 'data-table-wrap');
    const table = el('table', 'data-table');
    const thead = el('thead');
    const headRow = el('tr');
    headRow.append(
      el('th', undefined, 'Jawatan'),
      el('th', undefined, 'Nama Pentadbir'),
      el('th', undefined, 'No. Telefon'),
      el('th', undefined, 'Catatan / Rekod Awal'),
      ...(this.isAdminLoggedIn() && this.editAdminsMode ? [el('th', undefined, 'Padam')] : [])
    );
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = el('tbody');
    if (this.isAdminLoggedIn() && this.editAdminsMode) {
      admins.forEach((admin, idx) => {
        const tr = el('tr');
        const roleIn = el('input', 'cell-input') as HTMLInputElement;
        roleIn.value = admin.role;
        roleIn.maxLength = 100;
        roleIn.addEventListener('change', () => {
          admin.role = roleIn.value.trim().slice(0, 100) || admin.role;
        });

        const nameIn = el('input', 'cell-input cell-input-name') as HTMLInputElement;
        nameIn.value = admin.name;
        nameIn.maxLength = 140;
        nameIn.addEventListener('change', () => {
          admin.name = nameIn.value.trim().slice(0, 140) || admin.name;
        });

        const phoneIn = el('input', 'cell-input') as HTMLInputElement;
        phoneIn.value = admin.phone;
        phoneIn.maxLength = 40;
        phoneIn.addEventListener('change', () => {
          admin.phone = phoneIn.value.trim().slice(0, 40) || '-';
        });

        const noteIn = el('input', 'cell-input cell-input-name') as HTMLInputElement;
        noteIn.value = admin.note;
        noteIn.maxLength = 200;
        noteIn.addEventListener('change', () => {
          admin.note = noteIn.value.trim().slice(0, 200);
        });

        const delBtn = el('button', 'btn btn-danger btn-xs', 'Padam') as HTMLButtonElement;
        delBtn.type = 'button';
        delBtn.addEventListener('click', () => {
          if (admins.length <= 1) return;
          admins.splice(idx, 1);
          this.persistAndSync();
          this.switchModule('dashboard');
        });

        const roleTd = el('td');
        roleTd.appendChild(roleIn);
        const nameTd = el('td');
        nameTd.appendChild(nameIn);
        const phoneTd = el('td');
        phoneTd.appendChild(phoneIn);
        const noteTd = el('td');
        noteTd.appendChild(noteIn);
        const delTd = el('td');
        delTd.appendChild(delBtn);

        tr.append(roleTd, nameTd, phoneTd, noteTd, delTd);
        tbody.appendChild(tr);
      });
    } else {
      for (const admin of admins) {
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
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    adminCard.appendChild(wrap);

    if (this.isAdminLoggedIn() && this.editAdminsMode) {
      const actionBar = el('div', 'btn-group');
      actionBar.style.marginTop = '14px';

      const saveBtn = el('button', 'btn btn-primary', 'Simpan Perubahan') as HTMLButtonElement;
      saveBtn.type = 'button';
      saveBtn.addEventListener('click', () => {
        this.persistAndSync();
        this.editAdminsMode = false;
        this.switchModule('dashboard');
      });

      const addBtn = el('button', 'btn btn-gold', 'Tambah Baris Pentadbir') as HTMLButtonElement;
      addBtn.type = 'button';
      addBtn.addEventListener('click', () => {
        admins.push({
          role: 'Jawatan Baharu',
          name: 'Nama Pentadbir',
          phone: '-',
          note: '',
        });
        this.switchModule('dashboard');
      });

      actionBar.append(saveBtn, addBtn);
      adminCard.appendChild(actionBar);
    } else if (!this.isAdminLoggedIn()) {
      adminCard.appendChild(
        this.renderReadOnlyAdminNotice(
          'Paparan bacaan sahaja. Log masuk sebagai Pentadbir Sistem untuk mengemaskini maklumat pentadbir.'
        )
      );
    }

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

      if (this.isAdminLoggedIn() && this.editingTimelineId === item.id) {
        const editForm = el('form', 'auth-form');
        editForm.style.marginTop = '0';

        const yrIn = el('input', 'text-input') as HTMLInputElement;
        yrIn.type = 'text';
        yrIn.maxLength = 40;
        yrIn.value = item.year;
        yrIn.placeholder = 'Tahun';

        const titleIn = el('input', 'text-input') as HTMLInputElement;
        titleIn.type = 'text';
        titleIn.maxLength = 160;
        titleIn.value = item.title;
        titleIn.placeholder = 'Tajuk peristiwa';

        const descIn = el('textarea', 'auth-textarea') as HTMLTextAreaElement;
        descIn.maxLength = 600;
        descIn.value = item.desc;
        descIn.placeholder = 'Huraian peristiwa';

        const btns = el('div', 'btn-group');
        const saveEditBtn = el('button', 'btn btn-primary btn-xs', 'Simpan') as HTMLButtonElement;
        saveEditBtn.type = 'submit';
        const cancelEditBtn = el('button', 'btn btn-xs', 'Batal') as HTMLButtonElement;
        cancelEditBtn.type = 'button';
        cancelEditBtn.addEventListener('click', () => {
          this.editingTimelineId = null;
          this.switchModule('sejarah');
        });
        btns.append(saveEditBtn, cancelEditBtn);

        editForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const yr = yrIn.value.trim().slice(0, 40);
          const title = titleIn.value.trim().slice(0, 160);
          if (!yr || !title) return;
          item.year = yr;
          item.title = title;
          item.desc = descIn.value.trim().slice(0, 600) || item.desc;
          this.editingTimelineId = null;
          this.persistAndSync();
          this.switchModule('sejarah');
        });

        editForm.append(yrIn, titleIn, descIn, btns);
        row.appendChild(editForm);
      } else {
        const head = el('div', 'timeline-item-head');
        const header = el('div', undefined, `${item.year} · ${item.title}`);
        header.style.fontWeight = '800';
        header.style.color = '#8b1e24';
        head.appendChild(header);

        if (this.isAdminLoggedIn()) {
          const actions = el('div', 'timeline-actions');
          const editBtn = el('button', 'btn btn-xs', 'Edit') as HTMLButtonElement;
          editBtn.type = 'button';
          editBtn.addEventListener('click', () => {
            this.editingTimelineId = item.id;
            this.switchModule('sejarah');
          });
          const delBtn = el('button', 'btn btn-danger btn-xs', 'Padam') as HTMLButtonElement;
          delBtn.type = 'button';
          delBtn.addEventListener('click', () => {
            this.state.timeline = this.state.timeline.filter((t) => t.id !== item.id);
            this.persistAndSync();
            this.switchModule('sejarah');
          });
          actions.append(editBtn, delBtn);
          head.appendChild(actions);
        }

        row.append(head, el('div', 'meta-line', item.desc));
      }

      timelineList.appendChild(row);
    }
    timelineCard.appendChild(timelineList);

    if (this.isAdminLoggedIn()) {
      const addForm = el('form', 'auth-form');
      addForm.style.marginTop = '18px';
      addForm.appendChild(el('div', 'toolbar-label', 'Tambah Peristiwa Sejarah Baharu'));

      const rowInputs = el('div', 'form-row');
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

      const descInput = el('textarea', 'auth-textarea') as HTMLTextAreaElement;
      descInput.maxLength = 600;
      descInput.placeholder = 'Huraian ringkas peristiwa (pilihan)...';
      descInput.setAttribute('aria-label', 'Huraian peristiwa');

      const submitBtn = el('button', 'btn btn-primary', 'Tambah Peristiwa') as HTMLButtonElement;
      submitBtn.type = 'submit';

      addForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const yr = yearInput.value.trim().slice(0, 40);
        const title = titleInput.value.trim().slice(0, 160);
        const desc =
          descInput.value.trim().slice(0, 600) ||
          'Rekod sejarah ditambah melalui Portal SPSMS SK Bahang.';
        if (!yr || !title) return;
        this.state.timeline.push({
          id: Date.now(),
          year: yr,
          title,
          desc,
        });
        this.persistAndSync();
        this.switchModule('sejarah');
      });

      rowInputs.append(yearInput, titleInput, submitBtn);
      addForm.append(rowInputs, descInput);
      timelineCard.appendChild(addForm);
    } else {
      timelineCard.appendChild(
        this.renderReadOnlyAdminNotice(
          'Paparan bacaan sahaja. Log masuk sebagai Pentadbir Sistem untuk menambah, menyunting atau memadam kronologi sejarah.'
        )
      );
    }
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
  // 03. DIREKTORI STAF (SENARAI GURU & AKP + KEMASKINI PUKAL)
  // =========================================================================
  private filterStaffForView(year: '2025' | '2026' | '2027'): StaffMember[] {
    const q = this.staffSearchQuery.trim().toLowerCase();
    return sortStaffByUnit(
      this.state.staffList.filter((s) => {
        if (s.year !== year) return false;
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
          const hay = `${s.name} ${s.unit} ${s.role} ${s.grade} ${s.category ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
    );
  }

  private renderDirektori(): void {
    const canEdit = this.isAdminLoggedIn();
    if (!canEdit) {
      this.bulkEditMode = false;
      this.bulkPanelOpen = false;
    }

    // 1. Live Summary Card (auto-calculated from actual rows)
    const summaryCard = el('section', 'card');
    summaryCard.id = 'staff-summary-card';
    const buildSummaryContents = () => {
      const curYear = sortStaffByUnit(
        this.state.staffList.filter((s) => s.year === this.staffYear)
      );
      const t = curYear.length;
      const g = curYear.filter((s) => s.categoryType === 'Guru').length;
      const a = t - g;
      const m = curYear.filter((s) => s.gender === 'Lelaki').length;
      const f = t - m;
      const mp = t > 0 ? ((m / t) * 100).toFixed(1) : '0.0';
      const fp = t > 0 ? ((f / t) * 100).toFixed(1) : '0.0';

      summaryCard.innerHTML = '';
      summaryCard.append(
        el(
          'h2',
          'section-heading',
          `Ringkasan Staf & Gred Perjawatan (Tahun ${this.staffYear}: ${t} Rekod)`
        ),
        el(
          'div',
          'meta-line',
          `Jumlah Guru: ${g} · AKP & PPM: ${a} · Lelaki: ${m} (${mp}%) · Perempuan: ${f} (${fp}%)`
        )
      );

      const gc = new Map<string, number>();
      GRED_SUMMARY_ORDER.forEach((gr) => gc.set(gr, 0));
      for (const s of curYear) {
        const b = extractGradeBucket(s.grade);
        if (b) gc.set(b, (gc.get(b) ?? 0) + 1);
      }
      const gradeGrid = el('div', 'grade-grid');
      for (const gr of GRED_SUMMARY_ORDER) {
        const chip = el('div', 'grade-chip');
        chip.append(
          el('span', undefined, gr),
          el('span', 'grade-chip-count', String(gc.get(gr) ?? 0))
        );
        gradeGrid.appendChild(chip);
      }
      summaryCard.appendChild(gradeGrid);
    };
    buildSummaryContents();
    this.contentEl.appendChild(summaryCard);

    // 2. Main Template Card
    const dirCard = el('section', 'card');
    dirCard.append(
      el('h3', 'section-heading', 'Senarai Guru & AKP SK Bahang'),
      el(
        'p',
        'section-sub',
        'Struktur sepadan dengan dokumen rasmi "SENARAI NAMA GURU DAN AKP" mengikut unit (BIL, NAMA GURU, GRED, KATEGORI, JANTINA).'
      )
    );

    // Year selector & actions
    const controlWrap = el('div', 'toolbar-section');
    const yearGroup = el('div', 'btn-group');
    yearGroup.style.marginBottom = '10px';
    const years: Array<'2025' | '2026' | '2027'> = ['2025', '2026', '2027'];
    for (const yr of years) {
      const count = this.state.staffList.filter((s) => s.year === yr).length;
      const btn = el(
        'button',
        `btn ${this.staffYear === yr ? 'btn-active' : ''}`,
        `Tahun ${yr} (${count})`
      ) as HTMLButtonElement;
      btn.type = 'button';
      btn.addEventListener('click', () => {
        this.staffYear = yr;
        this.bulkEditMode = false;
        this.switchModule('direktori');
      });
      yearGroup.appendChild(btn);
    }

    const exportCsvBtn = el(
      'button',
      'btn',
      'Muat Turun CSV (Excel)'
    ) as HTMLButtonElement;
    exportCsvBtn.type = 'button';
    exportCsvBtn.addEventListener('click', () => {
      const target = sortStaffByUnit(
        this.state.staffList.filter((s) => s.year === this.staffYear)
      );
      const csv = buildCsvExport(target);
      const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `spsms-staf-${this.staffYear}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    });
    yearGroup.appendChild(exportCsvBtn);

    if (canEdit) {
      const bulkToggleBtn = el(
        'button',
        `btn ${this.bulkPanelOpen ? 'btn-gold' : 'btn-primary'}`,
        this.bulkPanelOpen
          ? 'Tutup Panel Import Pukal'
          : 'Import / Kemaskini Pukal (Excel / Word)'
      ) as HTMLButtonElement;
      bulkToggleBtn.type = 'button';
      bulkToggleBtn.addEventListener('click', () => {
        this.bulkPanelOpen = !this.bulkPanelOpen;
        this.switchModule('direktori');
      });
      yearGroup.appendChild(bulkToggleBtn);

      const editModeBtn = el(
        'button',
        `btn ${this.bulkEditMode ? 'btn-gold' : ''}`,
        this.bulkEditMode ? 'Keluar Mod Edit Pukal' : 'Edit Pukal Dalam Jadual'
      ) as HTMLButtonElement;
      editModeBtn.type = 'button';
      editModeBtn.addEventListener('click', () => {
        this.bulkEditMode = !this.bulkEditMode;
        this.switchModule('direktori');
      });
      yearGroup.appendChild(editModeBtn);
    }

    controlWrap.appendChild(yearGroup);

    if (!canEdit) {
      controlWrap.appendChild(
        this.renderReadOnlyAdminNotice(
          'Mod bacaan sahaja. Log masuk sebagai Pentadbir Sistem untuk membetulkan nama/gred/jantina, mengimport data pukal, atau menambah staf baharu.'
        )
      );
    }

    // Collapsible Bulk Import Panel (admin only)
    if (canEdit && this.bulkPanelOpen) {
      const panel = el('div', 'bulk-panel');
      panel.append(
        el('div', 'toolbar-label', 'Pengurusan Data Pukal (CSV Excel atau Tampal Terus dari Word / Excel)'),
        el(
          'p',
          'section-sub',
          'Muat naik fail CSV/TSV, atau tampal jadual terus dari dokumen "SENARAI NAMA GURU DAN AKP". Semua perubahan disimpan setempat dan disegerakkan ke Supabase.'
        )
      );

      if (this.bulkFeedback) {
        const toneCls =
          this.bulkFeedbackTone === 'ok'
            ? ' is-ok'
            : this.bulkFeedbackTone === 'warn'
              ? ' is-warn'
              : this.bulkFeedbackTone === 'err'
                ? ' is-err'
                : '';
        panel.appendChild(el('div', `sync-banner${toneCls}`, this.bulkFeedback));
      }

      const ioActions = el('div', 'btn-group');
      ioActions.style.marginBottom = '14px';

      const fileInput = el('input', 'file-input-hidden') as HTMLInputElement;
      fileInput.type = 'file';
      fileInput.accept = '.csv,.tsv,.txt';
      fileInput.addEventListener('change', () => {
        const file = fileInput.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const text = typeof reader.result === 'string' ? reader.result : '';
          this.bulkPasteDraft = text;
          const parsed = parseBulkStaffText(text, this.staffYear);
          this.bulkFeedbackTone = parsed.members.length > 0 ? 'ok' : 'warn';
          this.bulkFeedback =
            parsed.members.length > 0
              ? `Fail "${file.name}" dibaca: ${parsed.members.length} rekod ditemui merentasi ${parsed.detectedUnits} unit. Tekan "Ganti Senarai Tahun ${this.staffYear}" atau "Tambah ke Senarai Sedia Ada".`
              : `Tiada rekod sah ditemui dalam fail "${file.name}". Pastikan format lajur mengikut templat.`;
          this.switchModule('direktori');
        };
        reader.readAsText(file);
      });

      const importFileBtn = el('button', 'btn btn-gold', 'Import Fail CSV / TSV') as HTMLButtonElement;
      importFileBtn.type = 'button';
      importFileBtn.addEventListener('click', () => fileInput.click());

      const loadOfficialBtn = el(
        'button',
        'btn',
        'Muat Semula Senarai Rasmi 2026 (Dokumen)'
      ) as HTMLButtonElement;
      loadOfficialBtn.type = 'button';
      loadOfficialBtn.addEventListener('click', () => {
        const others = this.state.staffList.filter((s) => s.year !== '2026');
        this.state.staffList = [...buildOfficial2026StaffList(1), ...others];
        this.staffYear = '2026';
        this.bulkFeedbackTone = 'ok';
        this.bulkFeedback =
          'Senarai rasmi penuh Tahun 2026 (76 rekod daripada dokumen SK Bahang) telah dimuatkan dan disegerakkan.';
        this.persistAndSync();
        this.switchModule('direktori');
      });

      ioActions.append(importFileBtn, fileInput, loadOfficialBtn);
      panel.appendChild(ioActions);

      const pasteArea = el('textarea', 'bulk-textarea') as HTMLTextAreaElement;
      pasteArea.placeholder =
        'Tampal data di sini (salin terus dari Excel atau Word)...\nContoh:\nPENTADBIR\n1\tTN LAWRENCE BIN GEORGE\tDG10\tP&P\tLELAKI\n2\tPN EMILIA SOH @ EMILIA MAD ARIFFIN\tDG10\tP&P\tPEREMPUAN';
      pasteArea.value = this.bulkPasteDraft;
      pasteArea.setAttribute('aria-label', 'Tampal data staf pukal');
      pasteArea.addEventListener('input', () => {
        this.bulkPasteDraft = pasteArea.value;
      });
      panel.appendChild(pasteArea);

      const pasteBtns = el('div', 'btn-group');
      const previewBtn = el('button', 'btn', 'Semak / Pratonton Data') as HTMLButtonElement;
      previewBtn.type = 'button';
      previewBtn.addEventListener('click', () => {
        const parsed = parseBulkStaffText(this.bulkPasteDraft, this.staffYear);
        this.bulkFeedbackTone = parsed.members.length > 0 ? 'ok' : 'warn';
        this.bulkFeedback =
          parsed.members.length > 0
            ? `Pratonton berjaya: ${parsed.members.length} rekod staf dikesan (${parsed.detectedUnits} unit, ${parsed.skippedRows} baris tajuk/kosong diabaikan).`
            : 'Tiada rekod staf dikesan. Tampal jadual CSV atau TSV daripada dokumen.';
        this.switchModule('direktori');
      });

      const replaceBtn = el(
        'button',
        'btn btn-danger',
        `Ganti Senarai Tahun ${this.staffYear}`
      ) as HTMLButtonElement;
      replaceBtn.type = 'button';
      replaceBtn.addEventListener('click', () => {
        const parsed = parseBulkStaffText(this.bulkPasteDraft, this.staffYear);
        if (parsed.members.length === 0) {
          this.bulkFeedbackTone = 'warn';
          this.bulkFeedback = 'Tiada rekod sah untuk menggantikan senarai.';
          this.switchModule('direktori');
          return;
        }
        const others = this.state.staffList.filter((s) => s.year !== this.staffYear);
        this.state.staffList = [...parsed.members, ...others];
        this.bulkPasteDraft = '';
        this.bulkFeedbackTone = 'ok';
        this.bulkFeedback = `Berjaya menggantikan data Tahun ${this.staffYear} dengan ${parsed.members.length} rekod staf (${parsed.detectedUnits} unit).`;
        this.persistAndSync();
        this.switchModule('direktori');
      });

      const appendBtn = el(
        'button',
        'btn btn-primary',
        'Tambah ke Senarai Sedia Ada'
      ) as HTMLButtonElement;
      appendBtn.type = 'button';
      appendBtn.addEventListener('click', () => {
        const parsed = parseBulkStaffText(this.bulkPasteDraft, this.staffYear);
        if (parsed.members.length === 0) {
          this.bulkFeedbackTone = 'warn';
          this.bulkFeedback = 'Tiada rekod sah untuk ditambah.';
          this.switchModule('direktori');
          return;
        }
        this.state.staffList = [...this.state.staffList, ...parsed.members];
        this.bulkPasteDraft = '';
        this.bulkFeedbackTone = 'ok';
        this.bulkFeedback = `Berjaya menambah ${parsed.members.length} rekod baharu ke Tahun ${this.staffYear}.`;
        this.persistAndSync();
        this.switchModule('direktori');
      });

      pasteBtns.append(previewBtn, replaceBtn, appendBtn);
      panel.appendChild(pasteBtns);
      controlWrap.appendChild(panel);
    }

    dirCard.appendChild(controlWrap);

    // Unit filter chips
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
    searchInput.placeholder = 'Cari nama, unit, kategori atau gred (cth: LAWRENCE, DG10, PPKI, SOKONGAN)...';
    searchInput.setAttribute('aria-label', 'Cari staf');
    searchInput.style.width = '100%';
    searchInput.style.marginBottom = '14px';

    const tableContainer = el('div');

    const renderFilteredTable = () => {
      const filtered = this.filterStaffForView(this.staffYear);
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

      if (canEdit && this.bulkEditMode) {
        const saveBar = el('div', 'sync-banner is-warn');
        saveBar.textContent =
          'Mod Edit Pukal aktif — Ubah mana-mana nama, unit, gred, kategori atau jantina di bawah, kemudian tekan "Simpan Semua Perubahan".';
        tableContainer.appendChild(saveBar);

        const saveAllBtn = el(
          'button',
          'btn btn-primary',
          'Simpan Semua Perubahan'
        ) as HTMLButtonElement;
        saveAllBtn.type = 'button';
        saveAllBtn.style.marginBottom = '12px';
        saveAllBtn.addEventListener('click', () => {
          this.persistAndSync();
          this.bulkEditMode = false;
          this.bulkFeedbackTone = 'ok';
          this.bulkFeedback = 'Semua suntingan pukal berjaya disimpan dan disegerakkan ke Supabase.';
          this.switchModule('direktori');
        });
        tableContainer.appendChild(saveAllBtn);
      }

      const wrap = el('div', 'data-table-wrap');
      const table = el('table', 'data-table');
      const thead = el('thead');
      const hr = el('tr');
      hr.append(
        el('th', undefined, 'BIL'),
        el('th', undefined, 'NAMA GURU'),
        ...(canEdit && this.bulkEditMode ? [el('th', undefined, 'UNIT')] : []),
        el('th', undefined, 'GRED'),
        el('th', undefined, 'KATEGORI'),
        el('th', undefined, 'JANTINA'),
        ...(canEdit && this.bulkEditMode ? [el('th', undefined, 'PADAM')] : [])
      );
      thead.appendChild(hr);
      table.appendChild(thead);

      const colSpan = canEdit && this.bulkEditMode ? 7 : 5;
      const tbody = el('tbody');
      let lastUnit: StaffUnit | null = null;
      let bilInUnit = 0;

      for (const s of filtered) {
        if (s.unit !== lastUnit) {
          lastUnit = s.unit;
          bilInUnit = 0;
          const sectionTr = el('tr', 'unit-section-row');
          const sectionTd = el('td', undefined, UNIT_LABELS_UPPER[s.unit] ?? s.unit.toUpperCase());
          sectionTd.colSpan = colSpan;
          sectionTr.appendChild(sectionTd);
          tbody.appendChild(sectionTr);
        }
        bilInUnit++;

        const tr = el('tr');

        if (canEdit && this.bulkEditMode) {
          const nameIn = el('input', 'cell-input cell-input-name') as HTMLInputElement;
          nameIn.value = s.name;
          nameIn.maxLength = 140;
          nameIn.addEventListener('change', () => {
            const v = nameIn.value.trim().slice(0, 140);
            if (v) s.name = v;
          });

          const unitSel = el('select', 'cell-select') as HTMLSelectElement;
          for (const u of UNIT_ORDER) {
            const opt = el('option', undefined, u) as HTMLOptionElement;
            opt.value = u;
            if (s.unit === u) opt.selected = true;
            unitSel.appendChild(opt);
          }
          unitSel.addEventListener('change', () => {
            s.unit = unitSel.value as StaffUnit;
            s.categoryType = inferCategoryType(s.unit, s.grade);
          });

          const gradeIn = el('input', 'cell-input cell-input-narrow') as HTMLInputElement;
          gradeIn.value = s.grade;
          gradeIn.maxLength = 30;
          gradeIn.addEventListener('change', () => {
            s.grade = gradeIn.value.trim().toUpperCase().slice(0, 30);
            s.categoryType = inferCategoryType(s.unit, s.grade);
          });

          const catSel = el('select', 'cell-select') as HTMLSelectElement;
          const emptyCat = el('option', undefined, '-') as HTMLOptionElement;
          emptyCat.value = '';
          catSel.appendChild(emptyCat);
          for (const c of KATEGORI_OPTIONS) {
            const opt = el('option', undefined, c) as HTMLOptionElement;
            opt.value = c;
            if ((s.category ?? '') === c) opt.selected = true;
            catSel.appendChild(opt);
          }
          catSel.addEventListener('change', () => {
            s.category = catSel.value;
          });

          const genderSel = el('select', 'cell-select') as HTMLSelectElement;
          for (const g of ['Lelaki', 'Perempuan'] as const) {
            const opt = el('option', undefined, g.toUpperCase()) as HTMLOptionElement;
            opt.value = g;
            if (s.gender === g) opt.selected = true;
            genderSel.appendChild(opt);
          }
          genderSel.addEventListener('change', () => {
            s.gender = genderSel.value as 'Lelaki' | 'Perempuan';
          });

          const delBtn = el('button', 'btn btn-danger btn-xs', 'Padam') as HTMLButtonElement;
          delBtn.type = 'button';
          delBtn.addEventListener('click', () => {
            this.state.staffList = this.state.staffList.filter((item) => item.id !== s.id);
            this.persistAndSync();
            buildSummaryContents();
            renderFilteredTable();
          });

          const nameTd = el('td');
          nameTd.appendChild(nameIn);
          const unitTd = el('td');
          unitTd.appendChild(unitSel);
          const gradeTd = el('td');
          gradeTd.appendChild(gradeIn);
          const catTd = el('td');
          catTd.appendChild(catSel);
          const genderTd = el('td');
          genderTd.appendChild(genderSel);
          const delTd = el('td');
          delTd.appendChild(delBtn);

          tr.append(
            el('td', 'mono', String(bilInUnit)),
            nameTd,
            unitTd,
            gradeTd,
            catTd,
            genderTd,
            delTd
          );
        } else {
          const nameTd = el('td', undefined, s.name);
          nameTd.style.fontWeight = '700';
          tr.append(
            el('td', 'mono', String(bilInUnit)),
            nameTd,
            el('td', 'mono', s.grade || '—'),
            el('td', undefined, s.category || '—'),
            el('td', undefined, s.gender.toUpperCase())
          );
        }

        tbody.appendChild(tr);
      }

      table.appendChild(tbody);
      wrap.appendChild(table);
      tableContainer.appendChild(wrap);
    };

    searchInput.addEventListener('input', () => {
      this.staffSearchQuery = searchInput.value;
      renderFilteredTable();
    });

    renderFilteredTable();
    dirCard.append(unitGroup, searchInput, tableContainer);
    this.contentEl.appendChild(dirCard);

    // 3. Add Individual Staff Card (Admin only)
    if (canEdit) {
      const addCard = el('section', 'card');
      addCard.append(
        el('h3', 'section-heading', 'Tambah Rekod Staf Baharu'),
        el('p', 'section-sub', `Rekod baharu ditambah terus ke Tahun ${this.staffYear} & disegerakkan ke Supabase`)
      );
      const addForm = el('form', 'form-row');

      const unitIn = el('select', 'text-input') as HTMLSelectElement;
      unitIn.setAttribute('aria-label', 'Unit Staf');
      unitIn.style.maxWidth = '240px';
      for (const u of UNIT_ORDER) {
        const opt = el('option', undefined, u) as HTMLOptionElement;
        opt.value = u;
        unitIn.appendChild(opt);
      }

      const nameIn = el('input', 'text-input') as HTMLInputElement;
      nameIn.maxLength = 140;
      nameIn.placeholder = 'NAMA PENUH GURU / AKP...';
      nameIn.setAttribute('aria-label', 'Nama Penuh Staf');

      const gradeIn = el('input', 'text-input') as HTMLInputElement;
      gradeIn.maxLength = 30;
      gradeIn.placeholder = 'Gred (cth: DG10)';
      gradeIn.setAttribute('aria-label', 'Gred Staf');
      gradeIn.style.maxWidth = '150px';

      const catIn = el('select', 'text-input') as HTMLSelectElement;
      catIn.setAttribute('aria-label', 'Kategori Staf');
      catIn.style.maxWidth = '170px';
      for (const c of KATEGORI_OPTIONS) {
        const opt = el('option', undefined, c) as HTMLOptionElement;
        opt.value = c;
        catIn.appendChild(opt);
      }

      const genderIn = el('select', 'text-input') as HTMLSelectElement;
      genderIn.setAttribute('aria-label', 'Jantina Staf');
      genderIn.style.maxWidth = '150px';
      for (const g of ['Lelaki', 'Perempuan'] as const) {
        const opt = el('option', undefined, g.toUpperCase()) as HTMLOptionElement;
        opt.value = g;
        genderIn.appendChild(opt);
      }

      const saveBtn = el('button', 'btn btn-primary', 'Tambah Staf') as HTMLButtonElement;
      saveBtn.type = 'submit';

      addForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = nameIn.value.trim().slice(0, 140).toUpperCase();
        if (!name) return;
        const unit = unitIn.value as StaffUnit;
        const grade = gradeIn.value.trim().toUpperCase().slice(0, 30) || 'DG10';
        this.state.staffList.push({
          id: Date.now(),
          year: this.staffYear,
          name,
          unit,
          role:
            unit === 'Pentadbir'
              ? 'Pentadbir'
              : inferCategoryType(unit, grade) === 'AKP & PPM'
                ? unit
                : 'Guru Akademik',
          grade,
          category: catIn.value,
          gender: genderIn.value as 'Lelaki' | 'Perempuan',
          categoryType: inferCategoryType(unit, grade),
        });
        this.persistAndSync();
        this.switchModule('direktori');
      });

      addForm.append(unitIn, nameIn, gradeIn, catIn, genderIn, saveBtn);
      addCard.appendChild(addForm);
      this.contentEl.appendChild(addCard);
    }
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

    const canEdit = this.isAdminLoggedIn();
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
      ...(canEdit ? [el('th', undefined, 'Pelarasan')] : [])
    );
    thead.appendChild(hr);
    table.appendChild(thead);

    const clampStat = (val: string, fallback: number): number => {
      const n = Number.parseInt(val, 10);
      if (!Number.isFinite(n)) return fallback;
      return Math.max(0, Math.min(5000, n));
    };

    const tbody = el('tbody');
    rows.forEach((row) => {
      const tr = el('tr');
      const levelTd = el('td', undefined, row.level);
      levelTd.style.fontWeight = '700';

      if (canEdit) {
        const clsTd = el('td', 'num-col');
        const clsIn = el('input', 'stat-input') as HTMLInputElement;
        clsIn.type = 'number';
        clsIn.min = '0';
        clsIn.max = '500';
        clsIn.value = String(row.classes);
        clsIn.setAttribute('aria-label', `Bilangan kelas ${row.level}`);
        clsIn.addEventListener('change', () => {
          row.classes = clampStat(clsIn.value, row.classes);
          this.persistAndSync();
          this.switchModule('statistik');
        });
        clsTd.appendChild(clsIn);

        const boysTd = el('td', 'num-col');
        const boysIn = el('input', 'stat-input') as HTMLInputElement;
        boysIn.type = 'number';
        boysIn.min = '0';
        boysIn.max = '5000';
        boysIn.value = String(row.boys);
        boysIn.setAttribute('aria-label', `Murid lelaki ${row.level}`);
        boysIn.addEventListener('change', () => {
          row.boys = clampStat(boysIn.value, row.boys);
          this.persistAndSync();
          this.switchModule('statistik');
        });
        boysTd.appendChild(boysIn);

        const girlsTd = el('td', 'num-col');
        const girlsIn = el('input', 'stat-input') as HTMLInputElement;
        girlsIn.type = 'number';
        girlsIn.min = '0';
        girlsIn.max = '5000';
        girlsIn.value = String(row.girls);
        girlsIn.setAttribute('aria-label', `Murid perempuan ${row.level}`);
        girlsIn.addEventListener('change', () => {
          row.girls = clampStat(girlsIn.value, row.girls);
          this.persistAndSync();
          this.switchModule('statistik');
        });
        girlsTd.appendChild(girlsIn);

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
          clsTd,
          boysTd,
          girlsTd,
          el('td', 'num-col', String(row.boys + row.girls)),
          actionTd
        );
      } else {
        tr.append(
          levelTd,
          el('td', 'num-col', String(row.classes)),
          el('td', 'num-col', String(row.boys)),
          el('td', 'num-col', String(row.girls)),
          el('td', 'num-col', String(row.boys + row.girls))
        );
      }
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    tableCard.appendChild(wrap);

    if (!canEdit) {
      tableCard.appendChild(
        this.renderReadOnlyAdminNotice(
          'Mod bacaan sahaja. Log masuk sebagai Pentadbir Sistem untuk membetulkan bilangan kelas dan enrolmen murid.'
        )
      );
    }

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

    const canEdit = this.isAdminLoggedIn();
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
    pushBtn.disabled = !isSupabaseConfigured() || this.supabaseBusy || !canEdit;
    pushBtn.addEventListener('click', () => void this.pushToSupabase(false));

    sbActions.append(testBtn, pullBtn, pushBtn);
    supabaseCard.appendChild(sbActions);

    if (!canEdit) {
      supabaseCard.appendChild(
        this.renderReadOnlyAdminNotice(
          'Hantaran perubahan ke Supabase dan tetapan semula data hanya dibenarkan selepas log masuk Pentadbir Sistem.'
        )
      );
    }

    supabaseCard.appendChild(
      this.createSqlCopyBox('Skrip SQL Jadual & Polisi RLS Supabase (Jalankan sekali di Supabase SQL Editor)')
    );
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
    resetBtn.disabled = !canEdit;
    resetBtn.addEventListener('click', () => {
      if (!this.isAdminLoggedIn()) return;
      this.state = {
        administrators: structuredClone(ADMINISTRATORS),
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

  // =========================================================================
  // 08. PENTADBIR SISTEM (SUPABASE AUTH)
  // =========================================================================
  private renderAdmin(): void {
    const syncToneClass =
      this.adminFeedbackTone === 'ok'
        ? ' is-ok'
        : this.adminFeedbackTone === 'warn'
          ? ' is-warn'
          : this.adminFeedbackTone === 'err'
            ? ' is-err'
            : '';

    if (this.adminEmail) {
      const activeCard = el('section', 'card');
      activeCard.append(
        el('h2', 'section-heading', 'Sesi Pentadbir Sistem Aktif'),
        el(
          'p',
          'section-sub',
          'Anda kini mempunyai akses penuh untuk membetulkan dan mengemaskini data sekolah terus daripada portal ini.'
        )
      );

      if (this.adminFeedback) {
        activeCard.appendChild(el('div', `sync-banner${syncToneClass}`, this.adminFeedback));
      }

      const infoGrid = el('div', 'admin-status-grid');
      const emailTile = el('div', 'kpi-tile');
      emailTile.append(
        el('div', 'kpi-label', 'Emel Pentadbir'),
        el('div', 'meta-line mono', this.adminEmail)
      );
      const staffTile = el('div', 'kpi-tile');
      const count2026 = this.state.staffList.filter((s) => s.year === '2026').length;
      staffTile.append(
        el('div', 'kpi-label', 'Rekod Staf Tahun 2026'),
        el('div', 'kpi-value tabular-nums', String(count2026))
      );
      infoGrid.append(emailTile, staffTile);
      activeCard.appendChild(infoGrid);

      const jumpLabel = el('div', 'toolbar-label', 'Pintasan Kemaskini Data');
      activeCard.appendChild(jumpLabel);

      const jumpGroup = el('div', 'btn-group');
      jumpGroup.style.marginBottom = '16px';

      const goAdmins = el('button', 'btn btn-primary', 'Edit Barisan Pentadbir') as HTMLButtonElement;
      goAdmins.type = 'button';
      goAdmins.addEventListener('click', () => {
        this.editAdminsMode = true;
        this.switchModule('dashboard');
      });

      const goHistory = el('button', 'btn btn-primary', 'Edit Sejarah') as HTMLButtonElement;
      goHistory.type = 'button';
      goHistory.addEventListener('click', () => this.switchModule('sejarah'));

      const goStaff = el('button', 'btn btn-primary', 'Edit Pukal Staf') as HTMLButtonElement;
      goStaff.type = 'button';
      goStaff.addEventListener('click', () => {
        this.bulkEditMode = true;
        this.switchModule('direktori');
      });

      const goStats = el('button', 'btn btn-primary', 'Edit Statistik Murid') as HTMLButtonElement;
      goStats.type = 'button';
      goStats.addEventListener('click', () => this.switchModule('statistik'));

      jumpGroup.append(goAdmins, goHistory, goStaff, goStats);
      activeCard.appendChild(jumpGroup);

      const sessionGroup = el('div', 'btn-group');
      const pushNowBtn = el('button', 'btn btn-gold', 'Hantar Data ke Supabase') as HTMLButtonElement;
      pushNowBtn.type = 'button';
      pushNowBtn.disabled = !isSupabaseConfigured() || this.supabaseBusy;
      pushNowBtn.addEventListener('click', () => {
        void this.pushToSupabase(false).then(() => {
          this.adminFeedbackTone =
            this.supabaseTone === 'ok' ? 'ok' : this.supabaseTone === 'warn' ? 'warn' : 'err';
          this.adminFeedback = this.supabaseMessage;
          if (this.activeModule === 'admin') this.switchModule('admin');
        });
      });

      const logoutBtn = el('button', 'btn btn-danger', 'Log Keluar Pentadbir') as HTMLButtonElement;
      logoutBtn.type = 'button';
      logoutBtn.addEventListener('click', () => {
        void signOutAdmin().then(() => {
          this.adminEmail = null;
          this.editAdminsMode = false;
          this.bulkEditMode = false;
          this.bulkPanelOpen = false;
          this.editingTimelineId = null;
          this.adminFeedbackTone = 'ok';
          this.adminFeedback = 'Anda telah log keluar daripada mod Pentadbir Sistem.';
          this.updateAdminTopbarButton();
          this.switchModule('admin');
        });
      });

      sessionGroup.append(pushNowBtn, logoutBtn);
      activeCard.appendChild(sessionGroup);
      activeCard.appendChild(
        this.createSqlCopyBox('Skrip SQL Polisi RLS Pentadbir (Pastikan telah dijalankan di Supabase)')
      );
      this.contentEl.appendChild(activeCard);
      return;
    }

    // Logged out view
    const authCard = el('section', 'card auth-card');
    authCard.append(
      el('h2', 'section-heading', 'Pentadbir Sistem SK Bahang'),
      el(
        'p',
        'section-sub',
        'Log masuk menggunakan akaun Supabase Auth rasmi sekolah untuk membetulkan senarai guru/AKP, pentadbir, sejarah dan statistik murid secara terus. Pengunjung awam boleh melihat semua maklumat secara bacaan sahaja.'
      )
    );

    if (!isSupabaseConfigured()) {
      authCard.appendChild(
        el(
          'div',
          'sync-banner is-warn',
          'Konfigurasi Supabase belum ditetapkan dalam pemboleh ubah persekitaran.'
        )
      );
    }

    if (this.adminFeedback) {
      authCard.appendChild(el('div', `sync-banner${syncToneClass}`, this.adminFeedback));
    }

    const modeGroup = el('div', 'btn-group');
    modeGroup.style.marginBottom = '10px';
    const loginModeBtn = el(
      'button',
      `btn ${this.adminAuthMode === 'login' ? 'btn-active' : ''}`,
      'Log Masuk'
    ) as HTMLButtonElement;
    loginModeBtn.type = 'button';
    loginModeBtn.addEventListener('click', () => {
      this.adminAuthMode = 'login';
      this.adminFeedback = '';
      this.switchModule('admin');
    });

    const signupModeBtn = el(
      'button',
      `btn ${this.adminAuthMode === 'signup' ? 'btn-active' : ''}`,
      'Daftar Akaun Pentadbir'
    ) as HTMLButtonElement;
    signupModeBtn.type = 'button';
    signupModeBtn.addEventListener('click', () => {
      this.adminAuthMode = 'signup';
      this.adminFeedback = '';
      this.switchModule('admin');
    });
    modeGroup.append(loginModeBtn, signupModeBtn);
    authCard.appendChild(modeGroup);

    const form = el('form', 'auth-form');

    const emailField = el('div', 'auth-field');
    const emailLabel = el('label', 'auth-label', 'Emel Pentadbir');
    emailLabel.htmlFor = 'admin-email-input';
    const emailInput = el('input', 'text-input') as HTMLInputElement;
    emailInput.id = 'admin-email-input';
    emailInput.type = 'email';
    emailInput.required = true;
    emailInput.maxLength = 160;
    emailInput.autocomplete = 'username';
    emailInput.placeholder = 'sekolah-7470-cm2@moe-dl.edu.my';
    emailField.append(emailLabel, emailInput);

    const pwField = el('div', 'auth-field');
    const pwLabel = el('label', 'auth-label', 'Kata Laluan');
    pwLabel.htmlFor = 'admin-password-input';
    const pwInput = el('input', 'text-input') as HTMLInputElement;
    pwInput.id = 'admin-password-input';
    pwInput.type = 'password';
    pwInput.required = true;
    pwInput.minLength = 6;
    pwInput.maxLength = 128;
    pwInput.autocomplete =
      this.adminAuthMode === 'login' ? 'current-password' : 'new-password';
    pwInput.placeholder = 'Sekurang-kurangnya 6 aksara';
    pwField.append(pwLabel, pwInput);

    const submitBtn = el(
      'button',
      'btn btn-primary',
      this.adminBusy
        ? 'Memproses...'
        : this.adminAuthMode === 'login'
          ? 'Log Masuk sebagai Pentadbir'
          : 'Daftar Akaun Pentadbir'
    ) as HTMLButtonElement;
    submitBtn.type = 'submit';
    submitBtn.disabled = !isSupabaseConfigured() || this.adminBusy;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!isSupabaseConfigured() || this.adminBusy) return;
      const email = emailInput.value.trim();
      const password = pwInput.value;
      this.adminBusy = true;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Memproses...';

      const task =
        this.adminAuthMode === 'login'
          ? signInAdmin(email, password)
          : signUpAdmin(email, password);

      void task.then((res) => {
        this.adminBusy = false;
        pwInput.value = '';
        if (!res.ok) {
          this.adminFeedbackTone = 'err';
          this.adminFeedback = res.error ?? 'Pengesahan pentadbir gagal.';
          this.switchModule('admin');
          return;
        }
        if (res.needsConfirmation) {
          this.adminFeedbackTone = 'warn';
          this.adminFeedback =
            'Akaun berjaya didaftarkan. Sila semak emel anda untuk pengesahan sebelum log masuk.';
          this.adminAuthMode = 'login';
          this.switchModule('admin');
          return;
        }
        this.adminEmail = res.email ?? email;
        this.adminFeedbackTone = 'ok';
        this.adminFeedback =
          'Log masuk berjaya. Semua borang suntingan data kini dibuka.';
        this.updateAdminTopbarButton();
        this.switchModule('admin');
      });
    });

    form.append(emailField, pwField, submitBtn);
    authCard.appendChild(form);

    authCard.appendChild(
      this.renderReadOnlyHintText(
        'Sesi pentadbir disimpan dalam memori pelayar sahaja dan akan luput apabila halaman ditutup atau dimuat semula demi keselamatan data.'
      )
    );

    this.contentEl.appendChild(authCard);

    const sqlCard = el('section', 'card');
    sqlCard.append(
      el('h3', 'section-heading', 'Polisi Keselamatan Supabase (RLS)'),
      el(
        'p',
        'section-sub',
        'Jalankan skrip SQL terkini di Supabase SQL Editor sekali sahaja supaya hanya pentadbir yang log masuk boleh menyimpan atau mengemaskini data sekolah.'
      ),
      this.createSqlCopyBox('Skrip SQL Jadual spsms_state & Polisi RLS')
    );
    this.contentEl.appendChild(sqlCard);
  }

  private renderReadOnlyHintText(text: string): HTMLElement {
    const note = el('div', 'meta-line', text);
    note.style.marginTop = '12px';
    return note;
  }
}
