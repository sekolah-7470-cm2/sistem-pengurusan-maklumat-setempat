import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import {
  ADMINISTRATORS,
  INITIAL_ENROLMENT,
  INITIAL_STAFF_LIST,
  INITIAL_TIMELINE,
  type Administrator,
  type EnrolmentRow,
  type PersistedSchoolState,
  type StaffMember,
  type StaffUnit,
  type TimelineEvent,
} from './schoolData.ts';

export const SUPABASE_TABLE = 'spsms_state';

export const SUPABASE_SETUP_SQL = `create table if not exists public.spsms_state (
  school_code text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.spsms_state enable row level security;

drop policy if exists "Baca Data SK Bahang" on public.spsms_state;
create policy "Baca Data SK Bahang"
  on public.spsms_state for select
  using (school_code = 'XBA4128');

drop policy if exists "Simpan Data SK Bahang" on public.spsms_state;
create policy "Simpan Data SK Bahang"
  on public.spsms_state for insert
  with check (school_code = 'XBA4128' and auth.role() = 'authenticated');

drop policy if exists "Kemaskini Data SK Bahang" on public.spsms_state;
create policy "Kemaskini Data SK Bahang"
  on public.spsms_state for update
  using (school_code = 'XBA4128' and auth.role() = 'authenticated')
  with check (school_code = 'XBA4128' and auth.role() = 'authenticated');`;

const VALID_YEARS = new Set(['2025', '2026', '2027']);
const VALID_UNITS = new Set<StaffUnit>([
  'Pentadbir',
  'Sesi Pagi Perdana',
  'Sesi Pagi Pra',
  'Sesi Petang Perdana',
  '2 Alam',
  'Guru Prasekolah Petang',
  'Guru PPKI Sesi Pagi',
  'AKP Pejabat Am',
  'PPM Prasekolah',
  'PPM PPKI',
]);

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';

function getEnvConfig(): {url: string; key: string} {
  const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim();
  return {url, key};
}

function isValidHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export function isSupabaseConfigured(): boolean {
  const {url, key} = getEnvConfig();
  return isValidHttpsUrl(url) && key.length > 0;
}

export function getSupabaseHostLabel(): string {
  const {url} = getEnvConfig();
  if (!isValidHttpsUrl(url)) return 'Belum dikonfigurasi';
  return new URL(url).hostname;
}

function getClient(): SupabaseClient | null {
  const {url, key} = getEnvConfig();
  if (!isValidHttpsUrl(url) || !key) {
    return null;
  }
  const configKey = `${url}|${key}`;
  if (!cachedClient || cachedConfigKey !== configKey) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedConfigKey = configKey;
  }
  return cachedClient;
}

function isTableMissingError(error: {code?: string; message?: string} | null): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  return code === 'PGRST205' || code === '42P01' || msg.includes('schema cache') || msg.includes('does not exist');
}

function sanitizeText(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeCount(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(5000, Math.floor(value)));
}

function sanitizeTimeline(raw: unknown): TimelineEvent[] {
  if (!Array.isArray(raw) || raw.length === 0) return [...INITIAL_TIMELINE];
  const valid: TimelineEvent[] = [];
  for (const item of raw.slice(0, 200)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const year = sanitizeText(rec.year, '', 40);
    const title = sanitizeText(rec.title, '', 160);
    if (!year || !title) continue;
    valid.push({
      id: typeof rec.id === 'number' && Number.isFinite(rec.id) ? rec.id : valid.length + 1,
      year,
      title,
      desc: sanitizeText(rec.desc, 'Rekod sejarah SPSMS SK Bahang.', 600),
    });
  }
  return valid.length > 0 ? valid : [...INITIAL_TIMELINE];
}

function sanitizeStaffList(raw: unknown): StaffMember[] {
  if (!Array.isArray(raw) || raw.length === 0) return [...INITIAL_STAFF_LIST];
  const valid: StaffMember[] = [];
  for (const item of raw.slice(0, 500)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const name = sanitizeText(rec.name, '', 140);
    if (!name) continue;
    const yearRaw = typeof rec.year === 'string' && VALID_YEARS.has(rec.year) ? rec.year : '2026';
    const unitRaw =
      typeof rec.unit === 'string' && VALID_UNITS.has(rec.unit as StaffUnit)
        ? (rec.unit as StaffUnit)
        : 'Sesi Pagi Perdana';
    const genderRaw = rec.gender === 'Lelaki' ? 'Lelaki' : 'Perempuan';
    const categoryTypeRaw = rec.categoryType === 'AKP & PPM' ? 'AKP & PPM' : 'Guru';
    valid.push({
      id: typeof rec.id === 'number' && Number.isFinite(rec.id) ? rec.id : valid.length + 1,
      year: yearRaw as '2025' | '2026' | '2027',
      name,
      unit: unitRaw,
      role: sanitizeText(rec.role, 'Guru Akademik', 140),
      grade: typeof rec.grade === 'string' ? rec.grade.trim().slice(0, 30) : 'DG10',
      category: typeof rec.category === 'string' ? rec.category.trim().slice(0, 40) : '',
      gender: genderRaw,
      categoryType: categoryTypeRaw,
    });
  }
  return valid.length > 0 ? valid : [...INITIAL_STAFF_LIST];
}

function sanitizeAdministrators(raw: unknown): Administrator[] {
  if (!Array.isArray(raw) || raw.length === 0) return structuredClone(ADMINISTRATORS);
  const valid: Administrator[] = [];
  for (const item of raw.slice(0, 30)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const role = sanitizeText(rec.role, '', 100);
    const name = sanitizeText(rec.name, '', 140);
    if (!role || !name) continue;
    valid.push({
      role,
      name,
      phone: sanitizeText(rec.phone, '-', 40),
      note: sanitizeText(rec.note, '', 200),
      isPrincipal: Boolean(rec.isPrincipal),
    });
  }
  return valid.length > 0 ? valid : structuredClone(ADMINISTRATORS);
}

function sanitizeEnrolmentRows(raw: unknown, fallback: EnrolmentRow[]): EnrolmentRow[] {
  if (!Array.isArray(raw) || raw.length === 0) return structuredClone(fallback);
  const valid: EnrolmentRow[] = [];
  for (const item of raw.slice(0, 20)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const level = sanitizeText(rec.level, '', 100);
    if (!level) continue;
    valid.push({
      level,
      shortLabel: sanitizeText(rec.shortLabel, level.slice(0, 12), 24),
      classes: sanitizeCount(rec.classes, 0),
      boys: sanitizeCount(rec.boys, 0),
      girls: sanitizeCount(rec.girls, 0),
    });
  }
  return valid.length > 0 ? valid : structuredClone(fallback);
}

function sanitizePayload(raw: unknown): PersistedSchoolState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const enrolObj =
    obj.enrolment && typeof obj.enrolment === 'object'
      ? (obj.enrolment as Record<string, unknown>)
      : {};
  return {
    administrators: sanitizeAdministrators(obj.administrators),
    timeline: sanitizeTimeline(obj.timeline),
    staffList: sanitizeStaffList(obj.staffList),
    enrolment: {
      '2025': sanitizeEnrolmentRows(enrolObj['2025'], INITIAL_ENROLMENT['2025']),
      '2026': sanitizeEnrolmentRows(enrolObj['2026'], INITIAL_ENROLMENT['2026']),
      '2027': sanitizeEnrolmentRows(enrolObj['2027'], INITIAL_ENROLMENT['2027']),
    },
  };
}

export interface SupabaseAuthResult {
  ok: boolean;
  email?: string;
  needsConfirmation?: boolean;
  error?: string;
}

export async function getCurrentAdminEmail(): Promise<string | null> {
  const client = getClient();
  if (!client) return null;
  try {
    const {data} = await client.auth.getUser();
    return data.user?.email ?? null;
  } catch {
    return null;
  }
}

export async function signInAdmin(
  email: string,
  password: string
): Promise<SupabaseAuthResult> {
  const client = getClient();
  if (!client) {
    return {ok: false, error: 'Konfigurasi Supabase belum ditetapkan.'};
  }
  const cleanEmail = email.trim();
  if (!cleanEmail || !password) {
    return {ok: false, error: 'Sila masukkan emel dan kata laluan pentadbir.'};
  }
  try {
    const {data, error} = await client.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error) {
      return {ok: false, error: error.message};
    }
    return {ok: true, email: data.user?.email ?? cleanEmail};
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal log masuk pentadbir.',
    };
  }
}

export async function signUpAdmin(
  email: string,
  password: string
): Promise<SupabaseAuthResult> {
  const client = getClient();
  if (!client) {
    return {ok: false, error: 'Konfigurasi Supabase belum ditetapkan.'};
  }
  const cleanEmail = email.trim();
  if (!cleanEmail || password.length < 6) {
    return {ok: false, error: 'Kata laluan mesti sekurang-kurangnya 6 aksara.'};
  }
  try {
    const {data, error} = await client.auth.signUp({
      email: cleanEmail,
      password,
    });
    if (error) {
      return {ok: false, error: error.message};
    }
    const signedIn = Boolean(data.session?.user);
    return {
      ok: true,
      email: data.user?.email ?? cleanEmail,
      needsConfirmation: !signedIn,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal mendaftar akaun pentadbir.',
    };
  }
}

export async function signOutAdmin(): Promise<void> {
  const client = getClient();
  if (!client) return;
  try {
    await client.auth.signOut();
  } catch {
    // Ignore sign-out errors.
  }
}

export interface SupabaseFetchResult {
  ok: boolean;
  state: PersistedSchoolState | null;
  updatedAt: string | null;
  tableMissing?: boolean;
  error?: string;
}

export interface SupabaseWriteResult {
  ok: boolean;
  updatedAt?: string;
  tableMissing?: boolean;
  error?: string;
}

export interface SupabaseCheckResult {
  ok: boolean;
  tableMissing?: boolean;
  hasRow?: boolean;
  updatedAt?: string | null;
  error?: string;
}

export async function testSupabaseConnection(schoolCode: string): Promise<SupabaseCheckResult> {
  const client = getClient();
  if (!client) {
    return {
      ok: false,
      error: 'Konfigurasi VITE_SUPABASE_URL atau VITE_SUPABASE_PUBLISHABLE_KEY belum ditetapkan.',
    };
  }
  try {
    const {data, error} = await client
      .from(SUPABASE_TABLE)
      .select('school_code, updated_at')
      .eq('school_code', schoolCode)
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        tableMissing: isTableMissingError(error),
        error: isTableMissingError(error)
          ? "Jadual 'spsms_state' belum wujud dalam Supabase. Jalankan skrip SQL di bawah sekali di SQL Editor."
          : error.message,
      };
    }

    return {
      ok: true,
      hasRow: Boolean(data),
      updatedAt: data?.updated_at ?? null,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menghubungi pelayan Supabase.',
    };
  }
}

export async function fetchSchoolState(schoolCode: string): Promise<SupabaseFetchResult> {
  const client = getClient();
  if (!client) {
    return {
      ok: false,
      state: null,
      updatedAt: null,
      error: 'Konfigurasi Supabase belum ditetapkan.',
    };
  }
  try {
    const {data, error} = await client
      .from(SUPABASE_TABLE)
      .select('payload, updated_at')
      .eq('school_code', schoolCode)
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        state: null,
        updatedAt: null,
        tableMissing: isTableMissingError(error),
        error: isTableMissingError(error)
          ? "Jadual 'spsms_state' belum wujud dalam Supabase."
          : error.message,
      };
    }

    if (!data) {
      return {ok: true, state: null, updatedAt: null};
    }

    const sanitized = sanitizePayload(data.payload);
    if (!sanitized) {
      return {
        ok: false,
        state: null,
        updatedAt: data.updated_at ?? null,
        error: 'Format data awan tidak sah dan diabaikan.',
      };
    }

    return {
      ok: true,
      state: sanitized,
      updatedAt: data.updated_at ?? null,
    };
  } catch (err) {
    return {
      ok: false,
      state: null,
      updatedAt: null,
      error: err instanceof Error ? err.message : 'Gagal memuat turun data daripada Supabase.',
    };
  }
}

export async function pushSchoolState(
  schoolCode: string,
  state: PersistedSchoolState
): Promise<SupabaseWriteResult> {
  const client = getClient();
  if (!client) {
    return {
      ok: false,
      error: 'Konfigurasi Supabase belum ditetapkan.',
    };
  }
  const now = new Date().toISOString();
  try {
    const {error} = await client.from(SUPABASE_TABLE).upsert(
      {
        school_code: schoolCode,
        payload: state,
        updated_at: now,
      },
      {onConflict: 'school_code'}
    );

    if (error) {
      return {
        ok: false,
        tableMissing: isTableMissingError(error),
        error: isTableMissingError(error)
          ? "Jadual 'spsms_state' belum wujud dalam Supabase."
          : error.message,
      };
    }

    return {ok: true, updatedAt: now};
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menyimpan data ke Supabase.',
    };
  }
}
