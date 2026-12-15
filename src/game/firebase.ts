import {
  ADMIN_PLAYER_ID,
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BENTLEY_CASE_DURATION_MS,
  BONUS_PASS_CYCLE_MS,
  COMPANION_CLASSES,
  COOP_MAX_PLAYERS,
  DEFAULT_DAILY_REWARDS,
  DEFAULT_KOPUS_PROGRESS,
  DEFAULT_PERMANENT_UPGRADES,
  DEFAULT_VEHICLE_PROGRESS,
  FIGHTER_CLASSES,
  LOCAL_UID_KEY,
  OWNER_PLAYER_ID,
  SEASON_CYCLE_MS,
  SEASON_DURATION_MS,
  SNOWY_GIFT_COOLDOWN_MS,
  SNOWY_GIFT_MAX_HP,
  ZAVOYEVATEL_CYCLE_MS,
  ZAVOYEVATEL_TRANSITION_FREEZE_MS,
  ZAVA_WINDOW_DURATION_MS,
} from './constants';
import {
  applyPromoCodeRewardsToProgress,
  assignNextCoopSlot,
  clampStablePingMs,
  computeBentleyCaseState,
  computeBonusPassState,
  computeNextMicroPing,
  computeNextRankOverrideRp,
  computeSeasonSoftResetRp,
  computeSnowyGiftRewards,
  createInitialPlayerStats,
  DEFAULT_ARENA_MAP_PROGRESS,
  deriveShortPlayerId,
  executeRepeatingTop5SeasonCycle,
  extractAppointedAdminIds,
  filterActiveSnowyGiftPlayers,
  filterRealLeaderboardEntries,
  formatTransferNotificationMessage,
  generateRoomCode,
  getBonusPassThemeForCycle,
  getCoopSpawnPoint,
  getRankForPoints,
  getVehicleStats,
  isAdminPlayerId,
  isAutomatedBotClient,
  isBanActive,
  isEntryBanned,
  isFakeBotLeaderboardName,
  isOwnerPlayerId,
  isRealHumanLeaderboardEligible,
  isValidRealAuthUid,
  isValidRoomCode,
  isValidShortPlayerId,
  loadCycleLimitsState,
  loadSavedProgress,
  mergeCloudAndLocalProgress,
  normalizeArenaMapProgress,
  normalizeCompanionProgress,
  normalizeDailyRewards,
  normalizeKopusProgress,
  normalizePromoCodeString,
  normalizeRedeemedCodes,
  normalizeShortId,
  normalizeVehicleProgress,
  sanitizeNickname,
  saveCycleLimitsState,
  selectSeasonLeaderboardTop5,
  shouldKeepZavoyevatelStatus,
  validateAdminCarIdAdjustment,
  validateAdminUcAdjustment,
  validateOwnerAdminAssignment,
  validatePromoCodeForBuild,
  validateTonTransfer,
} from './rules';
import type {
  AdminRoleEntry,
  AppealEntry,
  BanRecord,
  BentleyCaseMeta,
  BonusPassMeta,
  CloudStatus,
  CoopEnemyHitEvent,
  CoopHostWorldSync,
  CoopPlayerSync,
  CoopRoomState,
  DuelHitEvent,
  DuelInvite,
  DuelPlayerSync,
  DuelQueueEntry,
  DuelRoomState,
  FighterClassId,
  KopusId,
  LeaderboardEntry,
  PlayerDirectoryEntry,
  PlayerNotification,
  PromoCodeDef,
  PromoVehicleBonusId,
  RankDef,
  SavedProgress,
  SeasonMeta,
  SnowyGiftDamageEntry,
  SnowyGiftMeta,
  SnowyGiftRoomPlayerSync,
  SnowyGiftVictorySummary,
  ZavoyevatelMeta,
} from './types';

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBSPa1VIDGxA3eAzzNmRKffXpdzJoFHl6o',
  authDomain: 'kiyber-arkada.firebaseapp.com',
  projectId: 'kiyber-arkada',
  storageBucket: 'kiyber-arkada.firebasestorage.app',
  messagingSenderId: '182556356735',
  appId: '1:182556356735:web:5d96b3ccda71b23fbf8f4a',
  measurementId: 'G-FY6TEQYEM3',
} as const;

export const FIREBASE_DATABASE_URL = 'https://kiyber-arkada-default-rtdb.firebaseio.com';

const CDN_BASE = 'https://www.gstatic.com/firebasejs/10.12.2';

interface FirebaseSdkModules {
  initializeApp: (cfg: Record<string, string>) => unknown;
  getApps: () => unknown[];
  getAuth: (app: unknown) => { currentUser: { uid: string } | null };
  signInAnonymously: (auth: unknown) => Promise<{ user: { uid: string } }>;
  getDatabase: (app: unknown, url?: string) => unknown;
  goOffline: (db: unknown) => void;
  goOnline: (db: unknown) => void;
  ref: (db: unknown, path: string) => unknown;
  set: (dbRef: unknown, val: unknown) => Promise<void>;
  get: (dbRef: unknown) => Promise<{ exists: () => boolean; val: () => unknown }>;
  update: (dbRef: unknown, val: Record<string, unknown>) => Promise<void>;
  remove: (dbRef: unknown) => Promise<void>;
  push: (dbRef: unknown) => { key: string | null };
  onValue: (
    dbRef: unknown,
    cb: (snap: { exists: () => boolean; val: () => unknown }) => void,
    onError?: (err: unknown) => void
  ) => () => void;
  onChildAdded: (
    dbRef: unknown,
    cb: (snap: { key: string | null; val: () => unknown }) => void
  ) => () => void;
  onDisconnect: (dbRef: unknown) => {
    remove: () => Promise<void>;
    set: (val: unknown) => Promise<void>;
  };
  runTransaction: (
    dbRef: unknown,
    transactionUpdate: (currentData: unknown) => unknown
  ) => Promise<{ committed: boolean; snapshot: { exists: () => boolean; val: () => unknown } }>;
}

function getOrCreateLocalUid(): string {
  try {
    if (typeof localStorage !== 'undefined') {
      const existing = localStorage.getItem(LOCAL_UID_KEY);
      if (existing && existing.length >= 6) return existing;
      const generated = `local_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      localStorage.setItem(LOCAL_UID_KEY, generated);
      return generated;
    }
  } catch {
    // ignore storage errors
  }
  return `local_${Math.random().toString(36).slice(2, 10)}`;
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timeout`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

class FirebaseCloudService {
  private sdk: FirebaseSdkModules | null = null;
  private app: unknown = null;
  private auth: { currentUser: { uid: string } | null } | null = null;
  private db: unknown = null;
  private uid: string = getOrCreateLocalUid();
  private status: CloudStatus = 'connecting';
  private pingMs = 15;
  private pingTick = 0;

  private inFlightConnect: Promise<boolean> | null = null;
  private syncTimer: ReturnType<typeof setTimeout> | null = null;
  private hasPendingCloudWrite = false;
  private lastSyncedProgress: SavedProgress | null = null;
  private getLatestLocalProgress: (() => SavedProgress) | null = null;
  private onMergedCallback: ((merged: SavedProgress) => void) | null = null;

  private statusListeners = new Set<(status: CloudStatus, uid: string, pingMs: number) => void>();
  private banListeners = new Set<(banned: boolean, record: BanRecord | null) => void>();
  private adminMapListeners = new Set<(admins: Record<string, unknown>) => void>();
  private monitorStarted = false;
  private monitorInterval: ReturnType<typeof setInterval> | null = null;
  private onlineHandler: (() => void) | null = null;
  private offlineHandler: (() => void) | null = null;
  private connUnsub: (() => void) | null = null;
  private banUnsub: (() => void) | null = null;
  private bannedMapUnsub: (() => void) | null = null;
  private adminsUnsub: (() => void) | null = null;
  private bannedMapCache: Record<string, unknown> = {};
  private adminsMapCache: Record<string, unknown> = {};
  private isBanned = false;
  private selfBanRecord: BanRecord | null = null;
  private everConnected = false;
  private initialCloudMergedAt = 0;
  private processedNotifIds = new Set<string>();
  private zavCycleInFlight: Promise<{
    ok: boolean;
    updatedCount: number;
    seasonNumber?: number;
    cycleId?: number;
    nextEndsAt?: number;
    error?: string;
  }> | null = null;

  public getUid(): string {
    return this.uid;
  }

  public getIsBanned(): boolean {
    return this.isBanned;
  }

  public getSelfBanRecord(): BanRecord | null {
    return this.selfBanRecord;
  }

  public isShortIdOwner(shortId: unknown): boolean {
    return isOwnerPlayerId(shortId);
  }

  public isShortIdAdmin(shortId: unknown): boolean {
    return isAdminPlayerId(shortId, this.adminsMapCache);
  }

  public getAdminsMap(): Record<string, unknown> {
    return this.adminsMapCache;
  }

  public getStatus(): CloudStatus {
    return this.status;
  }

  public getPingMs(): number {
    return clampStablePingMs(this.pingMs);
  }

  public onAdminsChange(cb: (admins: Record<string, unknown>) => void): () => void {
    this.adminMapListeners.add(cb);
    cb(this.adminsMapCache);
    return () => {
      this.adminMapListeners.delete(cb);
    };
  }

  public onBanChange(cb: (banned: boolean, record: BanRecord | null) => void): () => void {
    this.banListeners.add(cb);
    cb(this.isBanned, this.selfBanRecord);
    return () => {
      this.banListeners.delete(cb);
    };
  }

  private setBannedState(next: boolean, record: BanRecord | null = null): void {
    const prevUntil = this.selfBanRecord?.banUntil ?? null;
    const nextUntil = record?.banUntil ?? null;
    if (this.isBanned === next && prevUntil === nextUntil && this.selfBanRecord?.reason === record?.reason) {
      return;
    }
    this.isBanned = next;
    this.selfBanRecord = next ? record : null;
    for (const cb of this.banListeners) {
      cb(this.isBanned, this.selfBanRecord);
    }
  }

  public onStatusChange(
    cb: (status: CloudStatus, uid: string, pingMs: number) => void
  ): () => void {
    this.statusListeners.add(cb);
    cb(this.status, this.uid, this.getPingMs());
    return () => {
      this.statusListeners.delete(cb);
    };
  }

  private notifyStatusListeners(): void {
    const safePing = this.getPingMs();
    for (const cb of this.statusListeners) {
      cb(this.status, this.uid, safePing);
    }
  }

  private setStatus(next: CloudStatus): void {
    if (this.status === next) return;
    this.status = next;
    if (next === 'connected') {
      this.pingMs = 15;
    }
    this.notifyStatusListeners();
  }

  private isBrowserOnline(): boolean {
    return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  }

  private async loadSdk(): Promise<FirebaseSdkModules | null> {
    if (this.sdk) return this.sdk;
    try {
      const [appMod, authMod, dbMod] = await withTimeout(
        Promise.all([
          import(/* @vite-ignore */ `${CDN_BASE}/firebase-app.js`),
          import(/* @vite-ignore */ `${CDN_BASE}/firebase-auth.js`),
          import(/* @vite-ignore */ `${CDN_BASE}/firebase-database.js`),
        ]),
        8000,
        'Firebase CDN import'
      );

      this.sdk = {
        initializeApp: appMod.initializeApp,
        getApps: appMod.getApps,
        getAuth: authMod.getAuth,
        signInAnonymously: authMod.signInAnonymously,
        getDatabase: dbMod.getDatabase,
        goOffline: dbMod.goOffline,
        goOnline: dbMod.goOnline,
        ref: dbMod.ref,
        set: dbMod.set,
        get: dbMod.get,
        update: dbMod.update,
        remove: dbMod.remove,
        push: dbMod.push,
        onValue: dbMod.onValue,
        onChildAdded: dbMod.onChildAdded,
        onDisconnect: dbMod.onDisconnect,
        runTransaction: dbMod.runTransaction,
      };
      return this.sdk;
    } catch {
      return null;
    }
  }

  private handleBecameOffline(): void {
    if (this.syncTimer !== null) {
      clearTimeout(this.syncTimer);
      this.syncTimer = null;
    }
    if (this.sdk && this.db) {
      try {
        this.sdk.goOffline(this.db);
      } catch {
        // ignore
      }
    }
    this.setStatus('offline');
  }

  private startConnectivityMonitor(): void {
    if (this.monitorStarted || typeof window === 'undefined') return;
    this.monitorStarted = true;

    this.onlineHandler = () => {
      this.setStatus('connecting');
      void this.attemptConnect();
    };
    this.offlineHandler = () => {
      this.handleBecameOffline();
    };

    window.addEventListener('online', this.onlineHandler);
    window.addEventListener('offline', this.offlineHandler);

    // Lightweight periodic check every 4 seconds (non-blocking)
    this.monitorInterval = setInterval(() => {
      if (!this.isBrowserOnline()) {
        this.handleBecameOffline();
        return;
      }

      if (this.status !== 'connected') {
        if (!this.inFlightConnect) {
          void this.attemptConnect();
        }
        return;
      }

      // Gently nudge stable ping strictly within 14-16ms while ONLINE
      this.pingTick++;
      const nextPing = computeNextMicroPing(this.pingTick);
      if (nextPing !== this.pingMs) {
        this.pingMs = nextPing;
        this.notifyStatusListeners();
      }

      // Flush any progress queued while temporarily offline
      if (this.hasPendingCloudWrite && this.lastSyncedProgress) {
        this.hasPendingCloudWrite = false;
        void this.writeProgressImmediate(this.lastSyncedProgress);
      }
    }, 4000);
  }

  public stopMonitor(): void {
    if (typeof window !== 'undefined') {
      if (this.onlineHandler) {
        window.removeEventListener('online', this.onlineHandler);
        this.onlineHandler = null;
      }
      if (this.offlineHandler) {
        window.removeEventListener('offline', this.offlineHandler);
        this.offlineHandler = null;
      }
    }
    if (this.monitorInterval !== null) {
      clearInterval(this.monitorInterval);
      this.monitorInterval = null;
    }
    if (this.connUnsub) {
      this.connUnsub();
      this.connUnsub = null;
    }
    if (this.banUnsub) {
      this.banUnsub();
      this.banUnsub = null;
    }
    if (this.bannedMapUnsub) {
      this.bannedMapUnsub();
      this.bannedMapUnsub = null;
    }
    if (this.adminsUnsub) {
      this.adminsUnsub();
      this.adminsUnsub = null;
    }
    this.monitorStarted = false;
  }

  public initAndSync(
    localProgress: SavedProgress,
    onMerged: (merged: SavedProgress) => void,
    getLatestLocal?: () => SavedProgress
  ): Promise<boolean> {
    this.lastSyncedProgress = localProgress;
    this.onMergedCallback = onMerged;
    if (getLatestLocal) {
      this.getLatestLocalProgress = getLatestLocal;
    }
    this.startConnectivityMonitor();
    return this.attemptConnect();
  }

  public async attemptConnect(): Promise<boolean> {
    if (!this.isBrowserOnline()) {
      this.handleBecameOffline();
      return false;
    }

    if (this.inFlightConnect) {
      return this.inFlightConnect;
    }

    this.inFlightConnect = (async () => {
      if (this.status !== 'connected') {
        this.setStatus('connecting');
      }

      const sdk = await this.loadSdk();
      if (!sdk || !this.isBrowserOnline()) {
        this.handleBecameOffline();
        return false;
      }

      try {
        const existing = sdk.getApps();
        this.app = existing.length > 0 ? existing[0] : sdk.initializeApp({ ...FIREBASE_CONFIG });
        this.auth = sdk.getAuth(this.app);
        this.db = sdk.getDatabase(this.app, FIREBASE_DATABASE_URL);

        try {
          sdk.goOnline(this.db);
        } catch {
          // ignore
        }

        // Ensure Firebase Anonymous Auth
        let authUid = this.auth.currentUser?.uid ?? null;
        if (!authUid) {
          const cred = await withTimeout(
            sdk.signInAnonymously(this.auth),
            7000,
            'Firebase Anonymous Auth'
          );
          authUid = cred.user?.uid ?? null;
        }
        if (authUid) {
          this.uid = authUid;
        }

        // Attach .info/connected listener once
        if (!this.connUnsub) {
          const connRef = sdk.ref(this.db, '.info/connected');
          this.connUnsub = sdk.onValue(
            connRef,
            (connSnap) => {
              const isConn = connSnap.val() === true;
              if (isConn && this.isBrowserOnline()) {
                this.everConnected = true;
                this.setStatus('connected');
                if (this.hasPendingCloudWrite && this.lastSyncedProgress) {
                  this.hasPendingCloudWrite = false;
                  void this.writeProgressImmediate(this.lastSyncedProgress);
                }
              } else if (!this.isBrowserOnline()) {
                this.handleBecameOffline();
              } else if (this.everConnected && !isConn) {
                this.setStatus('offline');
              }
            },
            () => {
              this.setStatus('offline');
            }
          );
        }

        // Subscribe to admins/{shortId} map
        if (!this.adminsUnsub) {
          const adminsRootRef = sdk.ref(this.db, 'admins');
          this.adminsUnsub = sdk.onValue(
            adminsRootRef,
            (snap) => {
              this.adminsMapCache =
                snap.exists() && snap.val() && typeof snap.val() === 'object'
                  ? (snap.val() as Record<string, unknown>)
                  : {};
              for (const cb of this.adminMapListeners) {
                cb(this.adminsMapCache);
              }
            },
            () => {
              // ignore
            }
          );
        }

        // Read admins, users/{uid}, and bannedUsers/{uid} together BEFORE enforcing ban
        const userRef = sdk.ref(this.db, `users/${this.uid}`);
        const selfBanDbRef = sdk.ref(this.db, `bannedUsers/${this.uid}`);
        const [adminsSnap, userSnap, initialBanSnap] = await Promise.all([
          withTimeout(sdk.get(sdk.ref(this.db, 'admins')), 4000, 'Admins read').catch(() => null),
          withTimeout(sdk.get(userRef), 6000, 'Cloud Save read'),
          withTimeout(sdk.get(selfBanDbRef), 5000, 'Ban status check'),
        ]);

        if (adminsSnap && adminsSnap.exists() && adminsSnap.val() && typeof adminsSnap.val() === 'object') {
          this.adminsMapCache = adminsSnap.val() as Record<string, unknown>;
          for (const cb of this.adminMapListeners) {
            cb(this.adminsMapCache);
          }
        }

        const cloudRaw = userSnap.exists() ? (userSnap.val() as Partial<SavedProgress>) : null;
        const freshLocal = this.getLatestLocalProgress
          ? this.getLatestLocalProgress()
          : this.lastSyncedProgress ?? loadSavedProgress();

        const merged = mergeCloudAndLocalProgress(freshLocal, cloudRaw);
        if (!isValidShortPlayerId(merged.playerId)) {
          const avoid = new Set<string>();
          let chosen = deriveShortPlayerId(this.uid, avoid);
          for (let attempt = 0; attempt < 6; attempt++) {
            try {
              const [shortSnap, dirSnap] = await Promise.all([
                withTimeout(sdk.get(sdk.ref(this.db, `shortIds/${chosen}`)), 2500, 'Short ID check'),
                withTimeout(sdk.get(sdk.ref(this.db, `playerIds/${chosen}`)), 2500, 'Player ID check'),
              ]);
              const shortUid = shortSnap.exists() ? shortSnap.val() : null;
              const dirVal = dirSnap.exists() ? (dirSnap.val() as { uid?: string }) : null;
              const shortTaken = typeof shortUid === 'string' && shortUid !== this.uid;
              const dirTaken = Boolean(dirVal && dirVal.uid && dirVal.uid !== this.uid);
              if (!shortTaken && !dirTaken) break;
              avoid.add(chosen);
              chosen = deriveShortPlayerId(this.uid, avoid);
            } catch {
              break;
            }
          }
          merged.playerId = chosen;
        }
        merged.shortId = merged.playerId;

        const isSelfAdmin = this.isShortIdAdmin(merged.playerId);

        // Attach live self-ban listener (Admin #6603 / admins can NEVER be blocked!)
        if (!this.banUnsub) {
          this.banUnsub = sdk.onValue(
            selfBanDbRef,
            (banSnap) => {
              const val = banSnap.exists() ? banSnap.val() : null;
              const currentShortId = this.lastSyncedProgress?.playerId ?? merged.playerId;
              if (this.isShortIdAdmin(currentShortId)) {
                this.setBannedState(false, null);
                if (banSnap.exists() && this.sdk && this.db) {
                  void this.sdk.remove(this.sdk.ref(this.db, `bannedUsers/${this.uid}`));
                }
                return;
              }
              const bannedNow = isBanActive(val);
              if (val && !bannedNow && this.sdk && this.db) {
                void this.sdk.remove(this.sdk.ref(this.db, `bannedUsers/${this.uid}`));
              }
              const rec: BanRecord | null =
                bannedNow && val && typeof val === 'object'
                  ? (val as BanRecord)
                  : bannedNow
                  ? { banned: true, bannedAt: Date.now() }
                  : null;
              this.setBannedState(bannedNow, rec);
              if (bannedNow && this.sdk && this.db) {
                void this.sdk.remove(this.sdk.ref(this.db, `leaderboard/${this.uid}`));
              }
            },
            () => {
              // ignore ban listener errors
            }
          );
        }

        if (!this.bannedMapUnsub) {
          const bannedRootRef = sdk.ref(this.db, 'bannedUsers');
          this.bannedMapUnsub = sdk.onValue(
            bannedRootRef,
            (snap) => {
              this.bannedMapCache =
                snap.exists() && snap.val() && typeof snap.val() === 'object'
                  ? (snap.val() as Record<string, unknown>)
                  : {};
            },
            () => {
              // ignore
            }
          );
        }

        const banVal = initialBanSnap.exists() ? initialBanSnap.val() : null;
        if (isSelfAdmin) {
          this.setBannedState(false, null);
          if (initialBanSnap.exists()) {
            void sdk.remove(selfBanDbRef);
          }
        } else {
          const initiallyBanned = isBanActive(banVal);
          if (banVal && !initiallyBanned) {
            void sdk.remove(selfBanDbRef);
          }
          const initialRec: BanRecord | null =
            initiallyBanned && banVal && typeof banVal === 'object'
              ? (banVal as BanRecord)
              : initiallyBanned
              ? { banned: true, bannedAt: Date.now() }
              : null;
          this.setBannedState(initiallyBanned, initialRec);
          if (initiallyBanned) {
            this.lastSyncedProgress = merged;
            this.onMergedCallback?.(merged);
            void sdk.remove(sdk.ref(this.db, `leaderboard/${this.uid}`));
            this.everConnected = true;
            this.pingMs = 15;
            this.setStatus('connected');
            return false;
          }
        }

        this.initialCloudMergedAt = Date.now();
        this.lastSyncedProgress = merged;
        this.onMergedCallback?.(merged);

        await withTimeout(this.writeProgressImmediate(merged), 6000, 'Cloud Save write');
        this.hasPendingCloudWrite = false;
        this.everConnected = true;
        this.pingMs = 15;
        this.setStatus('connected');
        return true;
      } catch {
        this.handleBecameOffline();
        return false;
      }
    })();

    try {
      return await this.inFlightConnect;
    } finally {
      this.inFlightConnect = null;
    }
  }

  public cancelPendingSync(): void {
    if (this.syncTimer !== null) {
      clearTimeout(this.syncTimer);
      this.syncTimer = null;
    }
    this.hasPendingCloudWrite = false;
  }

  public syncProgress(progress: SavedProgress): void {
    this.lastSyncedProgress = progress;
    if (this.isBanned) return;
    if (!this.isBrowserOnline() || !this.sdk || !this.db || this.status !== 'connected') {
      this.hasPendingCloudWrite = true;
      return;
    }

    if (this.syncTimer !== null) {
      clearTimeout(this.syncTimer);
    }
    this.syncTimer = setTimeout(() => {
      this.syncTimer = null;
      void this.writeProgressImmediate(progress);
    }, 350);
  }

  public async writeProgressImmediate(progress: SavedProgress): Promise<void> {
    this.lastSyncedProgress = progress;
    if (this.isBanned) return;
    if (isAutomatedBotClient()) return;
    if (!this.isBrowserOnline() || !this.sdk || !this.db) {
      this.hasPendingCloudWrite = true;
      return;
    }

    const sdk = this.sdk;
    const now = Date.now();
    const rawId = normalizeShortId(progress.playerId || progress.shortId);
    const resolvedPlayerId = isValidShortPlayerId(rawId)
      ? rawId
      : deriveShortPlayerId(this.uid);
    const cleanNick = sanitizeNickname(progress.nickname) || `O‘yinchi-${resolvedPlayerId}`;
    const isZav = Boolean(progress.isZavoyevatel);
    const rankInfo = getRankForPoints(progress.rankPoints, isZav);
    const rankCurrent = rankInfo.current;
    const isAdmin = this.isShortIdAdmin(resolvedPlayerId);
    const adminVisible = typeof progress.adminVisible === 'boolean' ? progress.adminVisible : true;
    const adminHiddenFromLeaderboard = Boolean(progress.adminHiddenFromLeaderboard);
    const normKopus = normalizeKopusProgress(progress.kopus);
    const normVehicles = normalizeVehicleProgress(progress.vehicles);
    const normCompanions = normalizeCompanionProgress(progress.companions);
    const normArenaMaps = normalizeArenaMapProgress(progress.arenaMaps);
    const vehicleStats = getVehicleStats(normVehicles);
    const safeUc =
      typeof progress.uc === 'number' && Number.isFinite(progress.uc) && progress.uc >= 0
        ? Math.floor(progress.uc)
        : 0;

    const userPayload = {
      ...progress,
      playerId: resolvedPlayerId,
      shortId: resolvedPlayerId,
      nickname: sanitizeNickname(progress.nickname),
      uc: safeUc,
      kopus: normKopus,
      vehicles: normVehicles,
      companions: normCompanions,
      arenaMaps: normArenaMaps,
      carIdCount: Math.max(0, Math.floor(progress.carIdCount ?? 0)),
      bestScore: Math.max(0, Math.floor(progress.bestScore ?? 0)),
      bentleyCaseSpins: Math.max(0, Math.floor(progress.bentleyCaseSpins ?? 0)),
      bentleyCaseCycleId: Math.max(1, Math.floor(progress.bentleyCaseCycleId ?? 1)),
      bonusPassClaimedCycles: Array.isArray(progress.bonusPassClaimedCycles)
        ? progress.bonusPassClaimedCycles
        : [],
      realWins: Math.max(0, Math.floor(progress.realWins ?? 0)),
      matchesPlayed: Math.max(
        Math.floor(progress.realWins ?? 0),
        Math.floor(progress.matchesPlayed ?? 0)
      ),
      claimedRankTiers: Array.isArray(progress.claimedRankTiers) ? progress.claimedRankTiers : [],
      dailyRewards: normalizeDailyRewards(progress.dailyRewards),
      redeemedCodes: normalizeRedeemedCodes(progress.redeemedCodes),
      isZavoyevatel: isZav,
      zavoyevatelUntil: progress.zavoyevatelUntil ?? 0,
      zavoyevatelCount: Math.max(0, Math.floor(progress.zavoyevatelCount ?? 0)),
      zavoyevatelLastCycleId: Math.max(0, Math.floor(progress.zavoyevatelLastCycleId ?? 0)),
      seasonNumber: progress.seasonNumber ?? 1,
      isAdmin,
      adminVisible,
      adminHiddenFromLeaderboard,
      rank: {
        id: rankCurrent.id,
        name: rankInfo.shortName,
        tier: rankCurrent.tier,
      },
      updatedAt: progress.updatedAt ?? now,
    };

    const safeRealWins = Math.max(0, Math.floor(progress.realWins ?? 0));
    const safeMatchesPlayed = Math.max(safeRealWins, Math.floor(progress.matchesPlayed ?? 0));

    const leaderboardPayload: LeaderboardEntry = {
      uid: this.uid,
      playerId: resolvedPlayerId,
      shortId: resolvedPlayerId,
      nickname: cleanNick,
      equippedFighter: progress.equippedFighter,
      kopus: normKopus,
      vehicles: normVehicles,
      equippedVehicle: vehicleStats.def?.id ?? null,
      vehicleLevel: vehicleStats.level,
      companions: normCompanions,
      equippedCompanion: normCompanions.equipped,
      winterTheme: Boolean(progress.winterTheme),
      rankPoints: progress.rankPoints,
      rankName: rankInfo.shortName,
      rankTier: rankCurrent.tier,
      isZavoyevatel: isZav,
      zavoyevatelUntil: progress.zavoyevatelUntil ?? 0,
      zavoyevatelCount: Math.max(0, Math.floor(progress.zavoyevatelCount ?? 0)),
      totalTon: progress.totalTon,
      uc: safeUc,
      carIdCount: Math.max(0, Math.floor(progress.carIdCount ?? 0)),
      bestWave: progress.bestWave,
      realWins: safeRealWins,
      matchesPlayed: safeMatchesPlayed,
      isAdmin,
      adminVisible,
      adminHiddenFromLeaderboard,
      updatedAt: now,
      isOnline: true,
    };

    const directoryPayload: PlayerDirectoryEntry = {
      uid: this.uid,
      playerId: resolvedPlayerId,
      shortId: resolvedPlayerId,
      nickname: cleanNick,
      equippedFighter: progress.equippedFighter,
      kopus: normKopus,
      vehicles: normVehicles,
      equippedVehicle: vehicleStats.def?.id ?? null,
      vehicleLevel: vehicleStats.level,
      companions: normCompanions,
      equippedCompanion: normCompanions.equipped,
      rankPoints: progress.rankPoints,
      isZavoyevatel: isZav,
      zavoyevatelCount: Math.max(0, Math.floor(progress.zavoyevatelCount ?? 0)),
      bestWave: progress.bestWave,
      realWins: safeRealWins,
      matchesPlayed: safeMatchesPlayed,
      totalTon: progress.totalTon,
      uc: safeUc,
      carIdCount: Math.max(0, Math.floor(progress.carIdCount ?? 0)),
      isAdmin,
      adminVisible,
      updatedAt: now,
    };

    const isRealAuthedHuman =
      Boolean(this.auth?.currentUser?.uid) &&
      this.auth?.currentUser?.uid === this.uid &&
      isValidRealAuthUid(this.uid) &&
      !this.isBanned &&
      !isFakeBotLeaderboardName(progress.nickname);

    const canWriteLeaderboard =
      isRealAuthedHuman && isRealHumanLeaderboardEligible(progress);

    try {
      const writes: Promise<void>[] = [
        sdk.set(sdk.ref(this.db, `users/${this.uid}`), userPayload),
      ];
      if (isRealAuthedHuman) {
        writes.push(sdk.set(sdk.ref(this.db, `playerIds/${resolvedPlayerId}`), directoryPayload));
        writes.push(sdk.set(sdk.ref(this.db, `shortIds/${resolvedPlayerId}`), this.uid));
      }
      if (canWriteLeaderboard) {
        writes.push(sdk.set(sdk.ref(this.db, `leaderboard/${this.uid}`), leaderboardPayload));
      }
      await Promise.all(writes);
      this.hasPendingCloudWrite = false;
      if (this.isBrowserOnline()) {
        this.setStatus('connected');
      }
    } catch {
      this.hasPendingCloudWrite = true;
      if (!this.isBrowserOnline()) {
        this.handleBecameOffline();
      }
    }
  }

  public subscribeLeaderboard(
    localProgressOrGetter: SavedProgress | (() => SavedProgress),
    onUpdate: (entries: LeaderboardEntry[], isLive: boolean) => void
  ): () => void {
    const buildLocalEntry = (): LeaderboardEntry => {
      const currentProgress =
        typeof localProgressOrGetter === 'function'
          ? localProgressOrGetter()
          : localProgressOrGetter;
      const isZav = Boolean(currentProgress.isZavoyevatel);
      const rankInfo = getRankForPoints(currentProgress.rankPoints, isZav);
      const rankCurrent = rankInfo.current;
      const rawLocalId = normalizeShortId(currentProgress.playerId ?? currentProgress.shortId);
      const localShortId = isValidShortPlayerId(rawLocalId)
        ? rawLocalId
        : deriveShortPlayerId(this.uid);
      const localIsAdmin = this.isShortIdAdmin(localShortId);
      const localVehicleStats = getVehicleStats(currentProgress.vehicles);
      const localCompanions = normalizeCompanionProgress(currentProgress.companions);
      return {
        uid: this.uid,
        playerId: localShortId,
        shortId: localShortId,
        nickname: sanitizeNickname(currentProgress.nickname) || `O‘yinchi-${localShortId}`,
        equippedFighter: currentProgress.equippedFighter,
        kopus: normalizeKopusProgress(currentProgress.kopus),
        vehicles: normalizeVehicleProgress(currentProgress.vehicles),
        equippedVehicle: localVehicleStats.def?.id ?? null,
        vehicleLevel: localVehicleStats.level,
        companions: localCompanions,
        equippedCompanion: localCompanions.equipped,
        winterTheme: Boolean(currentProgress.winterTheme),
        rankPoints: currentProgress.rankPoints,
        rankName: rankInfo.shortName,
        rankTier: rankCurrent.tier,
        isZavoyevatel: isZav,
        zavoyevatelUntil: currentProgress.zavoyevatelUntil ?? 0,
        zavoyevatelCount: Math.max(0, Math.floor(currentProgress.zavoyevatelCount ?? 0)),
        totalTon: currentProgress.totalTon,
        uc: Math.max(0, Math.floor(currentProgress.uc ?? 0)),
        carIdCount: Math.max(0, Math.floor(currentProgress.carIdCount ?? 0)),
        bestWave: currentProgress.bestWave,
        realWins: Math.max(0, Math.floor(currentProgress.realWins ?? 0)),
        matchesPlayed: Math.max(
          Math.floor(currentProgress.realWins ?? 0),
          Math.floor(currentProgress.matchesPlayed ?? 0)
        ),
        isAdmin: localIsAdmin,
        adminVisible: typeof currentProgress.adminVisible === 'boolean' ? currentProgress.adminVisible : true,
        adminHiddenFromLeaderboard: Boolean(currentProgress.adminHiddenFromLeaderboard),
        updatedAt: Date.now(),
        isOnline: this.status === 'connected',
      };
    };

    let activeLbUnsub: (() => void) | null = null;
    let activeBanUnsub: (() => void) | null = null;
    let latestRawMap: Record<string, Partial<LeaderboardEntry>> | null = null;
    let latestBannedMap: Record<string, unknown> = { ...this.bannedMapCache };
    let hasReceivedLb = false;
    let disposed = false;

    const emitFiltered = (isLive: boolean) => {
      if (disposed) return;
      const list = filterRealLeaderboardEntries(latestRawMap, latestBannedMap, this.uid);
      if (
        !this.isBanned &&
        !isEntryBanned(this.uid, latestBannedMap) &&
        isValidRealAuthUid(this.uid) &&
        !list.some((e) => e.uid === this.uid)
      ) {
        list.push(buildLocalEntry());
        list.sort((a, b) => b.rankPoints - a.rankPoints || b.totalTon - a.totalTon);
      }
      onUpdate(list.slice(0, 15), isLive);
    };

    const attachLiveListener = () => {
      if (disposed || activeLbUnsub || !this.sdk || !this.db) return;
      const sdk = this.sdk;
      try {
        const bannedRef = sdk.ref(this.db, 'bannedUsers');
        activeBanUnsub = sdk.onValue(
          bannedRef,
          (snap) => {
            latestBannedMap =
              snap.exists() && snap.val() && typeof snap.val() === 'object'
                ? (snap.val() as Record<string, unknown>)
                : {};
            this.bannedMapCache = latestBannedMap;
            if (hasReceivedLb) {
              emitFiltered(true);
            }
          },
          () => {
            // ignore
          }
        );

        const lbRef = sdk.ref(this.db, 'leaderboard');
        activeLbUnsub = sdk.onValue(
          lbRef,
          (snap) => {
            if (disposed) return;
            hasReceivedLb = true;
            latestRawMap =
              snap.exists() && snap.val() && typeof snap.val() === 'object'
                ? (snap.val() as Record<string, Partial<LeaderboardEntry>>)
                : {};
            emitFiltered(true);
          },
          () => {
            if (!disposed) {
              onUpdate(this.isBanned ? [] : [buildLocalEntry()], false);
            }
          }
        );
      } catch {
        onUpdate(this.isBanned ? [] : [buildLocalEntry()], false);
      }
    };

    const detachLiveListener = () => {
      if (activeLbUnsub) {
        activeLbUnsub();
        activeLbUnsub = null;
      }
      if (activeBanUnsub) {
        activeBanUnsub();
        activeBanUnsub = null;
      }
    };

    const unsubStatus = this.onStatusChange((st) => {
      if (disposed) return;
      if (st === 'connected') {
        attachLiveListener();
      } else {
        detachLiveListener();
        onUpdate(this.isBanned ? [] : [buildLocalEntry()], false);
      }
    });

    return () => {
      disposed = true;
      unsubStatus();
      detachLiveListener();
    };
  }

  public async banUser(
    targetUid: string,
    targetNickname?: string,
    options?: {
      shortId?: string;
      durationMs?: number | null;
      reason?: string;
      adminShortId?: string;
    }
  ): Promise<{ ok: boolean; error?: string }> {
    const cleanUid = targetUid.trim();
    if (!cleanUid) {
      return { ok: false, error: 'Noto‘g‘ri foydalanuvchi ID.' };
    }
    const adminCheckId = options?.adminShortId ?? this.lastSyncedProgress?.playerId ?? '';
    if (!this.isShortIdAdmin(adminCheckId)) {
      return { ok: false, error: 'Faqat Administrator (#6603) bloklash huquqiga ega.' };
    }
    const targetShortId = normalizeShortId(options?.shortId ?? '');
    if (targetShortId && isOwnerPlayerId(targetShortId)) {
      return { ok: false, error: `OWNER (#${OWNER_PLAYER_ID}) hisobini bloklab bo‘lmaydi!` };
    }
    if (targetShortId && this.isShortIdAdmin(targetShortId)) {
      return { ok: false, error: 'Administrator hisobini bloklab bo‘lmaydi!' };
    }

    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return {
        ok: false,
        error: 'Bloklash uchun internet va Firebase ulanishi zarur.',
      };
    }
    const sdk = this.sdk;
    const now = Date.now();
    const banUntil =
      typeof options?.durationMs === 'number' && options.durationMs > 0
        ? now + options.durationMs
        : null;
    const cleanReason = (options?.reason ?? '').trim().slice(0, 120);

    const record: BanRecord = {
      uid: cleanUid,
      banned: true,
      nickname: sanitizeNickname(targetNickname ?? ''),
      shortId: targetShortId || undefined,
      reason: cleanReason || undefined,
      bannedBy: this.uid,
      bannedAt: now,
      banUntil,
    };

    try {
      await Promise.all([
        sdk.set(sdk.ref(this.db, `bannedUsers/${cleanUid}`), record),
        sdk.remove(sdk.ref(this.db, `leaderboard/${cleanUid}`)),
      ]);
      this.bannedMapCache = { ...this.bannedMapCache, [cleanUid]: record };
      return { ok: true };
    } catch {
      return { ok: false, error: 'Foydalanuvchini bloklashda xatolik yuz berdi.' };
    }
  }

  public async unbanUser(
    targetUid: string,
    adminShortId?: string
  ): Promise<{ ok: boolean; error?: string }> {
    const cleanUid = targetUid.trim();
    if (!cleanUid) {
      return { ok: false, error: 'Noto‘g‘ri foydalanuvchi ID.' };
    }
    const checkId = adminShortId ?? this.lastSyncedProgress?.playerId ?? '';
    if (!this.isShortIdAdmin(checkId)) {
      return { ok: false, error: 'Faqat Administrator (#6603) blokdan chiqara oladi.' };
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }
    const sdk = this.sdk;
    try {
      await sdk.remove(sdk.ref(this.db, `bannedUsers/${cleanUid}`));
      const nextCache = { ...this.bannedMapCache };
      delete nextCache[cleanUid];
      this.bannedMapCache = nextCache;
      return { ok: true };
    } catch {
      return { ok: false, error: 'Blokdan chiqarishda xatolik yuz berdi.' };
    }
  }

  public subscribeBannedUsers(
    onList: (list: Array<BanRecord & { uid: string }>) => void
  ): () => void {
    if (!this.sdk || !this.db) {
      onList([]);
      return () => {};
    }
    const sdk = this.sdk;
    const rootRef = sdk.ref(this.db, 'bannedUsers');
    return sdk.onValue(
      rootRef,
      (snap) => {
        if (!snap.exists() || !snap.val() || typeof snap.val() !== 'object') {
          onList([]);
          return;
        }
        const now = Date.now();
        const raw = snap.val() as Record<string, unknown>;
        const list: Array<BanRecord & { uid: string }> = [];
        for (const [uid, val] of Object.entries(raw)) {
          if (!isBanActive(val, now)) continue;
          if (val && typeof val === 'object') {
            const r = val as BanRecord;
            list.push({
              ...r,
              uid,
              banned: true,
              bannedAt: typeof r.bannedAt === 'number' ? r.bannedAt : now,
            });
          } else if (val === true) {
            list.push({ uid, banned: true, bannedAt: now, banUntil: null });
          }
        }
        list.sort((a, b) => b.bannedAt - a.bannedAt);
        onList(list);
      },
      () => {
        onList([]);
      }
    );
  }

  public async submitBanAppeal(params: {
    shortId: string;
    nickname: string;
    message: string;
  }): Promise<{ ok: boolean; error?: string }> {
    const cleanMsg = params.message.trim().slice(0, 300);
    if (cleanMsg.length < 4) {
      return { ok: false, error: 'Iltimos, kamida 4 ta belgidan iborat murojaat yozing.' };
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Yuborish uchun internet ulanishi zarur.' };
    }
    const sdk = this.sdk;
    const id = `apl_${this.uid.slice(-6)}_${Date.now().toString(36)}`;
    const cleanShortId = normalizeShortId(params.shortId) || deriveShortPlayerId(this.uid);
    const entry: AppealEntry = {
      id,
      uid: this.uid,
      shortId: cleanShortId,
      nickname: sanitizeNickname(params.nickname) || `O‘yinchi-${cleanShortId}`,
      message: cleanMsg,
      createdAt: Date.now(),
      status: 'pending',
    };
    try {
      await sdk.set(sdk.ref(this.db, `appeals/${id}`), entry);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Murojaatni yuborishda xatolik yuz berdi.' };
    }
  }

  public subscribeAppeals(onAppeals: (appeals: AppealEntry[]) => void): () => void {
    if (!this.sdk || !this.db) {
      onAppeals([]);
      return () => {};
    }
    const sdk = this.sdk;
    const ref = sdk.ref(this.db, 'appeals');
    return sdk.onValue(
      ref,
      (snap) => {
        if (!snap.exists() || !snap.val() || typeof snap.val() !== 'object') {
          onAppeals([]);
          return;
        }
        const map = snap.val() as Record<string, Partial<AppealEntry>>;
        const list: AppealEntry[] = [];
        for (const [id, val] of Object.entries(map)) {
          if (!val || typeof val !== 'object' || typeof val.message !== 'string') continue;
          list.push({
            id: val.id ?? id,
            uid: val.uid ?? '',
            shortId: normalizeShortId(val.shortId ?? ''),
            nickname: sanitizeNickname(val.nickname ?? '') || 'O‘yinchi',
            message: val.message,
            createdAt: typeof val.createdAt === 'number' ? val.createdAt : Date.now(),
            status: val.status === 'resolved' ? 'resolved' : 'pending',
          });
        }
        list.sort((a, b) => b.createdAt - a.createdAt);
        onAppeals(list);
      },
      () => {
        onAppeals([]);
      }
    );
  }

  public async deleteAppeal(appealId: string, adminShortId?: string): Promise<void> {
    const checkId = adminShortId ?? this.lastSyncedProgress?.playerId ?? '';
    if (!this.isShortIdAdmin(checkId) || !this.sdk || !this.db || !appealId) return;
    try {
      await this.sdk.remove(this.sdk.ref(this.db, `appeals/${appealId}`));
    } catch {
      // ignore
    }
  }

  // -------------------- 4-DIGIT PLAYER ID, TON TRANSFER & ADMIN ECONOMY --------------------

  public async resolvePlayerByShortId(
    shortId: string,
    includeBanned = false
  ): Promise<PlayerDirectoryEntry | null> {
    const clean = normalizeShortId(shortId);
    if (!isValidShortPlayerId(clean)) return null;
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) return null;
    const sdk = this.sdk;

    const buildFromUserAndDir = async (
      uid: string,
      fallbackDir?: Partial<PlayerDirectoryEntry> | null
    ): Promise<PlayerDirectoryEntry | null> => {
      if (!isValidRealAuthUid(uid)) return null;
      const banned = isEntryBanned(uid, this.bannedMapCache);
      if (banned && !includeBanned) return null;

      let uVal: Partial<SavedProgress> | null = null;
      try {
        const uSnap = await withTimeout(sdk.get(sdk.ref(this.db, `users/${uid}`)), 3500, 'User profile read');
        if (uSnap.exists() && uSnap.val() && typeof uSnap.val() === 'object') {
          uVal = uSnap.val() as Partial<SavedProgress>;
        }
      } catch {
        // ignore read error and use directory metadata
      }

      const eq = uVal?.equippedFighter ?? fallbackDir?.equippedFighter;
      const validFighter = eq && eq in FIGHTER_CLASSES ? eq : 'uchburchak';
      const rpRaw = uVal?.rankPoints ?? fallbackDir?.rankPoints;
      const tonRaw = uVal?.totalTon ?? fallbackDir?.totalTon;
      const ucRaw = uVal?.uc ?? fallbackDir?.uc;
      const carIdRaw = uVal?.carIdCount ?? fallbackDir?.carIdCount;
      const bestWaveRaw = uVal?.bestWave ?? fallbackDir?.bestWave;
      const realWinsRaw = uVal?.realWins ?? fallbackDir?.realWins;
      const matchesRaw = uVal?.matchesPlayed ?? fallbackDir?.matchesPlayed;
      const mergedVehicles =
        uVal?.vehicles || fallbackDir?.vehicles
          ? normalizeVehicleProgress(uVal?.vehicles ?? fallbackDir?.vehicles)
          : undefined;
      const vStats = mergedVehicles ? getVehicleStats(mergedVehicles) : null;
      const mergedCompanions = normalizeCompanionProgress(uVal?.companions ?? fallbackDir?.companions);

      return {
        uid,
        playerId: clean,
        shortId: clean,
        nickname:
          sanitizeNickname(uVal?.nickname ?? fallbackDir?.nickname ?? '') || `O‘yinchi-${clean}`,
        equippedFighter: validFighter,
        kopus: normalizeKopusProgress(uVal?.kopus ?? fallbackDir?.kopus),
        ...(mergedVehicles ? { vehicles: mergedVehicles } : {}),
        equippedVehicle: vStats?.def?.id ?? fallbackDir?.equippedVehicle ?? null,
        vehicleLevel: vStats?.level ?? fallbackDir?.vehicleLevel ?? 0,
        companions: mergedCompanions,
        equippedCompanion: mergedCompanions.equipped,
        rankPoints: typeof rpRaw === 'number' ? Math.max(0, Math.floor(rpRaw)) : 0,
        isZavoyevatel: Boolean(uVal?.isZavoyevatel ?? fallbackDir?.isZavoyevatel),
        zavoyevatelCount: Math.max(
          0,
          Math.floor(uVal?.zavoyevatelCount ?? fallbackDir?.zavoyevatelCount ?? 0)
        ),
        bestWave: typeof bestWaveRaw === 'number' && Number.isFinite(bestWaveRaw) ? Math.max(0, Math.floor(bestWaveRaw)) : 0,
        realWins: typeof realWinsRaw === 'number' && Number.isFinite(realWinsRaw) ? Math.max(0, Math.floor(realWinsRaw)) : 0,
        matchesPlayed:
          typeof matchesRaw === 'number' && Number.isFinite(matchesRaw)
            ? Math.max(0, Math.floor(matchesRaw))
            : 0,
        totalTon: typeof tonRaw === 'number' ? Math.max(0, Math.floor(tonRaw)) : 0,
        uc: typeof ucRaw === 'number' ? Math.max(0, Math.floor(ucRaw)) : 0,
        carIdCount: typeof carIdRaw === 'number' && Number.isFinite(carIdRaw) ? Math.max(0, Math.floor(carIdRaw)) : 0,
        isAdmin: this.isShortIdAdmin(clean) || Boolean(fallbackDir?.isAdmin),
        adminVisible:
          typeof uVal?.adminVisible === 'boolean'
            ? uVal.adminVisible
            : typeof fallbackDir?.adminVisible === 'boolean'
            ? fallbackDir.adminVisible
            : true,
        isBanned: banned,
        updatedAt:
          typeof uVal?.updatedAt === 'number'
            ? uVal.updatedAt
            : typeof fallbackDir?.updatedAt === 'number'
            ? fallbackDir.updatedAt
            : Date.now(),
      };
    };

    try {
      // 1. Primary index: shortIds/{shortId} = uid (also read playerIds/{shortId} metadata)
      const [shortSnap, dirSnap] = await Promise.all([
        withTimeout(sdk.get(sdk.ref(this.db, `shortIds/${clean}`)), 3500, 'Short ID lookup'),
        withTimeout(sdk.get(sdk.ref(this.db, `playerIds/${clean}`)), 3500, 'Directory ID lookup'),
      ]);

      const dirRaw =
        dirSnap.exists() && dirSnap.val() && typeof dirSnap.val() === 'object'
          ? (dirSnap.val() as Partial<PlayerDirectoryEntry>)
          : null;
      const shortVal = shortSnap.exists() ? shortSnap.val() : null;
      const shortUid =
        typeof shortVal === 'string'
          ? shortVal.trim()
          : shortVal && typeof shortVal === 'object' && typeof (shortVal as { uid?: string }).uid === 'string'
          ? (shortVal as { uid: string }).uid.trim()
          : '';
      const resolvedUid = shortUid || (typeof dirRaw?.uid === 'string' ? dirRaw.uid.trim() : '');

      if (resolvedUid) {
        const entry = await buildFromUserAndDir(resolvedUid, dirRaw);
        if (entry) return entry;
      }

      // 2. Fallback scan in leaderboard for legacy entries
      const lbSnap = await withTimeout(
        sdk.get(sdk.ref(this.db, 'leaderboard')),
        4500,
        'Leaderboard ID fallback lookup'
      );
      if (lbSnap.exists() && lbSnap.val() && typeof lbSnap.val() === 'object') {
        const map = lbSnap.val() as Record<string, Partial<LeaderboardEntry>>;
        for (const [key, item] of Object.entries(map)) {
          if (!item || typeof item !== 'object') continue;
          const uid = typeof item.uid === 'string' && item.uid.trim() ? item.uid.trim() : key;
          if (!isValidRealAuthUid(uid)) continue;
          const rawEntryId = normalizeShortId(item.shortId ?? item.playerId);
          const entryId = isValidShortPlayerId(rawEntryId) ? rawEntryId : deriveShortPlayerId(uid);
          if (entryId === clean) {
            const entry = await buildFromUserAndDir(uid, item);
            if (entry) return entry;
          }
        }
      }

      // 3. Fallback scan in users/ for brand-new or hidden accounts not yet in leaderboard
      const usersSnap = await withTimeout(
        sdk.get(sdk.ref(this.db, 'users')),
        4500,
        'Users ID fallback lookup'
      );
      if (usersSnap.exists() && usersSnap.val() && typeof usersSnap.val() === 'object') {
        const uMap = usersSnap.val() as Record<string, Partial<SavedProgress>>;
        for (const [uid, uItem] of Object.entries(uMap)) {
          if (!uItem || typeof uItem !== 'object') continue;
          if (!isValidRealAuthUid(uid)) continue;
          const rawEntryId = normalizeShortId(uItem.shortId ?? uItem.playerId);
          const entryId = isValidShortPlayerId(rawEntryId) ? rawEntryId : deriveShortPlayerId(uid);
          if (entryId === clean) {
            const entry = await buildFromUserAndDir(uid, {
              uid,
              playerId: clean,
              shortId: clean,
              nickname: uItem.nickname,
              equippedFighter: uItem.equippedFighter,
              kopus: uItem.kopus,
              rankPoints: uItem.rankPoints,
              isZavoyevatel: uItem.isZavoyevatel,
              totalTon: uItem.totalTon,
              uc: uItem.uc,
              carIdCount: uItem.carIdCount,
              updatedAt: uItem.updatedAt,
            });
            if (entry) return entry;
          }
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  public async lookupPlayerProfileByShortId(shortId: string): Promise<LeaderboardEntry | null> {
    const clean = normalizeShortId(shortId);
    if (!isValidShortPlayerId(clean)) return null;
    const dir = await this.resolvePlayerByShortId(clean, false);
    if (!dir) return null;

    const isZav = Boolean(dir.isZavoyevatel);
    const rankInfo = getRankForPoints(dir.rankPoints, isZav);
    const normKopus = normalizeKopusProgress(dir.kopus);
    const normCompanions = normalizeCompanionProgress(
      dir.companions ??
        (dir.equippedCompanion && dir.equippedCompanion in COMPANION_CLASSES
          ? { owned: ['spark_drone', dir.equippedCompanion], equipped: dir.equippedCompanion }
          : undefined)
    );
    const now = Date.now();
    const isOnline = dir.uid === this.uid || (dir.updatedAt > 0 && now - dir.updatedAt <= 120_000);

    return {
      uid: dir.uid,
      playerId: dir.playerId,
      shortId: dir.shortId ?? dir.playerId,
      nickname: dir.nickname,
      equippedFighter: dir.equippedFighter,
      kopus: normKopus,
      kopusId: normKopus.equipped,
      kopusLevel: normKopus.levels[normKopus.equipped] ?? 1,
      ...(dir.vehicles ? { vehicles: dir.vehicles } : {}),
      equippedVehicle: dir.equippedVehicle ?? null,
      vehicleLevel: dir.vehicleLevel ?? 0,
      companions: normCompanions,
      equippedCompanion: normCompanions.equipped,
      rankPoints: dir.rankPoints,
      rankName: isZav ? rankInfo.shortName : rankInfo.subLabel,
      rankTier: rankInfo.current.tier,
      isZavoyevatel: isZav,
      zavoyevatelCount: Math.max(0, Math.floor(dir.zavoyevatelCount ?? 0)),
      totalTon: dir.totalTon,
      uc: dir.uc ?? 0,
      carIdCount: dir.carIdCount ?? 0,
      bestWave: dir.bestWave ?? 0,
      realWins: dir.realWins ?? 0,
      matchesPlayed: dir.matchesPlayed ?? 0,
      isAdmin: Boolean(dir.isAdmin) || this.isShortIdAdmin(clean),
      adminVisible: typeof dir.adminVisible === 'boolean' ? dir.adminVisible : true,
      updatedAt: dir.updatedAt,
      isOnline,
    };
  }

  public subscribePlayerLiveSnapshot(
    uid: string,
    shortId: string,
    onUpdate: (patch: { nickname?: string; carIdCount?: number; uc?: number; totalTon?: number }) => void
  ): () => void {
    if (!this.sdk || !this.db || !isValidRealAuthUid(uid)) return () => undefined;
    const sdk = this.sdk;
    const cleanId = normalizeShortId(shortId);
    const userUnsub = sdk.onValue(sdk.ref(this.db, `users/${uid}`), (snap) => {
      if (!snap.exists() || !snap.val() || typeof snap.val() !== 'object') return;
      const val = snap.val() as Partial<SavedProgress>;
      const nick = typeof val.nickname === 'string' ? sanitizeNickname(val.nickname) : '';
      onUpdate({
        ...(nick ? { nickname: nick } : {}),
        ...(typeof val.carIdCount === 'number' && Number.isFinite(val.carIdCount)
          ? { carIdCount: Math.max(0, Math.floor(val.carIdCount)) }
          : {}),
        ...(typeof val.uc === 'number' && Number.isFinite(val.uc)
          ? { uc: Math.max(0, Math.floor(val.uc)) }
          : {}),
        ...(typeof val.totalTon === 'number' && Number.isFinite(val.totalTon)
          ? { totalTon: Math.max(0, Math.floor(val.totalTon)) }
          : {}),
      });
    });
    const dirUnsub = isValidShortPlayerId(cleanId)
      ? sdk.onValue(sdk.ref(this.db, `playerIds/${cleanId}`), (snap) => {
          if (!snap.exists() || !snap.val() || typeof snap.val() !== 'object') return;
          const val = snap.val() as Partial<PlayerDirectoryEntry>;
          const nick = typeof val.nickname === 'string' ? sanitizeNickname(val.nickname) : '';
          onUpdate({
            ...(nick ? { nickname: nick } : {}),
            ...(typeof val.carIdCount === 'number' && Number.isFinite(val.carIdCount)
              ? { carIdCount: Math.max(0, Math.floor(val.carIdCount)) }
              : {}),
          });
        })
      : () => undefined;
    return () => {
      userUnsub();
      dirUnsub();
    };
  }

  private async readTargetTonAndRp(
    targetUid: string
  ): Promise<{
    totalTon: number;
    uc: number;
    carIdCount: number;
    rankPoints: number;
    realWins: number;
    zavoyevatelGrantedByAdmin: boolean;
    zavoyevatelCount: number;
    companions: ReturnType<typeof normalizeCompanionProgress>;
  }> {
    if (!this.sdk || !this.db) {
      return {
        totalTon: 0,
        uc: 0,
        carIdCount: 0,
        rankPoints: 0,
        realWins: 0,
        zavoyevatelGrantedByAdmin: false,
        zavoyevatelCount: 0,
        companions: normalizeCompanionProgress(undefined),
      };
    }
    const sdk = this.sdk;
    const [uSnap, lbSnap] = await Promise.all([
      withTimeout(sdk.get(sdk.ref(this.db, `users/${targetUid}`)), 4000, 'Target user read'),
      withTimeout(sdk.get(sdk.ref(this.db, `leaderboard/${targetUid}`)), 4000, 'Target lb read'),
    ]);
    const uVal = uSnap.exists() ? (uSnap.val() as Partial<SavedProgress>) : null;
    const lbVal = lbSnap.exists() ? (lbSnap.val() as Partial<LeaderboardEntry>) : null;
    const uTon = typeof uVal?.totalTon === 'number' && Number.isFinite(uVal.totalTon) ? Math.floor(uVal.totalTon) : 0;
    const lbTon = typeof lbVal?.totalTon === 'number' && Number.isFinite(lbVal.totalTon) ? Math.floor(lbVal.totalTon) : 0;
    const uUc = typeof uVal?.uc === 'number' && Number.isFinite(uVal.uc) ? Math.floor(uVal.uc) : 0;
    const lbUc = typeof lbVal?.uc === 'number' && Number.isFinite(lbVal.uc) ? Math.floor(lbVal.uc) : 0;
    const uCarId =
      typeof uVal?.carIdCount === 'number' && Number.isFinite(uVal.carIdCount)
        ? Math.floor(uVal.carIdCount)
        : 0;
    const lbCarId =
      typeof lbVal?.carIdCount === 'number' && Number.isFinite(lbVal.carIdCount)
        ? Math.floor(lbVal.carIdCount)
        : 0;
    const uRp = typeof uVal?.rankPoints === 'number' && Number.isFinite(uVal.rankPoints) ? Math.floor(uVal.rankPoints) : 0;
    const lbRp = typeof lbVal?.rankPoints === 'number' && Number.isFinite(lbVal.rankPoints) ? Math.floor(lbVal.rankPoints) : 0;
    const uWins = typeof uVal?.realWins === 'number' && Number.isFinite(uVal.realWins) ? Math.floor(uVal.realWins) : 0;
    const lbWins = typeof lbVal?.realWins === 'number' && Number.isFinite(lbVal.realWins) ? Math.floor(lbVal.realWins) : 0;
    const uZavCount =
      typeof uVal?.zavoyevatelCount === 'number' && Number.isFinite(uVal.zavoyevatelCount)
        ? Math.floor(uVal.zavoyevatelCount)
        : 0;
    const lbZavCount =
      typeof lbVal?.zavoyevatelCount === 'number' && Number.isFinite(lbVal.zavoyevatelCount)
        ? Math.floor(lbVal.zavoyevatelCount)
        : 0;
    return {
      totalTon: Math.max(0, uTon, lbTon),
      uc: Math.max(0, uVal?.uc !== undefined ? uUc : lbUc),
      carIdCount: Math.max(0, uVal?.carIdCount !== undefined ? uCarId : lbCarId),
      rankPoints: Math.max(0, uRp, lbRp),
      realWins: Math.max(0, uWins, lbWins),
      zavoyevatelGrantedByAdmin: Boolean(uVal?.zavoyevatelGrantedByAdmin),
      zavoyevatelCount: Math.max(0, uZavCount, lbZavCount),
      companions: normalizeCompanionProgress(uVal?.companions ?? lbVal?.companions),
    };
  }

  private async pushNotification(targetUid: string, payload: Omit<PlayerNotification, 'id'>): Promise<void> {
    if (!this.sdk || !this.db) return;
    const sdk = this.sdk;
    const notifRef = sdk.ref(this.db, `notifications/${targetUid}`);
    const newRef = sdk.push(notifRef);
    const id = newRef.key ?? `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    await sdk.set(sdk.ref(this.db, `notifications/${targetUid}/${id}`), {
      ...payload,
      id,
    });
  }

  public async transferTonToPlayer(params: {
    senderProgress: SavedProgress;
    recipientId: string;
    amount: number;
    asAdminGrant?: boolean;
  }): Promise<{
    ok: boolean;
    amount: number;
    target?: PlayerDirectoryEntry;
    nextTargetTon?: number;
    isSelfTarget?: boolean;
    error?: string;
  }> {
    if (this.isBanned) {
      return { ok: false, amount: 0, error: 'Sizning hisobingiz administrator tomonidan bloklangan.' };
    }
    const rawSenderId = normalizeShortId(params.senderProgress.playerId ?? params.senderProgress.shortId);
    const senderShortId = isValidShortPlayerId(rawSenderId)
      ? rawSenderId
      : deriveShortPlayerId(this.uid);
    const isAdminSender = this.isShortIdAdmin(senderShortId);
    const useAdminGrant = Boolean(params.asAdminGrant && isAdminSender);

    const check = validateTonTransfer({
      senderBalance: params.senderProgress.totalTon,
      amount: params.amount,
      recipientId: params.recipientId,
      senderId: senderShortId,
      asAdminGrant: useAdminGrant,
    });
    if (!check.ok) {
      return { ok: false, amount: check.amount, error: check.error };
    }

    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return {
        ok: false,
        amount: check.amount,
        error: 'TON o‘tkazish uchun internet va Firebase ulanishi zarur.',
      };
    }

    const cleanTargetId = normalizeShortId(params.recipientId);
    const isSelfTarget = cleanTargetId === senderShortId;
    let target: PlayerDirectoryEntry | null = null;
    if (isSelfTarget) {
      target = {
        uid: this.uid,
        playerId: senderShortId,
        shortId: senderShortId,
        nickname: sanitizeNickname(params.senderProgress.nickname) || `O‘yinchi-${senderShortId}`,
        equippedFighter: params.senderProgress.equippedFighter,
        rankPoints: params.senderProgress.rankPoints,
        totalTon: params.senderProgress.totalTon,
        isAdmin: isAdminSender,
        adminVisible: params.senderProgress.adminVisible,
        updatedAt: Date.now(),
      };
    } else {
      target = await this.resolvePlayerByShortId(cleanTargetId, false);
    }

    if (!target) {
      return {
        ok: false,
        amount: check.amount,
        error: `#${cleanTargetId} raqamli o‘yinchi topilmadi.`,
      };
    }

    const sdk = this.sdk;
    const now = Date.now();
    try {
      const live = await this.readTargetTonAndRp(target.uid);
      const nextTargetTon = live.totalTon + check.amount;
      await Promise.all([
        sdk.update(sdk.ref(this.db, `users/${target.uid}`), {
          totalTon: nextTargetTon,
          updatedAt: now,
        }),
        sdk.update(sdk.ref(this.db, `leaderboard/${target.uid}`), {
          totalTon: nextTargetTon,
          updatedAt: now,
        }),
        sdk.update(sdk.ref(this.db, `playerIds/${cleanTargetId}`), {
          totalTon: nextTargetTon,
          updatedAt: now,
        }),
        sdk.set(sdk.ref(this.db, `shortIds/${cleanTargetId}`), target.uid),
      ]);

      const senderNick =
        sanitizeNickname(params.senderProgress.nickname) || `O‘yinchi-${senderShortId}`;
      const notifKind = useAdminGrant ? 'admin_ton_grant' : 'ton_transfer';
      await this.pushNotification(target.uid, {
        kind: notifKind,
        amountTon: check.amount,
        resultTon: nextTargetTon,
        fromUid: this.uid,
        fromNickname: senderNick,
        fromPlayerId: senderShortId,
        fromAdmin: useAdminGrant,
        message: formatTransferNotificationMessage(
          notifKind,
          check.amount,
          senderNick,
          senderShortId
        ),
        createdAt: now,
      });

      return { ok: true, amount: check.amount, target, nextTargetTon, isSelfTarget };
    } catch {
      return {
        ok: false,
        amount: check.amount,
        error: 'TON o‘tkazishda xatolik yuz berdi. Qayta urinib ko‘ring.',
      };
    }
  }

  public async adminAdjustPlayerTon(params: {
    adminProgress: SavedProgress;
    targetShortId: string;
    deltaTon: number;
  }): Promise<{
    ok: boolean;
    target?: PlayerDirectoryEntry;
    nextTon?: number;
    isSelfTarget?: boolean;
    error?: string;
  }> {
    const adminId = normalizeShortId(params.adminProgress.playerId ?? params.adminProgress.shortId);
    if (!this.isShortIdAdmin(adminId)) {
      return { ok: false, error: 'Faqat Administrator (#6603) ushbu amalni bajara oladi.' };
    }
    const cleanId = normalizeShortId(params.targetShortId);
    if (!isValidShortPlayerId(cleanId)) {
      return { ok: false, error: '4 xonali o‘yinchi ID raqamini (1000–9999) kiriting.' };
    }
    if (isOwnerPlayerId(cleanId) && !isOwnerPlayerId(adminId)) {
      return { ok: false, error: `OWNER (#${OWNER_PLAYER_ID}) hisobini faqat OWNER o‘zgartira oladi!` };
    }
    const delta = Math.trunc(params.deltaTon);
    if (!Number.isFinite(delta) || delta === 0) {
      return { ok: false, error: 'Miqdorni kiriting.' };
    }

    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }

    const isSelfTarget = cleanId === adminId;
    const target = isSelfTarget
      ? {
          uid: this.uid,
          playerId: cleanId,
          shortId: cleanId,
          nickname: sanitizeNickname(params.adminProgress.nickname) || `Admin-${cleanId}`,
          equippedFighter: params.adminProgress.equippedFighter,
          rankPoints: params.adminProgress.rankPoints,
          totalTon: params.adminProgress.totalTon,
          isAdmin: true,
          adminVisible: params.adminProgress.adminVisible,
          isBanned: false,
          updatedAt: Date.now(),
        }
      : await this.resolvePlayerByShortId(cleanId, true);

    if (!target) {
      return { ok: false, error: `#${cleanId} raqamli o‘yinchi topilmadi.` };
    }

    const sdk = this.sdk;
    const now = Date.now();
    try {
      const live = await this.readTargetTonAndRp(target.uid);
      const baseTon = isSelfTarget
        ? Math.max(0, Math.floor(params.adminProgress.totalTon ?? live.totalTon))
        : live.totalTon;
      const nextTon = Math.max(0, baseTon + delta);
      const updates: Promise<void>[] = [
        sdk.update(sdk.ref(this.db, `users/${target.uid}`), {
          totalTon: nextTon,
          adminEconomyUpdatedAt: now,
          updatedAt: now,
        }),
        sdk.update(sdk.ref(this.db, `playerIds/${cleanId}`), {
          totalTon: nextTon,
          updatedAt: now,
        }),
        sdk.set(sdk.ref(this.db, `shortIds/${cleanId}`), target.uid),
      ];
      if (!target.isBanned) {
        updates.push(
          sdk.update(sdk.ref(this.db, `leaderboard/${target.uid}`), {
            totalTon: nextTon,
            updatedAt: now,
          })
        );
      }
      await Promise.all(updates);

      const kind = delta > 0 ? 'admin_ton_grant' : 'admin_ton_deduct';
      await this.pushNotification(target.uid, {
        kind,
        amountTon: Math.abs(delta),
        resultTon: nextTon,
        fromUid: this.uid,
        fromNickname: 'Administrator',
        fromPlayerId: adminId || ADMIN_PLAYER_ID,
        fromAdmin: true,
        message: formatTransferNotificationMessage(
          kind,
          Math.abs(delta),
          'Administrator',
          adminId || ADMIN_PLAYER_ID
        ),
        createdAt: now,
      });

      return { ok: true, target, nextTon, isSelfTarget };
    } catch {
      return { ok: false, error: 'TON balansini o‘zgartirishda xatolik yuz berdi.' };
    }
  }

  public async adminAdjustPlayerUc(params: {
    adminProgress: SavedProgress;
    targetShortId: string;
    deltaUc: number;
  }): Promise<{
    ok: boolean;
    target?: PlayerDirectoryEntry;
    nextUc?: number;
    isSelfTarget?: boolean;
    error?: string;
  }> {
    const adminId = normalizeShortId(params.adminProgress.playerId ?? params.adminProgress.shortId);
    const check = validateAdminUcAdjustment({
      adminId,
      targetId: params.targetShortId,
      deltaUc: params.deltaUc,
      adminsMap: this.adminsMapCache,
    });
    if (!check.ok) {
      return { ok: false, error: check.error };
    }

    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'UC donat yuborish uchun internet va Firebase ulanishi zarur.' };
    }

    const cleanId = check.cleanTargetId;
    if (isOwnerPlayerId(cleanId) && !isOwnerPlayerId(adminId)) {
      return { ok: false, error: `OWNER (#${OWNER_PLAYER_ID}) hisobini faqat OWNER o‘zgartira oladi!` };
    }
    const isSelfTarget = cleanId === adminId;
    const target = isSelfTarget
      ? {
          uid: this.uid,
          playerId: cleanId,
          shortId: cleanId,
          nickname: sanitizeNickname(params.adminProgress.nickname) || `Admin-${cleanId}`,
          equippedFighter: params.adminProgress.equippedFighter,
          rankPoints: params.adminProgress.rankPoints,
          totalTon: params.adminProgress.totalTon,
          uc: Math.max(0, Math.floor(params.adminProgress.uc ?? 0)),
          isAdmin: true,
          adminVisible: params.adminProgress.adminVisible,
          isBanned: false,
          updatedAt: Date.now(),
        }
      : await this.resolvePlayerByShortId(cleanId, true);

    if (!target) {
      return { ok: false, error: `#${cleanId} raqamli o‘yinchi topilmadi.` };
    }

    const sdk = this.sdk;
    const now = Date.now();
    try {
      const live = await this.readTargetTonAndRp(target.uid);
      const baseUc = isSelfTarget
        ? Math.max(0, Math.floor(params.adminProgress.uc ?? live.uc))
        : live.uc;
      const nextUc = Math.max(0, baseUc + check.deltaUc);

      const updates: Promise<void>[] = [
        sdk.update(sdk.ref(this.db, `users/${target.uid}`), {
          uc: nextUc,
          adminUcUpdatedAt: now,
          updatedAt: now,
        }),
        sdk.update(sdk.ref(this.db, `playerIds/${cleanId}`), {
          uc: nextUc,
          updatedAt: now,
        }),
        sdk.set(sdk.ref(this.db, `shortIds/${cleanId}`), target.uid),
      ];
      if (!target.isBanned) {
        updates.push(
          sdk.update(sdk.ref(this.db, `leaderboard/${target.uid}`), {
            uc: nextUc,
            updatedAt: now,
          })
        );
      }
      await Promise.all(updates);

      const kind = check.deltaUc > 0 ? 'admin_uc_grant' : 'admin_uc_deduct';
      await this.pushNotification(target.uid, {
        kind,
        amountTon: 0,
        amountUc: Math.abs(check.deltaUc),
        resultUc: nextUc,
        fromUid: this.uid,
        fromNickname: 'Administrator',
        fromPlayerId: adminId || ADMIN_PLAYER_ID,
        fromAdmin: true,
        message: formatTransferNotificationMessage(
          kind,
          Math.abs(check.deltaUc),
          'Administrator',
          adminId || ADMIN_PLAYER_ID
        ),
        createdAt: now,
      });

      return { ok: true, target, nextUc, isSelfTarget };
    } catch {
      return { ok: false, error: 'UC balansini o‘zgartirishda xatolik yuz berdi.' };
    }
  }

  public async adminAdjustPlayerCarId(params: {
    adminProgress: SavedProgress;
    targetShortId: string;
    deltaCarId: number;
  }): Promise<{
    ok: boolean;
    target?: PlayerDirectoryEntry;
    nextCarId?: number;
    appliedDelta?: number;
    isSelfTarget?: boolean;
    error?: string;
  }> {
    const adminId = normalizeShortId(params.adminProgress.playerId ?? params.adminProgress.shortId);
    const check = validateAdminCarIdAdjustment({
      adminId,
      targetId: params.targetShortId,
      deltaCarId: params.deltaCarId,
      adminsMap: this.adminsMapCache,
    });
    if (!check.ok) {
      return { ok: false, error: check.error };
    }

    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'CAR ID yuborish uchun internet va Firebase ulanishi zarur.' };
    }

    const cleanId = check.cleanTargetId;
    if (isOwnerPlayerId(cleanId) && !isOwnerPlayerId(adminId)) {
      return { ok: false, error: `OWNER (#${OWNER_PLAYER_ID}) hisobini faqat OWNER o‘zgartira oladi!` };
    }
    const isSelfTarget = cleanId === adminId;
    const target = isSelfTarget
      ? {
          uid: this.uid,
          playerId: cleanId,
          shortId: cleanId,
          nickname: sanitizeNickname(params.adminProgress.nickname) || `Admin-${cleanId}`,
          equippedFighter: params.adminProgress.equippedFighter,
          rankPoints: params.adminProgress.rankPoints,
          totalTon: params.adminProgress.totalTon,
          uc: Math.max(0, Math.floor(params.adminProgress.uc ?? 0)),
          carIdCount: Math.max(0, Math.floor(params.adminProgress.carIdCount ?? 0)),
          isAdmin: true,
          adminVisible: params.adminProgress.adminVisible,
          isBanned: false,
          updatedAt: Date.now(),
        }
      : await this.resolvePlayerByShortId(cleanId, true);

    if (!target) {
      return { ok: false, error: `#${cleanId} raqamli o‘yinchi topilmadi.` };
    }

    const sdk = this.sdk;
    const now = Date.now();
    try {
      const live = await this.readTargetTonAndRp(target.uid);
      const baseCarId = isSelfTarget
        ? Math.max(0, Math.floor(params.adminProgress.carIdCount ?? live.carIdCount))
        : live.carIdCount;
      if (check.deltaCarId < 0 && baseCarId <= 0) {
        return {
          ok: false,
          error: `${target.nickname} (#${cleanId}) hisobida ayirish uchun CAR ID kuponi yo‘q (0 ta).`,
        };
      }
      const nextCarId = Math.max(0, baseCarId + check.deltaCarId);
      const appliedDelta = nextCarId - baseCarId;

      const updates: Promise<void>[] = [
        sdk.update(sdk.ref(this.db, `users/${target.uid}`), {
          carIdCount: nextCarId,
          adminCarIdUpdatedAt: now,
          updatedAt: now,
        }),
        sdk.update(sdk.ref(this.db, `playerIds/${cleanId}`), {
          uid: target.uid,
          playerId: cleanId,
          shortId: cleanId,
          nickname: target.nickname,
          carIdCount: nextCarId,
          updatedAt: now,
        }),
        sdk.set(sdk.ref(this.db, `shortIds/${cleanId}`), target.uid),
      ];
      if (!target.isBanned) {
        updates.push(
          sdk.update(sdk.ref(this.db, `leaderboard/${target.uid}`), {
            carIdCount: nextCarId,
            updatedAt: now,
          })
        );
      }
      await Promise.all(updates);

      const kind = check.deltaCarId > 0 ? 'admin_car_id_grant' : 'admin_car_id_deduct';
      const notifAmount = Math.abs(appliedDelta) > 0 ? Math.abs(appliedDelta) : Math.abs(check.deltaCarId);
      await this.pushNotification(target.uid, {
        kind,
        amountTon: 0,
        amountCarId: notifAmount,
        resultCarId: nextCarId,
        fromUid: this.uid,
        fromNickname: 'Administrator',
        fromPlayerId: adminId || ADMIN_PLAYER_ID,
        fromAdmin: true,
        message: formatTransferNotificationMessage(
          kind,
          notifAmount,
          'Administrator',
          adminId || ADMIN_PLAYER_ID
        ),
        createdAt: now,
      });

      return {
        ok: true,
        target: { ...target, carIdCount: nextCarId },
        nextCarId,
        appliedDelta,
        isSelfTarget,
      };
    } catch {
      return { ok: false, error: 'CAR ID balansini o‘zgartirishda xatolik yuz berdi.' };
    }
  }

  public async adminSetPlayerRank(params: {
    adminProgress: SavedProgress;
    targetShortId: string;
    targetTier?: number;
  }): Promise<{
    ok: boolean;
    target?: PlayerDirectoryEntry;
    nextRp?: number;
    rank?: RankDef;
    isZavoyevatel?: boolean;
    isSelfTarget?: boolean;
    error?: string;
  }> {
    const adminId = normalizeShortId(params.adminProgress.playerId ?? params.adminProgress.shortId);
    if (!this.isShortIdAdmin(adminId)) {
      return { ok: false, error: 'Faqat Administrator (#6603) ushbu amalni bajara oladi.' };
    }
    const cleanId = normalizeShortId(params.targetShortId);
    if (!isValidShortPlayerId(cleanId)) {
      return { ok: false, error: '4 xonali o‘yinchi ID raqamini (1000–9999) kiriting.' };
    }
    if (isOwnerPlayerId(cleanId) && !isOwnerPlayerId(adminId)) {
      return { ok: false, error: `OWNER (#${OWNER_PLAYER_ID}) hisobini faqat OWNER o‘zgartira oladi!` };
    }

    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }

    const isSelfTarget = cleanId === adminId;
    const target = isSelfTarget
      ? {
          uid: this.uid,
          playerId: cleanId,
          shortId: cleanId,
          nickname: sanitizeNickname(params.adminProgress.nickname) || `Admin-${cleanId}`,
          equippedFighter: params.adminProgress.equippedFighter,
          kopus: params.adminProgress.kopus,
          rankPoints: params.adminProgress.rankPoints,
          isZavoyevatel: Boolean(params.adminProgress.isZavoyevatel),
          totalTon: params.adminProgress.totalTon,
          isAdmin: true,
          adminVisible: params.adminProgress.adminVisible,
          isBanned: false,
          updatedAt: Date.now(),
        }
      : await this.resolvePlayerByShortId(cleanId, true);

    if (!target) {
      return { ok: false, error: `#${cleanId} raqamli o‘yinchi topilmadi.` };
    }

    const sdk = this.sdk;
    const now = Date.now();
    try {
      const live = await this.readTargetTonAndRp(target.uid);
      const baseRp = isSelfTarget ? Math.max(live.rankPoints, params.adminProgress.rankPoints) : live.rankPoints;
      const { rankPoints: nextRp, rank, isZavoyevatel } = computeNextRankOverrideRp(baseRp, params.targetTier);
      const zavUntil = isZavoyevatel ? now + ZAVOYEVATEL_CYCLE_MS : 0;
      const rankLabel = isZavoyevatel ? 'ZAVOYEVATEL' : getRankForPoints(nextRp, false).shortName;

      const updates: Promise<void>[] = [
        sdk.update(sdk.ref(this.db, `users/${target.uid}`), {
          rankPoints: nextRp,
          isZavoyevatel,
          zavoyevatelUntil: zavUntil,
          zavoyevatelGrantedByAdmin: isZavoyevatel,
          rank: { id: rank.id, name: rankLabel, tier: rank.tier },
          adminRankUpdatedAt: now,
          updatedAt: now,
        }),
        sdk.update(sdk.ref(this.db, `playerIds/${cleanId}`), {
          rankPoints: nextRp,
          isZavoyevatel,
          updatedAt: now,
        }),
        sdk.set(sdk.ref(this.db, `shortIds/${cleanId}`), target.uid),
      ];
      if (!target.isBanned) {
        updates.push(
          sdk.update(sdk.ref(this.db, `leaderboard/${target.uid}`), {
            rankPoints: nextRp,
            rankName: rankLabel,
            rankTier: rank.tier,
            isZavoyevatel,
            zavoyevatelUntil: zavUntil,
            updatedAt: now,
          })
        );
      }
      await Promise.all(updates);

      await this.pushNotification(target.uid, {
        kind: isZavoyevatel ? 'zavoyevatel_promoted' : 'admin_rank_set',
        amountTon: 0,
        newRankPoints: nextRp,
        newRankName: rankLabel,
        fromUid: this.uid,
        fromNickname: 'Administrator',
        fromPlayerId: adminId || ADMIN_PLAYER_ID,
        fromAdmin: true,
        message: formatTransferNotificationMessage(
          isZavoyevatel ? 'zavoyevatel_promoted' : 'admin_rank_set',
          0,
          'Administrator',
          adminId || ADMIN_PLAYER_ID,
          rankLabel
        ),
        createdAt: now,
      });

      return { ok: true, target, nextRp, rank, isZavoyevatel, isSelfTarget };
    } catch {
      return { ok: false, error: 'Unvonni o‘zgartirishda xatolik yuz berdi.' };
    }
  }

  public async adminToggleZavoyevatel(params: {
    adminProgress: SavedProgress;
    targetShortId: string;
    grant: boolean;
  }): Promise<{
    ok: boolean;
    target?: PlayerDirectoryEntry;
    granted?: boolean;
    nextRp?: number;
    isSelfTarget?: boolean;
    error?: string;
  }> {
    if (params.grant) {
      const res = await this.adminSetPlayerRank({
        adminProgress: params.adminProgress,
        targetShortId: params.targetShortId,
        targetTier: 10,
      });
      return {
        ok: res.ok,
        target: res.target,
        granted: true,
        nextRp: res.nextRp,
        isSelfTarget: res.isSelfTarget,
        error: res.error,
      };
    }

    const adminId = normalizeShortId(params.adminProgress.playerId ?? params.adminProgress.shortId);
    if (!this.isShortIdAdmin(adminId)) {
      return { ok: false, error: 'Faqat Administrator (#6603) ushbu amalni bajara oladi.' };
    }
    const cleanId = normalizeShortId(params.targetShortId);
    if (!isValidShortPlayerId(cleanId)) {
      return { ok: false, error: '4 xonali o‘yinchi ID raqamini (1000–9999) kiriting.' };
    }
    if (isOwnerPlayerId(cleanId) && !isOwnerPlayerId(adminId)) {
      return { ok: false, error: `OWNER (#${OWNER_PLAYER_ID}) hisobini faqat OWNER o‘zgartira oladi!` };
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }
    const isSelfTarget = cleanId === adminId;
    const target = isSelfTarget
      ? {
          uid: this.uid,
          playerId: cleanId,
          shortId: cleanId,
          nickname: sanitizeNickname(params.adminProgress.nickname) || `Admin-${cleanId}`,
          equippedFighter: params.adminProgress.equippedFighter,
          rankPoints: params.adminProgress.rankPoints,
          totalTon: params.adminProgress.totalTon,
          isAdmin: true,
          adminVisible: params.adminProgress.adminVisible,
          isBanned: false,
          updatedAt: Date.now(),
        }
      : await this.resolvePlayerByShortId(cleanId, true);
    if (!target) {
      return { ok: false, error: `#${cleanId} raqamli o‘yinchi topilmadi.` };
    }
    const sdk = this.sdk;
    const now = Date.now();
    try {
      const live = await this.readTargetTonAndRp(target.uid);
      const rp = isSelfTarget ? Math.max(live.rankPoints, params.adminProgress.rankPoints) : live.rankPoints;
      const rankInfo = getRankForPoints(rp, false);
      const writes: Promise<void>[] = [
        sdk.update(sdk.ref(this.db, `users/${target.uid}`), {
          isZavoyevatel: false,
          zavoyevatelUntil: 0,
          zavoyevatelGrantedByAdmin: false,
          rank: { id: rankInfo.current.id, name: rankInfo.shortName, tier: rankInfo.current.tier },
          adminRankUpdatedAt: now,
          updatedAt: now,
        }),
        sdk.update(sdk.ref(this.db, `playerIds/${cleanId}`), {
          isZavoyevatel: false,
          updatedAt: now,
        }),
      ];
      if (!target.isBanned) {
        writes.push(
          sdk.update(sdk.ref(this.db, `leaderboard/${target.uid}`), {
            isZavoyevatel: false,
            zavoyevatelUntil: 0,
            rankName: rankInfo.shortName,
            rankTier: rankInfo.current.tier,
            updatedAt: now,
          })
        );
      }
      await Promise.all(writes);
      await this.pushNotification(target.uid, {
        kind: 'zavoyevatel_revoked',
        amountTon: 0,
        newRankPoints: rp,
        newRankName: rankInfo.shortName,
        fromUid: this.uid,
        fromNickname: 'Administrator',
        fromPlayerId: adminId || ADMIN_PLAYER_ID,
        fromAdmin: true,
        message: 'Administrator tomonidan ZAVOYEVATEL maqomi bekor qilindi.',
        createdAt: now,
      });
      return { ok: true, target, granted: false, nextRp: rp, isSelfTarget };
    } catch {
      return { ok: false, error: 'ZAVOYEVATEL maqomini o‘zgartirishda xatolik.' };
    }
  }

  public async adminResetPlayerAccount(params: {
    adminProgress: SavedProgress;
    targetShortId: string;
  }): Promise<{
    ok: boolean;
    target?: PlayerDirectoryEntry;
    resetAt?: number;
    isSelfTarget?: boolean;
    error?: string;
  }> {
    const adminId = normalizeShortId(params.adminProgress.playerId ?? params.adminProgress.shortId);
    if (!this.isShortIdAdmin(adminId)) {
      return { ok: false, error: 'Faqat Administrator (#6603) sbros qila oladi.' };
    }
    const cleanId = normalizeShortId(params.targetShortId);
    if (!isValidShortPlayerId(cleanId)) {
      return { ok: false, error: '4 xonali o‘yinchi ID raqamini (1000–9999) kiriting.' };
    }
    if (isOwnerPlayerId(cleanId) && !isOwnerPlayerId(adminId)) {
      return { ok: false, error: `OWNER (#${OWNER_PLAYER_ID}) hisobini sbros qilib bo‘lmaydi!` };
    }

    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }

    const isSelfTarget = cleanId === adminId;
    const target = isSelfTarget
      ? {
          uid: this.uid,
          playerId: cleanId,
          shortId: cleanId,
          nickname: sanitizeNickname(params.adminProgress.nickname) || `Admin-${cleanId}`,
          equippedFighter: params.adminProgress.equippedFighter,
          rankPoints: params.adminProgress.rankPoints,
          totalTon: params.adminProgress.totalTon,
          isAdmin: true,
          adminVisible: params.adminProgress.adminVisible,
          isBanned: false,
          updatedAt: Date.now(),
        }
      : await this.resolvePlayerByShortId(cleanId, true);

    if (!target) {
      return { ok: false, error: `#${cleanId} raqamli o‘yinchi topilmadi.` };
    }

    const sdk = this.sdk;
    const now = Date.now();
    const baseInfo = getRankForPoints(0, false);
    const baseRank = baseInfo.current;
    try {
      const updates: Promise<void>[] = [
        sdk.update(sdk.ref(this.db, `users/${target.uid}`), {
          totalTon: 0,
          uc: 0,
          rankPoints: 0,
          bestWave: 0,
          realWins: 0,
          ownedFighters: ['uchburchak'],
          equippedFighter: 'uchburchak',
          permanentUpgrades: { ...DEFAULT_PERMANENT_UPGRADES },
          kopus: { ...DEFAULT_KOPUS_PROGRESS },
          vehicles: { ...DEFAULT_VEHICLE_PROGRESS },
          arenaMaps: { ...DEFAULT_ARENA_MAP_PROGRESS },
          carIdCount: 0,
          bentleyCaseSpins: 0,
          bentleyCaseCycleId: 1,
          bonusPassClaimedCycles: [],
          claimedRankTiers: [],
          dailyRewards: { ...DEFAULT_DAILY_REWARDS },
          redeemedCodes: {},
          isZavoyevatel: false,
          zavoyevatelUntil: 0,
          zavoyevatelGrantedByAdmin: false,
          rank: { id: baseRank.id, name: baseInfo.shortName, tier: baseRank.tier },
          adminEconomyUpdatedAt: now,
          adminUcUpdatedAt: now,
          adminCarIdUpdatedAt: now,
          adminRankUpdatedAt: now,
          adminResetAt: now,
          updatedAt: now,
        }),
        sdk.update(sdk.ref(this.db, `playerIds/${cleanId}`), {
          totalTon: 0,
          uc: 0,
          carIdCount: 0,
          rankPoints: 0,
          realWins: 0,
          equippedFighter: 'uchburchak',
          kopus: { ...DEFAULT_KOPUS_PROGRESS },
          equippedVehicle: null,
          vehicleLevel: 0,
          isZavoyevatel: false,
          updatedAt: now,
        }),
        sdk.set(sdk.ref(this.db, `shortIds/${cleanId}`), target.uid),
      ];
      if (!target.isBanned) {
        updates.push(
          sdk.update(sdk.ref(this.db, `leaderboard/${target.uid}`), {
            totalTon: 0,
            uc: 0,
            carIdCount: 0,
            rankPoints: 0,
            bestWave: 0,
            realWins: 0,
            equippedFighter: 'uchburchak',
            kopus: { ...DEFAULT_KOPUS_PROGRESS },
            equippedVehicle: null,
            vehicleLevel: 0,
            isZavoyevatel: false,
            zavoyevatelUntil: 0,
            rankName: baseInfo.shortName,
            rankTier: baseRank.tier,
            updatedAt: now,
          })
        );
      }
      await Promise.all(updates);

      await this.pushNotification(target.uid, {
        kind: 'admin_account_reset',
        amountTon: 0,
        resultTon: 0,
        amountUc: 0,
        resultUc: 0,
        newRankPoints: 0,
        newRankName: baseInfo.shortName,
        fromUid: this.uid,
        fromNickname: 'Administrator',
        fromPlayerId: adminId || ADMIN_PLAYER_ID,
        fromAdmin: true,
        message: formatTransferNotificationMessage(
          'admin_account_reset',
          0,
          'Administrator',
          adminId || ADMIN_PLAYER_ID
        ),
        createdAt: now,
      });

      return { ok: true, target, resetAt: now, isSelfTarget };
    } catch {
      return { ok: false, error: 'Hisobni sbros qilishda xatolik yuz berdi.' };
    }
  }

  public subscribeAdminDirectory(
    onList: (entries: AdminRoleEntry[]) => void
  ): () => void {
    let latestAdminsMap: Record<string, unknown> = { ...this.adminsMapCache };
    let latestDirMap: Record<string, Partial<AdminRoleEntry>> = {};

    const emit = () => {
      const ids = extractAppointedAdminIds(latestAdminsMap);
      const list: AdminRoleEntry[] = ids.map((id) => {
        const meta = latestDirMap[id];
        return {
          shortId: id,
          uid: typeof meta?.uid === 'string' ? meta.uid : undefined,
          nickname: sanitizeNickname(meta?.nickname ?? '') || `Admin-${id}`,
          assignedBy:
            typeof meta?.assignedBy === 'string' && meta.assignedBy.trim()
              ? meta.assignedBy
              : OWNER_PLAYER_ID,
          assignedAt: typeof meta?.assignedAt === 'number' ? meta.assignedAt : 0,
          isOwner: false,
        };
      });
      list.sort((a, b) => (b.assignedAt || 0) - (a.assignedAt || 0) || Number(a.shortId) - Number(b.shortId));
      onList(list);
    };

    const unsubAdmins = this.onAdminsChange((map) => {
      latestAdminsMap = { ...map };
      emit();
    });

    let unsubDir: (() => void) | null = null;
    let disposed = false;

    const attachDir = () => {
      if (disposed || unsubDir || !this.sdk || !this.db) return;
      const sdk = this.sdk;
      unsubDir = sdk.onValue(
        sdk.ref(this.db, 'adminDirectory'),
        (snap) => {
          if (disposed) return;
          latestDirMap =
            snap.exists() && snap.val() && typeof snap.val() === 'object'
              ? (snap.val() as Record<string, Partial<AdminRoleEntry>>)
              : {};
          emit();
        },
        () => {
          if (!disposed) emit();
        }
      );
    };

    if (this.sdk && this.db) {
      attachDir();
    } else {
      void this.ensureOnlineForCoop().then((ready) => {
        if (ready && !disposed) {
          attachDir();
        }
      });
    }

    return () => {
      disposed = true;
      unsubAdmins();
      if (unsubDir) unsubDir();
    };
  }

  public async ownerAssignAdmin(params: {
    ownerProgress: SavedProgress;
    targetShortId: string;
  }): Promise<{ ok: boolean; target?: PlayerDirectoryEntry; error?: string }> {
    const ownerId = normalizeShortId(params.ownerProgress.playerId ?? params.ownerProgress.shortId);
    const check = validateOwnerAdminAssignment({
      callerId: ownerId,
      targetId: params.targetShortId,
      action: 'grant',
    });
    if (!check.ok) {
      return { ok: false, error: check.error };
    }
    const cleanId = check.cleanTargetId;

    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Admin tayinlash uchun internet va Firebase ulanishi zarur.' };
    }

    const target = await this.resolvePlayerByShortId(cleanId, true);
    if (!target) {
      return { ok: false, error: `#${cleanId} raqamli o‘yinchi topilmadi.` };
    }
    if (target.isBanned) {
      return {
        ok: false,
        error: `${target.nickname} (#${cleanId}) bloklangan. Admin tayinlashdan oldin blokdan chiqaring.`,
      };
    }
    if (this.isShortIdAdmin(cleanId)) {
      return {
        ok: false,
        error: `${target.nickname} (#${cleanId}) allaqachon ADMIN hisoblanadi.`,
      };
    }

    const sdk = this.sdk;
    const now = Date.now();
    const dirRecord: AdminRoleEntry = {
      shortId: cleanId,
      uid: target.uid,
      nickname: target.nickname,
      assignedBy: ownerId || OWNER_PLAYER_ID,
      assignedAt: now,
    };

    try {
      const lbSnap = await withTimeout(
        sdk.get(sdk.ref(this.db, `leaderboard/${target.uid}`)),
        3000,
        'Leaderboard admin check'
      ).catch(() => null);
      const ops: Promise<void>[] = [
        sdk.set(sdk.ref(this.db, `admins/${cleanId}`), true),
        sdk.set(sdk.ref(this.db, `adminDirectory/${cleanId}`), dirRecord),
        sdk.update(sdk.ref(this.db, `users/${target.uid}`), {
          isAdmin: true,
          updatedAt: now,
        }),
        sdk.update(sdk.ref(this.db, `playerIds/${cleanId}`), {
          uid: target.uid,
          playerId: cleanId,
          shortId: cleanId,
          nickname: target.nickname,
          isAdmin: true,
          updatedAt: now,
        }),
      ];
      if (lbSnap && lbSnap.exists()) {
        ops.push(
          sdk.update(sdk.ref(this.db, `leaderboard/${target.uid}`), {
            isAdmin: true,
            updatedAt: now,
          })
        );
      }
      await Promise.all(ops);

      this.adminsMapCache = { ...this.adminsMapCache, [cleanId]: true };
      for (const cb of this.adminMapListeners) {
        cb(this.adminsMapCache);
      }

      await this.pushNotification(target.uid, {
        kind: 'owner_admin_granted',
        amountTon: 0,
        fromUid: this.uid,
        fromNickname: 'OWNER',
        fromPlayerId: ownerId || OWNER_PLAYER_ID,
        fromAdmin: true,
        message: formatTransferNotificationMessage(
          'owner_admin_granted',
          0,
          'OWNER',
          ownerId || OWNER_PLAYER_ID
        ),
        createdAt: now,
      });

      return { ok: true, target: { ...target, isAdmin: true } };
    } catch {
      return { ok: false, error: 'Admin tayinlashda xatolik yuz berdi.' };
    }
  }

  public async ownerRevokeAdmin(params: {
    ownerProgress: SavedProgress;
    targetShortId: string;
  }): Promise<{ ok: boolean; target?: PlayerDirectoryEntry; error?: string }> {
    const ownerId = normalizeShortId(params.ownerProgress.playerId ?? params.ownerProgress.shortId);
    const check = validateOwnerAdminAssignment({
      callerId: ownerId,
      targetId: params.targetShortId,
      action: 'revoke',
    });
    if (!check.ok) {
      return { ok: false, error: check.error };
    }
    const cleanId = check.cleanTargetId;

    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Adminlikdan olish uchun internet va Firebase ulanishi zarur.' };
    }

    const sdk = this.sdk;
    let isLiveAdmin = this.isShortIdAdmin(cleanId);
    if (!isLiveAdmin) {
      try {
        const liveSnap = await withTimeout(
          sdk.get(sdk.ref(this.db, `admins/${cleanId}`)),
          3000,
          'Live admin check'
        );
        const val = liveSnap.exists() ? liveSnap.val() : null;
        isLiveAdmin =
          val === true ||
          (val !== null && typeof val === 'object' && (val as { active?: unknown }).active === true);
      } catch {
        // fallback to cache result
      }
    }
    if (!isLiveAdmin) {
      return { ok: false, error: `#${cleanId} raqamli o‘yinchi hozirda admin emas.` };
    }

    const target = await this.resolvePlayerByShortId(cleanId, true);
    const now = Date.now();

    try {
      const lbSnap =
        target && !target.isBanned
          ? await withTimeout(
              sdk.get(sdk.ref(this.db, `leaderboard/${target.uid}`)),
              3000,
              'Leaderboard admin revoke check'
            ).catch(() => null)
          : null;

      const ops: Promise<void>[] = [
        sdk.remove(sdk.ref(this.db, `admins/${cleanId}`)),
        sdk.remove(sdk.ref(this.db, `adminDirectory/${cleanId}`)),
      ];
      if (target) {
        ops.push(
          sdk.update(sdk.ref(this.db, `users/${target.uid}`), {
            isAdmin: false,
            updatedAt: now,
          }),
          sdk.update(sdk.ref(this.db, `playerIds/${cleanId}`), {
            isAdmin: false,
            updatedAt: now,
          })
        );
        if (lbSnap && lbSnap.exists()) {
          ops.push(
            sdk.update(sdk.ref(this.db, `leaderboard/${target.uid}`), {
              isAdmin: false,
              updatedAt: now,
            })
          );
        }
      }
      await Promise.all(ops);

      const nextMap = { ...this.adminsMapCache };
      delete nextMap[cleanId];
      this.adminsMapCache = nextMap;
      for (const cb of this.adminMapListeners) {
        cb(this.adminsMapCache);
      }

      if (target) {
        await this.pushNotification(target.uid, {
          kind: 'owner_admin_revoked',
          amountTon: 0,
          fromUid: this.uid,
          fromNickname: 'OWNER',
          fromPlayerId: ownerId || OWNER_PLAYER_ID,
          fromAdmin: true,
          message: formatTransferNotificationMessage(
            'owner_admin_revoked',
            0,
            'OWNER',
            ownerId || OWNER_PLAYER_ID
          ),
          createdAt: now,
        });
      }

      return { ok: true, target: target ? { ...target, isAdmin: false } : undefined };
    } catch {
      return { ok: false, error: 'Admin huquqini olib tashlashda xatolik yuz berdi.' };
    }
  }

  public async ownerRevokeAllAdmins(params: {
    ownerProgress: SavedProgress;
  }): Promise<{ ok: boolean; removedCount: number; error?: string }> {
    const ownerId = normalizeShortId(params.ownerProgress.playerId ?? params.ownerProgress.shortId);
    if (!isOwnerPlayerId(ownerId)) {
      return {
        ok: false,
        removedCount: 0,
        error: `Faqat OWNER (#${OWNER_PLAYER_ID}) barcha adminlarni olib tashlay oladi.`,
      };
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, removedCount: 0, error: 'Internet va Firebase ulanishi zarur.' };
    }

    const sdk = this.sdk;
    let mapToScan: Record<string, unknown> = { ...this.adminsMapCache };
    try {
      const snap = await withTimeout(sdk.get(sdk.ref(this.db, 'admins')), 3500, 'Admins list read');
      if (snap.exists() && snap.val() && typeof snap.val() === 'object') {
        mapToScan = snap.val() as Record<string, unknown>;
      }
    } catch {
      // use cache
    }

    const ids = extractAppointedAdminIds(mapToScan);
    if (ids.length === 0) {
      return { ok: true, removedCount: 0 };
    }

    let removedCount = 0;
    for (const id of ids) {
      const res = await this.ownerRevokeAdmin({
        ownerProgress: params.ownerProgress,
        targetShortId: id,
      });
      if (res.ok) removedCount++;
    }
    return { ok: true, removedCount };
  }

  public subscribeNotifications(
    onNotification: (notif: PlayerNotification, isLiveAfterLogin: boolean) => void
  ): () => void {
    let activeUnsub: (() => void) | null = null;
    let disposed = false;

    const attach = () => {
      if (disposed || activeUnsub || !this.sdk || !this.db || !isValidRealAuthUid(this.uid) || this.isBanned) {
        return;
      }
      const sdk = this.sdk;
      const nRef = sdk.ref(this.db, `notifications/${this.uid}`);
      activeUnsub = sdk.onChildAdded(nRef, (snap) => {
        if (disposed) return;
        const val = snap.val() as Partial<PlayerNotification> | null;
        const key = snap.key ?? val?.id ?? '';
        if (key) {
          void sdk.remove(sdk.ref(this.db, `notifications/${this.uid}/${key}`));
        }
        if (!val || typeof val.message !== 'string' || !val.kind) return;
        const notifId = val.id ?? key;
        if (notifId && this.processedNotifIds.has(notifId)) return;
        if (notifId) this.processedNotifIds.add(notifId);

        const createdAt = typeof val.createdAt === 'number' ? val.createdAt : Date.now();
        const isLiveAfterLogin =
          this.initialCloudMergedAt === 0 || createdAt > this.initialCloudMergedAt;

        onNotification(
          {
            id: notifId,
            kind: val.kind,
            amountTon: typeof val.amountTon === 'number' ? Math.max(0, Math.floor(val.amountTon)) : 0,
            resultTon: typeof val.resultTon === 'number' ? Math.max(0, Math.floor(val.resultTon)) : undefined,
            amountUc: typeof val.amountUc === 'number' ? Math.max(0, Math.floor(val.amountUc)) : undefined,
            resultUc: typeof val.resultUc === 'number' ? Math.max(0, Math.floor(val.resultUc)) : undefined,
            amountCarId:
              typeof val.amountCarId === 'number' ? Math.max(0, Math.floor(val.amountCarId)) : undefined,
            resultCarId:
              typeof val.resultCarId === 'number' ? Math.max(0, Math.floor(val.resultCarId)) : undefined,
            cycleId: typeof val.cycleId === 'number' ? Math.max(1, Math.floor(val.cycleId)) : undefined,
            newRankPoints:
              typeof val.newRankPoints === 'number' ? Math.max(0, Math.floor(val.newRankPoints)) : undefined,
            newRankName: val.newRankName,
            fromUid: val.fromUid ?? '',
            fromNickname: val.fromNickname ?? '',
            fromPlayerId: val.fromPlayerId ?? '',
            fromAdmin: Boolean(val.fromAdmin),
            message: val.message,
            createdAt,
          },
          isLiveAfterLogin
        );
      });
    };

    const detach = () => {
      if (activeUnsub) {
        activeUnsub();
        activeUnsub = null;
      }
    };

    const unsubStatus = this.onStatusChange((st) => {
      if (disposed) return;
      if (st === 'connected' && !this.isBanned) {
        attach();
      } else {
        detach();
      }
    });

    return () => {
      disposed = true;
      unsubStatus();
      detach();
    };
  }

  // -------------------- CO-OP MULTIPLAYER ROOMS --------------------

  private async ensureOnlineForCoop(): Promise<boolean> {
    if (!this.isBrowserOnline()) {
      this.handleBecameOffline();
      return false;
    }
    if (this.status === 'connected' && this.sdk && this.db) {
      return true;
    }
    return this.attemptConnect();
  }

  public async createCoopRoom(
    hostProfile: CoopPlayerSync
  ): Promise<{ ok: boolean; roomCode?: string; error?: string }> {
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return {
        ok: false,
        error: 'Siz hozir OFFLINE rejimdasiz. Do‘st bilan o‘ynash uchun internetga ulaning.',
      };
    }

    const sdk = this.sdk;
    const hostSpawn = getCoopSpawnPoint(0);
    const safeProfile: CoopPlayerSync = {
      ...hostProfile,
      uid: this.uid,
      slotIndex: 0,
      kills: hostProfile.kills ?? 0,
      x: hostSpawn.x,
      y: hostSpawn.y,
    };

    for (let attempt = 0; attempt < 6; attempt++) {
      const code = generateRoomCode();
      const roomRef = sdk.ref(this.db, `rooms/${code}`);
      try {
        const snap = await withTimeout(sdk.get(roomRef), 4500, 'Room check');
        if (snap.exists()) {
          const val = snap.val() as Partial<CoopRoomState>;
          const stale =
            typeof val.createdAt === 'number' && Date.now() - val.createdAt > 2 * 3600 * 1000;
          if (!stale) continue;
        }

        const roomData: CoopRoomState = {
          roomCode: code,
          hostUid: safeProfile.uid,
          guestUid: null,
          maxPlayers: COOP_MAX_PLAYERS,
          status: 'waiting',
          createdAt: Date.now(),
          players: {
            [safeProfile.uid]: safeProfile,
          },
        };
        await withTimeout(sdk.set(roomRef, roomData), 4500, 'Room create');
        try {
          await sdk.onDisconnect(roomRef).remove();
        } catch {
          // ignore onDisconnect errors
        }
        return { ok: true, roomCode: code };
      } catch {
        if (!this.isBrowserOnline()) {
          this.handleBecameOffline();
        }
        return {
          ok: false,
          error: 'Xona yaratishda xatolik yuz berdi. Qayta urinib ko‘ring.',
        };
      }
    }
    return { ok: false, error: 'Bo‘sh xona kodi topilmadi, qayta urining.' };
  }

  public async joinCoopRoom(
    rawCode: string,
    guestProfile: CoopPlayerSync
  ): Promise<{ ok: boolean; roomCode?: string; error?: string }> {
    const code = rawCode.trim();
    if (!isValidRoomCode(code)) {
      return { ok: false, error: '4 xonali xona kodini to‘g‘ri kiriting (masalan: 4829).' };
    }

    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return {
        ok: false,
        error: 'Siz hozir OFFLINE rejimdasiz. Do‘st bilan o‘ynash uchun internetga ulaning.',
      };
    }

    const sdk = this.sdk;
    const roomRef = sdk.ref(this.db, `rooms/${code}`);
    try {
      const snap = await withTimeout(sdk.get(roomRef), 4500, 'Join room');
      if (!snap.exists()) {
        return { ok: false, error: `${code} raqamli xona topilmadi.` };
      }
      const room = snap.val() as CoopRoomState;
      if (room.status === 'ended') {
        return { ok: false, error: 'Bu xona o‘yini allaqachon yakunlangan.' };
      }

      const activePlayers = Object.values(room.players ?? {}).filter(
        (p): p is CoopPlayerSync => Boolean(p && p.uid)
      );
      const alreadyInRoom = activePlayers.some((p) => p.uid === this.uid);
      const maxCap = Math.max(2, Math.min(COOP_MAX_PLAYERS, room.maxPlayers ?? COOP_MAX_PLAYERS));
      if (!alreadyInRoom && activePlayers.length >= maxCap) {
        return { ok: false, error: `Bu xonada allaqachon ${maxCap}/${maxCap} o‘yinchi bor.` };
      }

      const slotIndex =
        room.hostUid === this.uid
          ? 0
          : assignNextCoopSlot(activePlayers, this.uid);
      const spawn = getCoopSpawnPoint(slotIndex);
      const safeProfile: CoopPlayerSync = {
        ...guestProfile,
        uid: this.uid,
        slotIndex,
        kills: guestProfile.kills ?? 0,
        x: spawn.x,
        y: spawn.y,
      };

      const updates: Record<string, unknown> = {
        maxPlayers: maxCap,
        [`players/${safeProfile.uid}`]: safeProfile,
      };
      if (room.hostUid !== safeProfile.uid && !room.guestUid) {
        updates.guestUid = safeProfile.uid;
      }

      await sdk.update(roomRef, updates);

      try {
        await sdk.onDisconnect(sdk.ref(this.db, `rooms/${code}/players/${safeProfile.uid}`)).remove();
      } catch {
        // ignore
      }

      return { ok: true, roomCode: code };
    } catch {
      if (!this.isBrowserOnline()) {
        this.handleBecameOffline();
      }
      return { ok: false, error: 'Xonaga ulanishda xatolik yuz berdi.' };
    }
  }

  public subscribeCoopRoom(
    roomCode: string,
    onRoom: (room: CoopRoomState | null) => void
  ): () => void {
    if (!this.sdk || !this.db) return () => {};
    const sdk = this.sdk;
    const roomRef = sdk.ref(this.db, `rooms/${roomCode}`);
    return sdk.onValue(
      roomRef,
      (snap) => {
        onRoom(snap.exists() ? (snap.val() as CoopRoomState) : null);
      },
      () => {
        onRoom(null);
      }
    );
  }

  public async startCoopMatch(roomCode: string): Promise<void> {
    if (!this.sdk || !this.db || !this.isBrowserOnline()) return;
    try {
      await this.sdk.update(this.sdk.ref(this.db, `rooms/${roomCode}`), {
        status: 'playing',
      });
    } catch {
      // ignore
    }
  }

  public async leaveCoopRoom(roomCode: string, isHost: boolean): Promise<void> {
    if (!this.sdk || !this.db || !roomCode || !this.isBrowserOnline()) return;
    const sdk = this.sdk;
    try {
      if (isHost) {
        await sdk.remove(sdk.ref(this.db, `rooms/${roomCode}`));
      } else {
        await sdk.update(sdk.ref(this.db, `rooms/${roomCode}`), {
          [`players/${this.uid}`]: null,
        });
      }
    } catch {
      // ignore
    }
  }

  public pushCoopPlayerState(roomCode: string, player: CoopPlayerSync): void {
    if (!this.sdk || !this.db || this.status !== 'connected' || !this.isBrowserOnline()) return;
    try {
      void this.sdk.set(
        this.sdk.ref(this.db, `rooms/${roomCode}/players/${player.uid}`),
        player
      );
    } catch {
      // ignore
    }
  }

  public pushCoopHostWorld(roomCode: string, world: CoopHostWorldSync): void {
    if (!this.sdk || !this.db || this.status !== 'connected' || !this.isBrowserOnline()) return;
    try {
      void this.sdk.set(this.sdk.ref(this.db, `rooms/${roomCode}/hostState`), world);
    } catch {
      // ignore
    }
  }

  public pushCoopEnemyHit(
    roomCode: string,
    enemyId: number,
    damage: number
  ): void {
    if (!this.sdk || !this.db || this.status !== 'connected' || !this.isBrowserOnline()) return;
    try {
      const hitsRef = this.sdk.ref(this.db, `rooms/${roomCode}/hits`);
      const newRef = this.sdk.push(hitsRef);
      const id = newRef.key ?? `${Date.now()}_${Math.random()}`;
      const payload: CoopEnemyHitEvent = {
        id,
        enemyId,
        damage,
        fromUid: this.uid,
        t: Date.now(),
      };
      void this.sdk.set(
        this.sdk.ref(this.db, `rooms/${roomCode}/hits/${id}`),
        payload
      );
    } catch {
      // ignore
    }
  }

  public subscribeCoopEnemyHits(
    roomCode: string,
    onHit: (hit: CoopEnemyHitEvent) => void
  ): () => void {
    if (!this.sdk || !this.db) return () => {};
    const sdk = this.sdk;
    const hitsRef = sdk.ref(this.db, `rooms/${roomCode}/hits`);
    return sdk.onChildAdded(hitsRef, (snap) => {
      const val = snap.val() as CoopEnemyHitEvent | null;
      if (val && typeof val.enemyId === 'number') {
        onHit(val);
      }
      if (snap.key) {
        void sdk.remove(sdk.ref(this.db, `rooms/${roomCode}/hits/${snap.key}`));
      }
    });
  }

  // -------------------- 1v1 PvP DUEL INVITES & MATCH SYNC --------------------

  private buildDuelPlayerProfile(
    progress: SavedProgress,
    spawnSide: 'left' | 'right'
  ): DuelPlayerSync {
    const stats = createInitialPlayerStats(
      progress.equippedFighter,
      progress.permanentUpgrades,
      progress.kopus,
      progress.vehicles,
      progress.companions
    );
    const isZav = Boolean(progress.isZavoyevatel);
    const rankTier = getRankForPoints(progress.rankPoints, isZav).current.tier;
    const weaponKind = FIGHTER_CLASSES[progress.equippedFighter]?.weaponKind ?? 'dual_laser';
    return {
      uid: this.uid,
      nickname: sanitizeNickname(progress.nickname) || `O‘yinchi-${this.uid.slice(-4)}`,
      x: ARENA_WIDTH / 2 + (spawnSide === 'left' ? -360 : 360),
      y: ARENA_HEIGHT / 2,
      angle: spawnSide === 'left' ? 0 : Math.PI,
      hullAngle: spawnSide === 'left' ? 0 : Math.PI,
      equippedFighter: progress.equippedFighter,
      equippedVehicle: stats.equippedVehicle,
      vehicleLevel: stats.vehicleLevel,
      winterTheme: Boolean(progress.winterTheme),
      hp: Math.round(stats.hp),
      maxHp: Math.round(stats.maxHp),
      shield: Math.round(stats.shield),
      maxShield: Math.round(stats.maxShield),
      shootSeq: 0,
      shootAngle: spawnSide === 'left' ? 0 : Math.PI,
      weaponKind,
      rankPoints: progress.rankPoints,
      rankTier,
      isZavoyevatel: isZav,
      dead: false,
      updatedAt: Date.now(),
    };
  }

  public async sendDuelInvite(
    localProgress: SavedProgress,
    target: LeaderboardEntry
  ): Promise<{ ok: boolean; invite?: DuelInvite; error?: string }> {
    if (this.isBanned) {
      return { ok: false, error: 'Sizning hisobingiz administrator tomonidan bloklangan.' };
    }
    if (target.uid === this.uid) {
      return { ok: false, error: 'O‘zingizni duelga chaqira olmaysiz.' };
    }
    if (!isValidRealAuthUid(target.uid)) {
      return { ok: false, error: 'Faqat haqiqiy o‘yinchilarni duelga chaqirish mumkin.' };
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return {
        ok: false,
        error: '1v1 Duel uchun internet va Firebase ulanishi zarur.',
      };
    }

    const sdk = this.sdk;
    const now = Date.now();
    const duelId = `duel_${generateRoomCode()}_${now.toString(36)}`;
    const inviteId = `inv_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const challenger = this.buildDuelPlayerProfile(localProgress, 'left');
    const rankTier = getRankForPoints(localProgress.rankPoints).current.tier;

    const roomData: DuelRoomState = {
      duelId,
      challengerUid: this.uid,
      opponentUid: target.uid,
      status: 'waiting',
      winnerUid: null,
      createdAt: now,
      players: {
        [this.uid]: challenger,
      },
    };

    const rawSenderId = (localProgress.playerId ?? localProgress.shortId ?? '').replace(/[^0-9]/g, '').trim();
    const senderShortId = isValidShortPlayerId(rawSenderId)
      ? rawSenderId
      : deriveShortPlayerId(this.uid);
    const invite: DuelInvite = {
      id: inviteId,
      duelId,
      fromUid: this.uid,
      fromPlayerId: senderShortId,
      fromNickname: challenger.nickname,
      fromFighter: localProgress.equippedFighter,
      fromRankPoints: localProgress.rankPoints,
      fromRankTier: rankTier,
      toUid: target.uid,
      toNickname: target.nickname,
      status: 'pending',
      createdAt: now,
    };

    try {
      await Promise.all([
        withTimeout(sdk.set(sdk.ref(this.db, `duels/${duelId}`), roomData), 4500, 'Duel create'),
        withTimeout(
          sdk.set(sdk.ref(this.db, `duelInvites/${target.uid}/${inviteId}`), invite),
          4500,
          'Duel invite'
        ),
      ]);
      try {
        await sdk.onDisconnect(sdk.ref(this.db, `duels/${duelId}`)).remove();
      } catch {
        // ignore onDisconnect errors
      }
      return { ok: true, invite };
    } catch {
      return { ok: false, error: 'Duel taklifini yuborishda xatolik yuz berdi.' };
    }
  }

  public subscribeOutgoingDuelInvite(
    targetUid: string,
    inviteId: string,
    onChange: (inv: DuelInvite | null) => void
  ): () => void {
    if (!this.sdk || !this.db) return () => {};
    const sdk = this.sdk;
    const invRef = sdk.ref(this.db, `duelInvites/${targetUid}/${inviteId}`);
    return sdk.onValue(
      invRef,
      (snap) => {
        onChange(snap.exists() ? (snap.val() as DuelInvite) : null);
      },
      () => {
        onChange(null);
      }
    );
  }

  public async cancelDuelInvite(targetUid: string, inviteId: string, duelId: string): Promise<void> {
    if (!this.sdk || !this.db || !this.isBrowserOnline()) return;
    const sdk = this.sdk;
    try {
      await Promise.all([
        sdk.update(sdk.ref(this.db, `duelInvites/${targetUid}/${inviteId}`), {
          status: 'cancelled',
        }),
        sdk.remove(sdk.ref(this.db, `duels/${duelId}`)),
      ]);
    } catch {
      // ignore
    }
  }

  public subscribeIncomingDuelInvites(onInvite: (inv: DuelInvite | null) => void): () => void {
    let activeUnsub: (() => void) | null = null;
    let disposed = false;

    const attach = () => {
      if (disposed || activeUnsub || !this.sdk || !this.db || !isValidRealAuthUid(this.uid) || this.isBanned) {
        return;
      }
      const sdk = this.sdk;
      const invRootRef = sdk.ref(this.db, `duelInvites/${this.uid}`);
      activeUnsub = sdk.onValue(
        invRootRef,
        (snap) => {
          if (disposed) return;
          if (!snap.exists() || !snap.val() || typeof snap.val() !== 'object') {
            onInvite(null);
            return;
          }
          const now = Date.now();
          const all = Object.values(snap.val() as Record<string, Partial<DuelInvite>>);
          const pending = all
            .filter(
              (inv): inv is DuelInvite =>
                Boolean(inv) &&
                typeof inv.id === 'string' &&
                typeof inv.duelId === 'string' &&
                typeof inv.fromUid === 'string' &&
                inv.fromUid !== this.uid &&
                inv.status === 'pending' &&
                typeof inv.createdAt === 'number' &&
                now - inv.createdAt < 90_000 &&
                !isEntryBanned(inv.fromUid, this.bannedMapCache)
            )
            .sort((a, b) => b.createdAt - a.createdAt);
          onInvite(pending[0] ?? null);
        },
        () => {
          if (!disposed) onInvite(null);
        }
      );
    };

    const detach = () => {
      if (activeUnsub) {
        activeUnsub();
        activeUnsub = null;
      }
    };

    const unsubStatus = this.onStatusChange((st) => {
      if (disposed) return;
      if (st === 'connected' && !this.isBanned) {
        attach();
      } else {
        detach();
        onInvite(null);
      }
    });

    return () => {
      disposed = true;
      unsubStatus();
      detach();
    };
  }

  public async respondToDuelInvite(
    invite: DuelInvite,
    accept: boolean,
    localProgress: SavedProgress
  ): Promise<boolean> {
    if (!this.sdk || !this.db || !this.isBrowserOnline() || this.isBanned) return false;
    const sdk = this.sdk;
    const invRef = sdk.ref(this.db, `duelInvites/${this.uid}/${invite.id}`);
    if (!accept) {
      try {
        await sdk.update(invRef, { status: 'declined' });
      } catch {
        // ignore
      }
      return false;
    }

    try {
      const duelRef = sdk.ref(this.db, `duels/${invite.duelId}`);
      const duelSnap = await withTimeout(sdk.get(duelRef), 4500, 'Duel check');
      if (!duelSnap.exists()) {
        await sdk.update(invRef, { status: 'expired' });
        return false;
      }
      const duelVal = duelSnap.val() as Partial<DuelRoomState>;
      if (duelVal.status === 'finished') {
        await sdk.update(invRef, { status: 'expired' });
        return false;
      }

      const acceptorProfile = this.buildDuelPlayerProfile(localProgress, 'right');
      await Promise.all([
        sdk.update(duelRef, {
          status: 'playing',
          [`players/${this.uid}`]: acceptorProfile,
        }),
        sdk.update(invRef, { status: 'accepted' }),
      ]);
      try {
        await sdk.onDisconnect(sdk.ref(this.db, `duels/${invite.duelId}/players/${this.uid}`)).remove();
      } catch {
        // ignore
      }
      return true;
    } catch {
      return false;
    }
  }

  public subscribeDuelRoom(
    duelId: string,
    onRoom: (room: DuelRoomState | null) => void
  ): () => void {
    if (!this.sdk || !this.db) return () => {};
    const sdk = this.sdk;
    const duelRef = sdk.ref(this.db, `duels/${duelId}`);
    return sdk.onValue(
      duelRef,
      (snap) => {
        onRoom(snap.exists() ? (snap.val() as DuelRoomState) : null);
      },
      () => {
        onRoom(null);
      }
    );
  }

  public pushDuelPlayerState(duelId: string, player: DuelPlayerSync): void {
    if (!this.sdk || !this.db || this.status !== 'connected' || !this.isBrowserOnline()) return;
    try {
      void this.sdk.set(
        this.sdk.ref(this.db, `duels/${duelId}/players/${player.uid}`),
        player
      );
    } catch {
      // ignore
    }
  }

  public pushDuelHit(duelId: string, targetUid: string, damage: number): void {
    if (!this.sdk || !this.db || this.status !== 'connected' || !this.isBrowserOnline()) return;
    if (!targetUid || damage <= 0) return;
    try {
      const hitsRef = this.sdk.ref(this.db, `duels/${duelId}/hits`);
      const newRef = this.sdk.push(hitsRef);
      const id = newRef.key ?? `${Date.now()}_${Math.random()}`;
      const payload: DuelHitEvent = {
        id,
        targetUid,
        fromUid: this.uid,
        damage: Math.max(1, Math.round(damage)),
        t: Date.now(),
      };
      void this.sdk.set(
        this.sdk.ref(this.db, `duels/${duelId}/hits/${id}`),
        payload
      );
    } catch {
      // ignore
    }
  }

  public subscribeDuelHits(
    duelId: string,
    onHit: (hit: DuelHitEvent) => void
  ): () => void {
    if (!this.sdk || !this.db) return () => {};
    const sdk = this.sdk;
    const hitsRef = sdk.ref(this.db, `duels/${duelId}/hits`);
    return sdk.onChildAdded(hitsRef, (snap) => {
      const val = snap.val() as DuelHitEvent | null;
      if (val && typeof val.damage === 'number' && val.targetUid === this.uid) {
        onHit(val);
        if (snap.key) {
          void sdk.remove(sdk.ref(this.db, `duels/${duelId}/hits/${snap.key}`));
        }
      }
    });
  }

  public async finishDuelMatch(duelId: string, winnerUid: string): Promise<void> {
    if (!this.sdk || !this.db || !duelId || !this.isBrowserOnline()) return;
    try {
      await this.sdk.update(this.sdk.ref(this.db, `duels/${duelId}`), {
        status: 'finished',
        winnerUid,
      });
    } catch {
      // ignore
    }
  }

  public async leaveDuelRoom(duelId: string): Promise<void> {
    if (!this.sdk || !this.db || !duelId || !this.isBrowserOnline()) return;
    try {
      await this.sdk.remove(this.sdk.ref(this.db, `duels/${duelId}/players/${this.uid}`));
    } catch {
      // ignore
    }
  }

  public async leaveDuelMatchmakingQueue(): Promise<void> {
    if (!this.sdk || !this.db || !isValidRealAuthUid(this.uid) || !this.isBrowserOnline()) return;
    try {
      await this.sdk.remove(this.sdk.ref(this.db, `duelQueue/${this.uid}`));
    } catch {
      // ignore
    }
  }

  public async joinDuelMatchmakingQueue(
    localProgress: SavedProgress,
    onMatched: (match: {
      duelId: string;
      isChallenger: boolean;
      opponent: {
        uid: string;
        nickname: string;
        equippedFighter: FighterClassId;
        rankPoints: number;
        rankTier: number;
      };
    }) => void,
    onError: (msg: string) => void
  ): Promise<() => void> {
    if (this.isBanned) {
      onError('Sizning hisobingiz administrator tomonidan bloklangan.');
      return () => {};
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db || !isValidRealAuthUid(this.uid)) {
      onError('Jonli 1v1 PvP uchun internet va Firebase ulanishi zarur.');
      return () => {};
    }

    const sdk = this.sdk;
    const now = Date.now();
    const rawSelfId = normalizeShortId(localProgress.playerId ?? localProgress.shortId);
    const selfShortId = isValidShortPlayerId(rawSelfId)
      ? rawSelfId
      : deriveShortPlayerId(this.uid);
    const selfNick = sanitizeNickname(localProgress.nickname) || `O‘yinchi-${selfShortId}`;
    const selfRankTier = getRankForPoints(
      localProgress.rankPoints,
      Boolean(localProgress.isZavoyevatel)
    ).current.tier;

    const queueRootRef = sdk.ref(this.db, 'duelQueue');
    const selfQueueRef = sdk.ref(this.db, `duelQueue/${this.uid}`);
    let disposed = false;
    let selfUnsub: (() => void) | null = null;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

    const cleanup = () => {
      disposed = true;
      if (selfUnsub) {
        selfUnsub();
        selfUnsub = null;
      }
      if (heartbeatTimer !== null) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
      void this.leaveDuelMatchmakingQueue();
    };

    try {
      const qSnap = await withTimeout(sdk.get(queueRootRef), 4500, 'Duel queue read');
      if (disposed) return cleanup;
      const rawMap =
        qSnap.exists() && qSnap.val() && typeof qSnap.val() === 'object'
          ? (qSnap.val() as Record<string, Partial<DuelQueueEntry> | null>)
          : {};

      let candidate: DuelQueueEntry | null = null;
      for (const [key, item] of Object.entries(rawMap)) {
        if (!item || typeof item !== 'object') continue;
        const uid = typeof item.uid === 'string' && item.uid.trim() ? item.uid.trim() : key.trim();
        if (!uid || uid === this.uid) continue;
        if (!isValidRealAuthUid(uid)) continue;
        if (isEntryBanned(uid, this.bannedMapCache, now)) continue;
        if (isFakeBotLeaderboardName(item.nickname)) continue;
        if (item.duelId) continue;
        const joinedAt = typeof item.joinedAt === 'number' ? item.joinedAt : 0;
        if (now - joinedAt > 45_000) continue;

        const fighter: FighterClassId =
          item.equippedFighter && item.equippedFighter in FIGHTER_CLASSES
            ? item.equippedFighter
            : 'uchburchak';
        const rp =
          typeof item.rankPoints === 'number' && Number.isFinite(item.rankPoints)
            ? Math.max(0, Math.floor(item.rankPoints))
            : 0;
        candidate = {
          uid,
          shortId: normalizeShortId(item.shortId) || deriveShortPlayerId(uid),
          nickname: sanitizeNickname(item.nickname ?? '') || `O‘yinchi-${uid.slice(-4)}`,
          equippedFighter: fighter,
          rankPoints: rp,
          rankTier:
            typeof item.rankTier === 'number' && Number.isFinite(item.rankTier)
              ? Math.max(1, Math.min(10, Math.floor(item.rankTier)))
              : getRankForPoints(rp, false).current.tier,
          joinedAt,
        };
        break;
      }

      if (candidate) {
        const duelId = `duel_${generateRoomCode()}_${Date.now().toString(36)}`;
        const challengerSync: DuelPlayerSync = {
          uid: candidate.uid,
          nickname: candidate.nickname,
          x: ARENA_WIDTH / 2 - 360,
          y: ARENA_HEIGHT / 2,
          angle: 0,
          hullAngle: 0,
          equippedFighter: candidate.equippedFighter,
          winterTheme: Boolean(localProgress.winterTheme),
          hp: 100,
          maxHp: 100,
          shield: 50,
          maxShield: 50,
          shootSeq: 0,
          shootAngle: 0,
          weaponKind: FIGHTER_CLASSES[candidate.equippedFighter]?.weaponKind ?? 'dual_laser',
          rankPoints: candidate.rankPoints,
          rankTier: candidate.rankTier,
          dead: false,
          updatedAt: Date.now(),
        };
        const opponentSync = this.buildDuelPlayerProfile(localProgress, 'right');
        const roomData: DuelRoomState = {
          duelId,
          challengerUid: candidate.uid,
          opponentUid: this.uid,
          status: 'playing',
          winnerUid: null,
          createdAt: Date.now(),
          players: {
            [candidate.uid]: challengerSync,
            [this.uid]: opponentSync,
          },
        };

        await Promise.all([
          sdk.set(sdk.ref(this.db, `duels/${duelId}`), roomData),
          sdk.update(sdk.ref(this.db, `duelQueue/${candidate.uid}`), {
            duelId,
            matchedWithUid: this.uid,
            challengerUid: candidate.uid,
            opponentNickname: selfNick,
            opponentFighter: localProgress.equippedFighter,
            opponentRankPoints: localProgress.rankPoints,
            opponentRankTier: selfRankTier,
          }),
          sdk.remove(selfQueueRef),
        ]);

        if (!disposed) {
          onMatched({
            duelId,
            isChallenger: false,
            opponent: {
              uid: candidate.uid,
              nickname: candidate.nickname,
              equippedFighter: candidate.equippedFighter,
              rankPoints: candidate.rankPoints,
              rankTier: candidate.rankTier,
            },
          });
        }
        return () => {};
      }

      const selfEntry: DuelQueueEntry = {
        uid: this.uid,
        shortId: selfShortId,
        nickname: selfNick,
        equippedFighter: localProgress.equippedFighter,
        rankPoints: localProgress.rankPoints,
        rankTier: selfRankTier,
        joinedAt: now,
      };
      await sdk.set(selfQueueRef, selfEntry);
      try {
        await sdk.onDisconnect(selfQueueRef).remove();
      } catch {
        // ignore
      }

      heartbeatTimer = setInterval(() => {
        if (disposed || !this.sdk || !this.db || !this.isBrowserOnline()) return;
        void this.sdk.update(selfQueueRef, { joinedAt: Date.now() }).catch(() => {});
      }, 10_000);

      selfUnsub = sdk.onValue(
        selfQueueRef,
        (snap) => {
          if (disposed || !snap.exists()) return;
          const val = snap.val() as Partial<DuelQueueEntry> | null;
          if (!val || !val.duelId || !val.matchedWithUid) return;
          if (!isValidRealAuthUid(val.matchedWithUid)) return;
          disposed = true;
          if (selfUnsub) {
            selfUnsub();
            selfUnsub = null;
          }
          if (heartbeatTimer !== null) {
            clearInterval(heartbeatTimer);
            heartbeatTimer = null;
          }
          void sdk.remove(selfQueueRef).catch(() => {});
          const oppFighter: FighterClassId =
            val.opponentFighter && val.opponentFighter in FIGHTER_CLASSES
              ? val.opponentFighter
              : 'uchburchak';
          const oppRp =
            typeof val.opponentRankPoints === 'number' ? val.opponentRankPoints : 0;
          onMatched({
            duelId: val.duelId,
            isChallenger:
              typeof val.challengerUid === 'string' && val.challengerUid.length > 0
                ? val.challengerUid === this.uid
                : true,
            opponent: {
              uid: val.matchedWithUid,
              nickname: sanitizeNickname(val.opponentNickname ?? '') || 'Raqib',
              equippedFighter: oppFighter,
              rankPoints: oppRp,
              rankTier:
                typeof val.opponentRankTier === 'number'
                  ? val.opponentRankTier
                  : getRankForPoints(oppRp, false).current.tier,
            },
          });
        },
        () => {
          if (!disposed) {
            onError('Navbatni kuzatishda ulanish xatosi.');
          }
        }
      );

      return cleanup;
    } catch {
      onError('PvP navbatiga kirishda xatolik yuz berdi.');
      return cleanup;
    }
  }

  // -------------------- 24H REPEATING ZAVOYEVATEL + SEASON ROLLOVER & SNOWY GIFT EVENT --------------------

  public subscribeZavoyevatelMeta(onMeta: (meta: ZavoyevatelMeta) => void): () => void {
    const initLimits = loadCycleLimitsState(Date.now());
    const defaultMeta: ZavoyevatelMeta = {
      cycleId: initLimits.cycleId,
      seasonNumber: initLimits.seasonNumber,
      cycleStartedAt: initLimits.cycleStartedAt,
      cycleEndsAt: initLimits.cycleEndsAt,
      zavaWindowStartedAt: initLimits.zavaWindowStartedAt ?? 0,
      zavaWindowEndsAt: initLimits.zavaWindowEndsAt ?? 0,
      lastUpdatedAt: initLimits.lastUpdatedAt,
      transitionFrozen: initLimits.transitionFrozen,
      transitionFrozenUntil: initLimits.transitionFrozenUntil,
      holders: initLimits.holders,
    };
    let activeUnsub: (() => void) | null = null;
    let disposed = false;

    const attach = () => {
      if (disposed || activeUnsub || !this.sdk || !this.db) return;
      const sdk = this.sdk;
      const ref = sdk.ref(this.db, 'zavoyevatelMeta');
      activeUnsub = sdk.onValue(
        ref,
        (snap) => {
          if (disposed) return;
          const now = Date.now();
          if (!snap.exists() || !snap.val() || typeof snap.val() !== 'object') {
            const freshLimits = loadCycleLimitsState(now);
            const initMeta: ZavoyevatelMeta = {
              cycleId: freshLimits.cycleId,
              seasonNumber: freshLimits.seasonNumber,
              cycleStartedAt: freshLimits.cycleStartedAt,
              cycleEndsAt: freshLimits.cycleEndsAt,
              zavaWindowStartedAt: freshLimits.zavaWindowStartedAt ?? 0,
              zavaWindowEndsAt: freshLimits.zavaWindowEndsAt ?? 0,
              lastUpdatedAt: now,
              transitionFrozen: false,
              transitionFrozenUntil: 0,
              holders: freshLimits.holders,
            };
            void sdk.set(ref, initMeta);
            onMeta(initMeta);
            return;
          }
          const raw = snap.val() as Partial<ZavoyevatelMeta>;
          const meta: ZavoyevatelMeta = {
            cycleId: typeof raw.cycleId === 'number' && raw.cycleId >= 1 ? Math.floor(raw.cycleId) : 1,
            seasonNumber:
              typeof raw.seasonNumber === 'number' && raw.seasonNumber >= 1
                ? Math.floor(raw.seasonNumber)
                : 1,
            cycleStartedAt: typeof raw.cycleStartedAt === 'number' ? raw.cycleStartedAt : now,
            cycleEndsAt:
              typeof raw.cycleEndsAt === 'number' ? raw.cycleEndsAt : now + SEASON_DURATION_MS,
            zavaWindowStartedAt:
              typeof raw.zavaWindowStartedAt === 'number' ? raw.zavaWindowStartedAt : 0,
            zavaWindowEndsAt:
              typeof raw.zavaWindowEndsAt === 'number' ? raw.zavaWindowEndsAt : 0,
            lastUpdatedAt: typeof raw.lastUpdatedAt === 'number' ? raw.lastUpdatedAt : now,
            transitionFrozen: Boolean(raw.transitionFrozen),
            transitionFrozenUntil:
              typeof raw.transitionFrozenUntil === 'number' ? raw.transitionFrozenUntil : 0,
            holders: raw.holders && typeof raw.holders === 'object' ? raw.holders : {},
          };
          const prevLimits = loadCycleLimitsState(now);
          saveCycleLimitsState({
            ...prevLimits,
            cycleId: meta.cycleId,
            cycleStartedAt: meta.cycleStartedAt,
            cycleEndsAt: meta.cycleEndsAt,
            zavaWindowStartedAt: meta.zavaWindowStartedAt ?? 0,
            zavaWindowEndsAt: meta.zavaWindowEndsAt ?? 0,
            seasonNumber: meta.seasonNumber ?? prevLimits.seasonNumber,
            lastUpdatedAt: meta.lastUpdatedAt,
            transitionFrozen: Boolean(meta.transitionFrozen),
            transitionFrozenUntil: meta.transitionFrozenUntil ?? 0,
            holders: meta.holders,
          });
          onMeta(meta);
        },
        () => {
          if (!disposed) onMeta(defaultMeta);
        }
      );
    };

    const detach = () => {
      if (activeUnsub) {
        activeUnsub();
        activeUnsub = null;
      }
    };

    const unsubStatus = this.onStatusChange((st) => {
      if (disposed) return;
      if (st === 'connected') attach();
      else {
        detach();
        onMeta(defaultMeta);
      }
    });

    return () => {
      disposed = true;
      unsubStatus();
      detach();
    };
  }

  public async runZavoyevatelTop5Cycle(options?: {
    forceByAdmin?: boolean;
    adminShortId?: string;
    durationMsOverride?: number;
  }): Promise<{
    ok: boolean;
    updatedCount: number;
    seasonNumber?: number;
    cycleId?: number;
    nextEndsAt?: number;
    zavaWindowEndsAt?: number;
    error?: string;
  }> {
    if (this.zavCycleInFlight) {
      return this.zavCycleInFlight;
    }

    const runPromise = (async () => {
      const force = Boolean(options?.forceByAdmin);
      const cleanAdmin = normalizeShortId(options?.adminShortId ?? '');
      if (force && !this.isShortIdAdmin(cleanAdmin)) {
        return {
          ok: false,
          updatedCount: 0,
          error: 'Faqat OWNER yoki Administrator bajara oladi.',
        };
      }
      const ready = await this.ensureOnlineForCoop();
      if (!ready || !this.sdk || !this.db) {
        return { ok: false, updatedCount: 0, error: 'Internet va Firebase ulanishi zarur.' };
      }

      const sdk = this.sdk;
      const now = Date.now();
      try {
        const [metaSnap, seasonSnap, lbSnap, usersSnap] = await Promise.all([
          withTimeout(sdk.get(sdk.ref(this.db, 'zavoyevatelMeta')), 4000, 'Zavoyevatel meta'),
          withTimeout(sdk.get(sdk.ref(this.db, 'seasonMeta')), 4000, 'Season meta'),
          withTimeout(sdk.get(sdk.ref(this.db, 'leaderboard')), 4500, 'Leaderboard read'),
          withTimeout(sdk.get(sdk.ref(this.db, 'users')), 4500, 'Users read'),
        ]);
        const curMeta = metaSnap.exists() ? (metaSnap.val() as Partial<ZavoyevatelMeta>) : null;
        const curSeasonMeta = seasonSnap.exists() ? (seasonSnap.val() as Partial<SeasonMeta>) : null;
        const activeDeadline = Math.min(
          typeof curMeta?.cycleEndsAt === 'number' ? curMeta.cycleEndsAt : Number.MAX_SAFE_INTEGER,
          typeof curSeasonMeta?.seasonEndsAt === 'number'
            ? curSeasonMeta.seasonEndsAt
            : Number.MAX_SAFE_INTEGER,
          typeof curSeasonMeta?.seasonEndTime === 'number'
            ? curSeasonMeta.seasonEndTime
            : Number.MAX_SAFE_INTEGER
        );
        if (!force && activeDeadline !== Number.MAX_SAFE_INTEGER && now < activeDeadline) {
          return {
            ok: true,
            updatedCount: 0,
            seasonNumber: curSeasonMeta?.seasonNumber ?? curMeta?.seasonNumber ?? 1,
            cycleId: curMeta?.cycleId ?? 1,
            nextEndsAt: activeDeadline,
            zavaWindowEndsAt: curMeta?.zavaWindowEndsAt ?? 0,
          };
        }

        const rawLb =
          lbSnap.exists() && lbSnap.val()
            ? (lbSnap.val() as Record<string, Partial<LeaderboardEntry>>)
            : {};
        const rawUsers =
          usersSnap.exists() && usersSnap.val()
            ? (usersSnap.val() as Record<string, Partial<SavedProgress>>)
            : {};
        const realEntries = filterRealLeaderboardEntries(rawLb, this.bannedMapCache, this.uid, now, 0);

        const transition = executeRepeatingTop5SeasonCycle({
          currentMeta: curMeta,
          currentSeasonMeta: curSeasonMeta,
          leaderboardEntries: realEntries,
          nowMs: now,
          durationMs: options?.durationMsOverride,
          zavaWindowDurationMs: ZAVA_WINDOW_DURATION_MS,
          freezeDurationMs: ZAVOYEVATEL_TRANSITION_FREEZE_MS,
          includeUnqualifiedTop5: true,
          resetType: 'soft_reset',
          updatedBy: force ? cleanAdmin || OWNER_PLAYER_ID : 'auto_rollover',
        });

        // 1. Briefly freeze & hide Top 5 during synchronized rollover
        await sdk.set(sdk.ref(this.db, 'zavoyevatelMeta'), transition.freezeMeta);
        saveCycleLimitsState({
          cycleId: transition.freezeMeta.cycleId,
          cycleStartedAt: transition.freezeMeta.cycleStartedAt,
          cycleEndsAt: transition.freezeMeta.cycleEndsAt,
          zavaWindowStartedAt: 0,
          zavaWindowEndsAt: 0,
          seasonNumber: transition.freezeMeta.seasonNumber ?? 1,
          seasonStartedAt: transition.freezeMeta.cycleStartedAt,
          seasonEndsAt: transition.freezeMeta.cycleEndsAt,
          durationMs: transition.nextSeasonMeta.durationMs ?? SEASON_DURATION_MS,
          lastUpdatedAt: now,
          transitionFrozen: true,
          transitionFrozenUntil:
            transition.freezeMeta.transitionFrozenUntil ?? now + ZAVOYEVATEL_TRANSITION_FREEZE_MS,
          holders: {},
        });

        await new Promise((resolve) =>
          setTimeout(resolve, Math.min(1150, ZAVOYEVATEL_TRANSITION_FREEZE_MS))
        );

        const nextMeta = transition.unfrozenMeta;
        const nextSeasonMeta = transition.nextSeasonMeta;
        const nextSeasonNum = nextSeasonMeta.seasonNumber;
        const nextEndsAt = nextSeasonMeta.seasonEndsAt;
        const zavaWindowEndsAt = nextMeta.zavaWindowEndsAt ?? now + ZAVA_WINDOW_DURATION_MS;
        const holders = nextMeta.holders;
        const holderUids = transition.holderUids;
        const prevHolders = transition.prevHolders;

        // 2. Precompute Top 5 Zava awards + synchronized rank reset for all players
        const ops: Promise<void>[] = [];
        const processedUids = new Set<string>();

        for (const uid of holderUids) {
          processedUids.add(uid);
          const holder = holders[uid];
          const wasHolder = Boolean(prevHolders[uid]);
          const live = await this.readTargetTonAndRp(uid);
          const nextConquerorCount = Math.max(
            holder.conquerorCount ?? 1,
            live.zavoyevatelCount + 1
          );
          holder.conquerorCount = nextConquerorCount;
          const bonusTon = wasHolder ? 500_000 : 2_500_000;
          const nextTon = live.totalTon + bonusTon;
          const nextRp = transition.resetRanksByUid[uid] ?? computeSeasonSoftResetRp(live.rankPoints);
          const hadFalcon = live.companions.owned.includes('cyber_falcon');
          const nextCompanions = {
            ...live.companions,
            owned: hadFalcon
              ? live.companions.owned
              : ([...live.companions.owned, 'cyber_falcon'] as typeof live.companions.owned),
            equipped: hadFalcon ? live.companions.equipped : ('cyber_falcon' as const),
            cyberFalconUnlockedCycleId: nextMeta.cycleId,
            cyberFalconClaimedBadge: hadFalcon ? Boolean(live.companions.cyberFalconClaimedBadge) : false,
          };

          ops.push(
            sdk.update(sdk.ref(this.db, `users/${uid}`), {
              rankPoints: nextRp,
              isZavoyevatel: true,
              zavoyevatelUntil: nextEndsAt,
              zavoyevatelCount: nextConquerorCount,
              zavoyevatelLastCycleId: nextMeta.cycleId,
              seasonNumber: nextSeasonNum,
              rank: { id: 'zavoyevatel', name: 'ZAVOYEVATEL', tier: 10 },
              totalTon: nextTon,
              companions: nextCompanions,
              adminRankUpdatedAt: now,
              ...(bonusTon > 0 ? { adminEconomyUpdatedAt: now } : {}),
              updatedAt: now,
            }),
            sdk.update(sdk.ref(this.db, `leaderboard/${uid}`), {
              rankPoints: nextRp,
              isZavoyevatel: true,
              zavoyevatelUntil: nextEndsAt,
              zavoyevatelCount: nextConquerorCount,
              rankName: 'ZAVOYEVATEL',
              rankTier: 10,
              totalTon: nextTon,
              companions: nextCompanions,
              equippedCompanion: nextCompanions.equipped,
              updatedAt: now,
            })
          );
          if (isValidShortPlayerId(holder.shortId)) {
            ops.push(
              sdk.update(sdk.ref(this.db, `playerIds/${holder.shortId}`), {
                rankPoints: nextRp,
                isZavoyevatel: true,
                zavoyevatelCount: nextConquerorCount,
                companions: nextCompanions,
                equippedCompanion: nextCompanions.equipped,
                updatedAt: now,
              })
            );
          }

          const rewardHeadline = wasHolder
            ? `TOP 5 saqlab qolindi! ${nextConquerorCount}-marta ZAVOYEVATEL (Sezon #${nextSeasonNum}) · +${bonusTon.toLocaleString('en-US')} TON! Zava oynasi 24 soatga ochildi.`
            : `${formatTransferNotificationMessage(
                'zavoyevatel_promoted',
                bonusTon,
                'Kiber Arena',
                holder.shortId,
                'ZAVOYEVATEL',
                nextMeta.cycleId
              )} Sezon #${nextSeasonNum} · Cyber Falcon hamrohi va 24h Zava oynasi ochildi!`;

          ops.push(
            this.pushNotification(uid, {
              kind: 'zavoyevatel_promoted',
              amountTon: bonusTon,
              resultTon: nextTon,
              newRankPoints: nextRp,
              cycleId: nextMeta.cycleId,
              seasonNumber: nextSeasonNum,
              conquerorCount: nextConquerorCount,
              newRankName: 'ZAVOYEVATEL',
              unlockedCompanionId: 'cyber_falcon',
              fromUid: this.uid,
              fromNickname: 'Kiber Arena',
              fromPlayerId: holder.shortId,
              fromAdmin: false,
              message: rewardHeadline,
              createdAt: now,
            })
          );
        }

        // Write updated holders into zavoyevatelMeta BEFORE publishing seasonMeta so client listeners see Top 5 immediately
        await sdk.set(sdk.ref(this.db, 'zavoyevatelMeta'), nextMeta);
        ops.push(sdk.set(sdk.ref(this.db, 'seasonMeta'), nextSeasonMeta));

        // Reset ranks simultaneously for all other leaderboard players
        for (const entry of realEntries) {
          if (holders[entry.uid]) continue;
          processedUids.add(entry.uid);
          const live = await this.readTargetTonAndRp(entry.uid);
          const keepAdminZava = Boolean(live.zavoyevatelGrantedByAdmin);
          const nextRp = transition.resetRanksByUid[entry.uid] ?? computeSeasonSoftResetRp(live.rankPoints);
          const nextInfo = getRankForPoints(nextRp, keepAdminZava);
          const sid = normalizeShortId(entry.shortId ?? entry.playerId);

          ops.push(
            sdk.update(sdk.ref(this.db, `users/${entry.uid}`), {
              rankPoints: nextRp,
              isZavoyevatel: keepAdminZava,
              zavoyevatelUntil: keepAdminZava ? nextEndsAt : 0,
              seasonNumber: nextSeasonNum,
              rank: {
                id: nextInfo.current.id,
                name: nextInfo.shortName,
                tier: nextInfo.current.tier,
              },
              adminRankUpdatedAt: now,
              updatedAt: now,
            }),
            sdk.update(sdk.ref(this.db, `leaderboard/${entry.uid}`), {
              rankPoints: nextRp,
              isZavoyevatel: keepAdminZava,
              zavoyevatelUntil: keepAdminZava ? nextEndsAt : 0,
              rankName: nextInfo.shortName,
              rankTier: nextInfo.current.tier,
              updatedAt: now,
            })
          );
          if (isValidShortPlayerId(sid)) {
            ops.push(
              sdk.update(sdk.ref(this.db, `playerIds/${sid}`), {
                rankPoints: nextRp,
                isZavoyevatel: keepAdminZava,
                updatedAt: now,
              })
            );
          }

          if (prevHolders[entry.uid] && !keepAdminZava) {
            ops.push(
              this.pushNotification(entry.uid, {
                kind: 'zavoyevatel_revoked',
                amountTon: 0,
                newRankPoints: nextRp,
                seasonNumber: nextSeasonNum,
                newRankName: nextInfo.shortName,
                fromUid: this.uid,
                fromNickname: 'Kiber Arena',
                fromPlayerId: OWNER_PLAYER_ID,
                fromAdmin: false,
                message: formatTransferNotificationMessage(
                  'zavoyevatel_revoked',
                  0,
                  'Kiber Arena',
                  OWNER_PLAYER_ID,
                  nextInfo.shortName
                ),
                createdAt: now,
              })
            );
          }

          ops.push(
            this.pushNotification(entry.uid, {
              kind: 'season_reset',
              amountTon: 0,
              newRankPoints: nextRp,
              newRankName: nextInfo.shortName,
              seasonNumber: nextSeasonNum,
              fromUid: this.uid,
              fromNickname: 'Kiber Arena',
              fromPlayerId: OWNER_PLAYER_ID,
              fromAdmin: false,
              message: `SEZON #${nextSeasonNum} BOSHLANDI! Ranklar boshlang'ich limitga tushirildi (${nextInfo.shortName}).`,
              createdAt: now,
            })
          );
        }

        // Also soft-reset any non-banned real user accounts in users/ not present in leaderboard/
        for (const [uid, uVal] of Object.entries(rawUsers)) {
          if (processedUids.has(uid)) continue;
          if (!uVal || typeof uVal !== 'object') continue;
          if (!isValidRealAuthUid(uid)) continue;
          if (isEntryBanned(uid, this.bannedMapCache, now)) continue;
          processedUids.add(uid);

          const rawRp =
            typeof uVal.rankPoints === 'number' && Number.isFinite(uVal.rankPoints)
              ? Math.max(0, Math.floor(uVal.rankPoints))
              : 0;
          const keepAdminZava = Boolean(uVal.zavoyevatelGrantedByAdmin);
          const nextRp = computeSeasonSoftResetRp(rawRp);
          const nextInfo = getRankForPoints(nextRp, keepAdminZava);
          const sid = normalizeShortId(uVal.playerId ?? uVal.shortId);

          ops.push(
            sdk.update(sdk.ref(this.db, `users/${uid}`), {
              rankPoints: nextRp,
              isZavoyevatel: keepAdminZava,
              zavoyevatelUntil: keepAdminZava ? nextEndsAt : 0,
              seasonNumber: nextSeasonNum,
              rank: {
                id: nextInfo.current.id,
                name: nextInfo.shortName,
                tier: nextInfo.current.tier,
              },
              adminRankUpdatedAt: now,
              updatedAt: now,
            })
          );
          if (isValidShortPlayerId(sid)) {
            ops.push(
              sdk.update(sdk.ref(this.db, `playerIds/${sid}`), {
                rankPoints: nextRp,
                isZavoyevatel: keepAdminZava,
                updatedAt: now,
              })
            );
          }
          ops.push(
            this.pushNotification(uid, {
              kind: 'season_reset',
              amountTon: 0,
              newRankPoints: nextRp,
              newRankName: nextInfo.shortName,
              seasonNumber: nextSeasonNum,
              fromUid: this.uid,
              fromNickname: 'Kiber Arena',
              fromPlayerId: OWNER_PLAYER_ID,
              fromAdmin: false,
              message: `SEZON #${nextSeasonNum} BOSHLANDI! Ranklar boshlang'ich limitga tushirildi (${nextInfo.shortName}).`,
              createdAt: now,
            })
          );
        }

        saveCycleLimitsState(transition.cycleLimits);
        await Promise.all(ops);
        return {
          ok: true,
          updatedCount: holderUids.length,
          seasonNumber: nextSeasonNum,
          cycleId: nextMeta.cycleId,
          nextEndsAt,
          zavaWindowEndsAt,
        };
      } catch {
        return { ok: false, updatedCount: 0, error: 'Sezon va ZAVOYEVATEL yangilashda xatolik yuz berdi.' };
      }
    })();

    this.zavCycleInFlight = runPromise;
    try {
      return await runPromise;
    } finally {
      if (this.zavCycleInFlight === runPromise) {
        this.zavCycleInFlight = null;
      }
    }
  }

  public subscribeSeasonMeta(onMeta: (meta: SeasonMeta) => void): () => void {
    const initLimits = loadCycleLimitsState(Date.now());
    const initDur = initLimits.durationMs ?? SEASON_DURATION_MS;
    const defaultMeta: SeasonMeta = {
      seasonNumber: initLimits.seasonNumber,
      seasonStartedAt: initLimits.seasonStartedAt,
      seasonEndsAt: initLimits.seasonEndsAt,
      seasonEndTime: initLimits.seasonEndsAt,
      durationMs: initDur,
      lastResetAt: initLimits.lastUpdatedAt,
      resetType: 'soft_reset',
    };
    let activeUnsub: (() => void) | null = null;
    let disposed = false;

    const attach = () => {
      if (disposed || activeUnsub || !this.sdk || !this.db) return;
      const sdk = this.sdk;
      const ref = sdk.ref(this.db, 'seasonMeta');
      activeUnsub = sdk.onValue(
        ref,
        (snap) => {
          if (disposed) return;
          const now = Date.now();
          if (!snap.exists() || !snap.val() || typeof snap.val() !== 'object') {
            const freshLimits = loadCycleLimitsState(now);
            const dur = freshLimits.durationMs ?? SEASON_DURATION_MS;
            const initSeason: SeasonMeta = {
              seasonNumber: freshLimits.seasonNumber,
              seasonStartedAt: freshLimits.seasonStartedAt,
              seasonEndsAt: freshLimits.seasonEndsAt,
              seasonEndTime: freshLimits.seasonEndsAt,
              durationMs: dur,
              lastResetAt: now,
              resetType: 'soft_reset',
            };
            void sdk.set(ref, initSeason);
            onMeta(initSeason);
            return;
          }
          const raw = snap.val() as Partial<SeasonMeta>;
          const durationMs =
            typeof raw.durationMs === 'number' && Number.isFinite(raw.durationMs) && raw.durationMs > 0
              ? Math.floor(raw.durationMs)
              : SEASON_DURATION_MS;
          const seasonStartedAt = typeof raw.seasonStartedAt === 'number' ? raw.seasonStartedAt : now;
          const resolvedEndsAt =
            typeof raw.seasonEndsAt === 'number' && Number.isFinite(raw.seasonEndsAt)
              ? raw.seasonEndsAt
              : typeof raw.seasonEndTime === 'number' && Number.isFinite(raw.seasonEndTime)
              ? raw.seasonEndTime
              : seasonStartedAt + durationMs;
          const meta: SeasonMeta = {
            seasonNumber:
              typeof raw.seasonNumber === 'number' && raw.seasonNumber >= 1
                ? Math.floor(raw.seasonNumber)
                : 1,
            seasonStartedAt,
            seasonEndsAt: resolvedEndsAt,
            seasonEndTime:
              typeof raw.seasonEndTime === 'number' && Number.isFinite(raw.seasonEndTime)
                ? raw.seasonEndTime
                : resolvedEndsAt,
            durationMs,
            lastResetAt: typeof raw.lastResetAt === 'number' ? raw.lastResetAt : now,
            resetType: raw.resetType === 'soft_reset' ? 'soft_reset' : 'cycle_rollover',
            top5Uids: Array.isArray(raw.top5Uids)
              ? raw.top5Uids.filter((u): u is string => typeof u === 'string' && u.length > 0)
              : undefined,
            updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : undefined,
          };
          const prevLimits = loadCycleLimitsState(now);
          saveCycleLimitsState({
            ...prevLimits,
            seasonNumber: meta.seasonNumber,
            seasonStartedAt: meta.seasonStartedAt,
            seasonEndsAt: meta.seasonEndsAt,
            durationMs: meta.durationMs ?? durationMs,
          });
          onMeta(meta);
        },
        () => {
          if (!disposed) onMeta(defaultMeta);
        }
      );
    };

    const detach = () => {
      if (activeUnsub) {
        activeUnsub();
        activeUnsub = null;
      }
    };

    const unsubStatus = this.onStatusChange((st) => {
      if (disposed) return;
      if (st === 'connected') attach();
      else {
        detach();
        onMeta(defaultMeta);
      }
    });

    return () => {
      disposed = true;
      unsubStatus();
      detach();
    };
  }

  public async runSeasonReset(options?: {
    forceByAdmin?: boolean;
    adminShortId?: string;
    durationMsOverride?: number;
  }): Promise<{
    ok: boolean;
    seasonNumber?: number;
    updatedCount?: number;
    nextEndsAt?: number;
    error?: string;
  }> {
    const res = await this.runZavoyevatelTop5Cycle(options);
    return {
      ok: res.ok,
      seasonNumber: res.seasonNumber,
      updatedCount: res.updatedCount,
      nextEndsAt: res.nextEndsAt,
      error: res.error,
    };
  }

  public async adminUpdateSeasonDuration(params: {
    adminProgress: SavedProgress;
    durationMs?: number;
    deltaMs?: number;
  }): Promise<{
    ok: boolean;
    seasonEndsAt?: number;
    durationMs?: number;
    error?: string;
  }> {
    const adminId = normalizeShortId(params.adminProgress.playerId ?? params.adminProgress.shortId);
    if (!this.isShortIdAdmin(adminId)) {
      return { ok: false, error: 'Faqat OWNER yoki Admin sezon vaqtini o‘zgartira oladi.' };
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }

    const sdk = this.sdk;
    const now = Date.now();
    const MIN_DURATION_MS = 60 * 1000; // 1 min minimum
    const MAX_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days maximum

    try {
      const [seasonSnap, zavSnap] = await Promise.all([
        withTimeout(sdk.get(sdk.ref(this.db, 'seasonMeta')), 4000, 'Season meta read'),
        withTimeout(sdk.get(sdk.ref(this.db, 'zavoyevatelMeta')), 4000, 'Zavoyevatel meta read'),
      ]);
      const curSeason = seasonSnap.exists() ? (seasonSnap.val() as Partial<SeasonMeta>) : null;
      const curZav = zavSnap.exists() ? (zavSnap.val() as Partial<ZavoyevatelMeta>) : null;
      const seasonNumber =
        typeof curSeason?.seasonNumber === 'number' && curSeason.seasonNumber >= 1
          ? Math.floor(curSeason.seasonNumber)
          : 1;
      const seasonStartedAt =
        typeof curSeason?.seasonStartedAt === 'number' && Number.isFinite(curSeason.seasonStartedAt)
          ? curSeason.seasonStartedAt
          : now;
      const curDurationMs =
        typeof curSeason?.durationMs === 'number' && curSeason.durationMs > 0
          ? Math.floor(curSeason.durationMs)
          : SEASON_DURATION_MS;
      const curEndsAt =
        typeof curSeason?.seasonEndsAt === 'number' && Number.isFinite(curSeason.seasonEndsAt)
          ? curSeason.seasonEndsAt
          : now + curDurationMs;

      let nextDurationMs = curDurationMs;
      let nextEndsAt = curEndsAt;

      if (typeof params.deltaMs === 'number' && Number.isFinite(params.deltaMs) && params.deltaMs !== 0) {
        const minTargetEnd = now + 30 * 1000;
        nextEndsAt = Math.min(
          now + MAX_DURATION_MS,
          Math.max(minTargetEnd, curEndsAt + Math.floor(params.deltaMs))
        );
        nextDurationMs = Math.max(MIN_DURATION_MS, Math.min(MAX_DURATION_MS, nextEndsAt - seasonStartedAt));
      } else if (
        typeof params.durationMs === 'number' &&
        Number.isFinite(params.durationMs) &&
        params.durationMs > 0
      ) {
        nextDurationMs = Math.max(MIN_DURATION_MS, Math.min(MAX_DURATION_MS, Math.floor(params.durationMs)));
        nextEndsAt = now + nextDurationMs;
      }

      const nextSeasonMeta: SeasonMeta = {
        seasonNumber,
        seasonStartedAt,
        seasonEndsAt: nextEndsAt,
        seasonEndTime: nextEndsAt,
        durationMs: nextDurationMs,
        lastResetAt: curSeason?.lastResetAt ?? now,
        resetType: curSeason?.resetType ?? 'soft_reset',
        ...(Array.isArray(curSeason?.top5Uids) ? { top5Uids: curSeason.top5Uids } : {}),
        updatedBy: adminId || OWNER_PLAYER_ID,
      };

      const nextZavMeta: ZavoyevatelMeta = {
        cycleId:
          typeof curZav?.cycleId === 'number' && curZav.cycleId >= 1 ? Math.floor(curZav.cycleId) : 1,
        seasonNumber,
        cycleStartedAt: curZav?.cycleStartedAt ?? seasonStartedAt,
        cycleEndsAt: nextEndsAt,
        zavaWindowStartedAt: curZav?.zavaWindowStartedAt ?? 0,
        zavaWindowEndsAt: curZav?.zavaWindowEndsAt ?? 0,
        lastUpdatedAt: now,
        transitionFrozen: Boolean(curZav?.transitionFrozen),
        transitionFrozenUntil: curZav?.transitionFrozenUntil ?? 0,
        holders: curZav?.holders && typeof curZav.holders === 'object' ? curZav.holders : {},
      };

      await Promise.all([
        sdk.set(sdk.ref(this.db, 'seasonMeta'), nextSeasonMeta),
        sdk.set(sdk.ref(this.db, 'zavoyevatelMeta'), nextZavMeta),
      ]);

      const prevLimits = loadCycleLimitsState(now);
      saveCycleLimitsState({
        ...prevLimits,
        cycleId: nextZavMeta.cycleId,
        cycleStartedAt: nextZavMeta.cycleStartedAt,
        cycleEndsAt: nextEndsAt,
        seasonNumber,
        seasonStartedAt,
        seasonEndsAt: nextEndsAt,
        durationMs: nextDurationMs,
        lastUpdatedAt: now,
        holders: nextZavMeta.holders,
      });

      return { ok: true, seasonEndsAt: nextEndsAt, durationMs: nextDurationMs };
    } catch {
      return { ok: false, error: 'Sezon vaqtini yangilashda xatolik yuz berdi.' };
    }
  }

  public async adminSetZavaWindowOpen(params: {
    adminProgress: SavedProgress;
    open: boolean;
    windowDurationMs?: number;
  }): Promise<{ ok: boolean; zavaWindowEndsAt?: number; error?: string }> {
    const adminId = normalizeShortId(params.adminProgress.playerId ?? params.adminProgress.shortId);
    if (!this.isShortIdAdmin(adminId)) {
      return { ok: false, error: 'Faqat OWNER yoki Admin Zava oynasini boshqara oladi.' };
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }

    const sdk = this.sdk;
    const now = Date.now();
    try {
      const zavSnap = await withTimeout(sdk.get(sdk.ref(this.db, 'zavoyevatelMeta')), 4000, 'Zavoyevatel meta');
      const curZav = zavSnap.exists() ? (zavSnap.val() as Partial<ZavoyevatelMeta>) : null;
      const winDur =
        typeof params.windowDurationMs === 'number' && params.windowDurationMs > 0
          ? Math.floor(params.windowDurationMs)
          : ZAVA_WINDOW_DURATION_MS;
      const zavaWindowStartedAt = params.open ? now : 0;
      const zavaWindowEndsAt = params.open ? now + winDur : 0;

      const nextMeta: ZavoyevatelMeta = {
        cycleId: typeof curZav?.cycleId === 'number' && curZav.cycleId >= 1 ? Math.floor(curZav.cycleId) : 1,
        seasonNumber:
          typeof curZav?.seasonNumber === 'number' && curZav.seasonNumber >= 1
            ? Math.floor(curZav.seasonNumber)
            : 1,
        cycleStartedAt: curZav?.cycleStartedAt ?? now,
        cycleEndsAt: curZav?.cycleEndsAt ?? now + SEASON_DURATION_MS,
        zavaWindowStartedAt,
        zavaWindowEndsAt,
        lastUpdatedAt: now,
        transitionFrozen: false,
        transitionFrozenUntil: 0,
        holders: curZav?.holders && typeof curZav.holders === 'object' ? curZav.holders : {},
      };

      await sdk.set(sdk.ref(this.db, 'zavoyevatelMeta'), nextMeta);
      const prevLimits = loadCycleLimitsState(now);
      saveCycleLimitsState({
        ...prevLimits,
        zavaWindowStartedAt,
        zavaWindowEndsAt,
        lastUpdatedAt: now,
      });

      return { ok: true, zavaWindowEndsAt };
    } catch {
      return { ok: false, error: 'Zava oynasi holatini o‘zgartirishda xatolik.' };
    }
  }

  public async adminGrantManualZava(params: {
    adminProgress: SavedProgress;
    targetUid?: string;
    targetShortId: string;
    bonusTon?: number;
  }): Promise<{
    ok: boolean;
    target?: PlayerDirectoryEntry;
    conquerorCount?: number;
    error?: string;
  }> {
    const adminId = normalizeShortId(params.adminProgress.playerId ?? params.adminProgress.shortId);
    if (!this.isShortIdAdmin(adminId)) {
      return { ok: false, error: 'Faqat OWNER yoki Admin qo‘lda Zava bera oladi.' };
    }
    const cleanId = normalizeShortId(params.targetShortId);
    if (!isValidShortPlayerId(cleanId) && !isValidRealAuthUid(params.targetUid ?? '')) {
      return { ok: false, error: 'O‘yinchi ID si noto‘g‘ri.' };
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }

    const sdk = this.sdk;
    const now = Date.now();
    try {
      let target: PlayerDirectoryEntry | null = null;
      if (cleanId && cleanId === adminId) {
        target = {
          uid: this.uid,
          playerId: cleanId,
          shortId: cleanId,
          nickname: sanitizeNickname(params.adminProgress.nickname) || `Admin-${cleanId}`,
          equippedFighter: params.adminProgress.equippedFighter,
          rankPoints: params.adminProgress.rankPoints,
          totalTon: params.adminProgress.totalTon,
          isAdmin: true,
          adminVisible: params.adminProgress.adminVisible,
          isBanned: false,
          updatedAt: now,
        };
      } else if (isValidShortPlayerId(cleanId)) {
        target = await this.resolvePlayerByShortId(cleanId, true);
      }

      const targetUid = target?.uid ?? (isValidRealAuthUid(params.targetUid ?? '') ? params.targetUid! : '');
      if (!targetUid) {
        return { ok: false, error: `#${cleanId} o‘yinchi topilmadi.` };
      }

      const [zavSnap, seasonSnap, live] = await Promise.all([
        withTimeout(sdk.get(sdk.ref(this.db, 'zavoyevatelMeta')), 4000, 'Zavoyevatel meta'),
        withTimeout(sdk.get(sdk.ref(this.db, 'seasonMeta')), 4000, 'Season meta'),
        this.readTargetTonAndRp(targetUid),
      ]);
      const curZav = zavSnap.exists() ? (zavSnap.val() as Partial<ZavoyevatelMeta>) : null;
      const curSeason = seasonSnap.exists() ? (seasonSnap.val() as Partial<SeasonMeta>) : null;
      const seasonNumber =
        typeof curSeason?.seasonNumber === 'number' && curSeason.seasonNumber >= 1
          ? Math.floor(curSeason.seasonNumber)
          : 1;
      const cycleId =
        typeof curZav?.cycleId === 'number' && curZav.cycleId >= 1 ? Math.floor(curZav.cycleId) : 1;
      const seasonEndsAt =
        typeof curSeason?.seasonEndsAt === 'number' && curSeason.seasonEndsAt > now
          ? curSeason.seasonEndsAt
          : now + SEASON_DURATION_MS;

      const bonusTon = Math.max(0, Math.floor(params.bonusTon ?? 2_500_000));
      const nextTon = live.totalTon + bonusTon;
      const nextConquerorCount = live.zavoyevatelCount + 1;
      const hadFalcon = live.companions.owned.includes('cyber_falcon');
      const nextCompanions = {
        ...live.companions,
        owned: hadFalcon
          ? live.companions.owned
          : ([...live.companions.owned, 'cyber_falcon'] as typeof live.companions.owned),
        equipped: hadFalcon ? live.companions.equipped : ('cyber_falcon' as const),
        cyberFalconUnlockedCycleId: cycleId,
        cyberFalconClaimedBadge: hadFalcon ? Boolean(live.companions.cyberFalconClaimedBadge) : false,
      };

      const holders = curZav?.holders && typeof curZav.holders === 'object' ? { ...curZav.holders } : {};
      const resolvedShortId = cleanId || target?.shortId || '1000';
      const resolvedNickname = target?.nickname || `O‘yinchi-${resolvedShortId}`;
      holders[targetUid] = {
        uid: targetUid,
        shortId: resolvedShortId,
        nickname: resolvedNickname,
        rankPoints: live.rankPoints,
        conquerorCount: nextConquerorCount,
        awardedCycleId: cycleId,
        awardedSeasonNumber: seasonNumber,
        awardedAt: now,
      };

      const zavaWindowStartedAt =
        curZav?.zavaWindowEndsAt && curZav.zavaWindowEndsAt > now
          ? curZav.zavaWindowStartedAt ?? now
          : now;
      const zavaWindowEndsAt =
        curZav?.zavaWindowEndsAt && curZav.zavaWindowEndsAt > now
          ? curZav.zavaWindowEndsAt
          : now + ZAVA_WINDOW_DURATION_MS;

      const nextZavMeta: ZavoyevatelMeta = {
        cycleId,
        seasonNumber,
        cycleStartedAt: curZav?.cycleStartedAt ?? now,
        cycleEndsAt: curZav?.cycleEndsAt ?? seasonEndsAt,
        zavaWindowStartedAt,
        zavaWindowEndsAt,
        lastUpdatedAt: now,
        transitionFrozen: false,
        transitionFrozenUntil: 0,
        holders,
      };

      const ops: Promise<void>[] = [
        sdk.set(sdk.ref(this.db, 'zavoyevatelMeta'), nextZavMeta),
        sdk.update(sdk.ref(this.db, `users/${targetUid}`), {
          isZavoyevatel: true,
          zavoyevatelUntil: seasonEndsAt,
          zavoyevatelCount: nextConquerorCount,
          zavoyevatelLastCycleId: cycleId,
          zavoyevatelGrantedByAdmin: true,
          rank: { id: 'zavoyevatel', name: 'ZAVOYEVATEL', tier: 10 },
          totalTon: nextTon,
          companions: nextCompanions,
          adminRankUpdatedAt: now,
          ...(bonusTon > 0 ? { adminEconomyUpdatedAt: now } : {}),
          updatedAt: now,
        }),
        sdk.update(sdk.ref(this.db, `leaderboard/${targetUid}`), {
          isZavoyevatel: true,
          zavoyevatelUntil: seasonEndsAt,
          zavoyevatelCount: nextConquerorCount,
          rankName: 'ZAVOYEVATEL',
          rankTier: 10,
          totalTon: nextTon,
          companions: nextCompanions,
          equippedCompanion: nextCompanions.equipped,
          updatedAt: now,
        }),
        this.pushNotification(targetUid, {
          kind: 'zavoyevatel_promoted',
          amountTon: bonusTon,
          resultTon: nextTon,
          cycleId,
          seasonNumber,
          conquerorCount: nextConquerorCount,
          newRankName: 'ZAVOYEVATEL',
          unlockedCompanionId: 'cyber_falcon',
          fromUid: this.uid,
          fromNickname: 'Administrator',
          fromPlayerId: adminId || ADMIN_PLAYER_ID,
          fromAdmin: true,
          message: `Admin (#${adminId}) tomonidan qo‘lda ZAVOYEVATEL mukofoti berildi!${bonusTon > 0 ? ` +${bonusTon.toLocaleString('en-US')} TON` : ''} · Cyber Falcon ochildi!`,
          createdAt: now,
        }),
      ];

      if (isValidShortPlayerId(resolvedShortId)) {
        ops.push(
          sdk.update(sdk.ref(this.db, `playerIds/${resolvedShortId}`), {
            isZavoyevatel: true,
            zavoyevatelCount: nextConquerorCount,
            companions: nextCompanions,
            equippedCompanion: nextCompanions.equipped,
            updatedAt: now,
          })
        );
      }

      await Promise.all(ops);
      return {
        ok: true,
        target: target ?? {
          uid: targetUid,
          playerId: resolvedShortId,
          shortId: resolvedShortId,
          nickname: resolvedNickname,
          equippedFighter: 'uchburchak',
          rankPoints: live.rankPoints,
          totalTon: nextTon,
          isAdmin: false,
          adminVisible: true,
          isBanned: false,
          updatedAt: now,
        },
        conquerorCount: nextConquerorCount,
      };
    } catch {
      return { ok: false, error: 'Qo‘lda Zava berishda xatolik yuz berdi.' };
    }
  }

  public async adminGrantTop5ManualZava(params: {
    adminProgress: SavedProgress;
    bonusTonPerPlayer?: number;
  }): Promise<{ ok: boolean; grantedCount: number; error?: string }> {
    const adminId = normalizeShortId(params.adminProgress.playerId ?? params.adminProgress.shortId);
    if (!this.isShortIdAdmin(adminId)) {
      return { ok: false, grantedCount: 0, error: 'Faqat OWNER yoki Admin Top 5 ga Zava bera oladi.' };
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, grantedCount: 0, error: 'Internet va Firebase ulanishi zarur.' };
    }

    const sdk = this.sdk;
    const now = Date.now();
    try {
      const [zavSnap, seasonSnap, lbSnap] = await Promise.all([
        withTimeout(sdk.get(sdk.ref(this.db, 'zavoyevatelMeta')), 4000, 'Zavoyevatel meta'),
        withTimeout(sdk.get(sdk.ref(this.db, 'seasonMeta')), 4000, 'Season meta'),
        withTimeout(sdk.get(sdk.ref(this.db, 'leaderboard')), 4500, 'Leaderboard read'),
      ]);
      const rawLb =
        lbSnap.exists() && lbSnap.val()
          ? (lbSnap.val() as Record<string, Partial<LeaderboardEntry>>)
          : {};
      const realEntries = filterRealLeaderboardEntries(rawLb, this.bannedMapCache, this.uid, now, 0);
      if (realEntries.length === 0) {
        return { ok: false, grantedCount: 0, error: 'Reytingda haqiqiy o‘yinchilar topilmadi.' };
      }

      const curZav = zavSnap.exists() ? (zavSnap.val() as Partial<ZavoyevatelMeta>) : null;
      const curSeason = seasonSnap.exists() ? (seasonSnap.val() as Partial<SeasonMeta>) : null;
      const cycleId =
        typeof curZav?.cycleId === 'number' && curZav.cycleId >= 1 ? Math.floor(curZav.cycleId) : 1;
      const seasonNumber =
        typeof curSeason?.seasonNumber === 'number' && curSeason.seasonNumber >= 1
          ? Math.floor(curSeason.seasonNumber)
          : 1;
      const seasonEndsAt =
        typeof curSeason?.seasonEndsAt === 'number' && curSeason.seasonEndsAt > now
          ? curSeason.seasonEndsAt
          : now + SEASON_DURATION_MS;

      const prevHolders =
        curZav?.holders && typeof curZav.holders === 'object' ? curZav.holders : {};
      const { holders, holderUids } = selectSeasonLeaderboardTop5(realEntries, 5, prevHolders, {
        cycleId,
        seasonNumber,
        nowMs: now,
      });

      const bonusTon = Math.max(0, Math.floor(params.bonusTonPerPlayer ?? 2_500_000));
      const ops: Promise<void>[] = [];

      for (const uid of holderUids) {
        const holder = holders[uid];
        const live = await this.readTargetTonAndRp(uid);
        const nextConquerorCount = Math.max(holder.conquerorCount ?? 1, live.zavoyevatelCount + 1);
        holder.conquerorCount = nextConquerorCount;
        const nextTon = live.totalTon + bonusTon;
        const hadFalcon = live.companions.owned.includes('cyber_falcon');
        const nextCompanions = {
          ...live.companions,
          owned: hadFalcon
            ? live.companions.owned
            : ([...live.companions.owned, 'cyber_falcon'] as typeof live.companions.owned),
          equipped: hadFalcon ? live.companions.equipped : ('cyber_falcon' as const),
          cyberFalconUnlockedCycleId: cycleId,
          cyberFalconClaimedBadge: hadFalcon ? Boolean(live.companions.cyberFalconClaimedBadge) : false,
        };

        ops.push(
          sdk.update(sdk.ref(this.db, `users/${uid}`), {
            isZavoyevatel: true,
            zavoyevatelUntil: seasonEndsAt,
            zavoyevatelCount: nextConquerorCount,
            zavoyevatelLastCycleId: cycleId,
            zavoyevatelGrantedByAdmin: true,
            rank: { id: 'zavoyevatel', name: 'ZAVOYEVATEL', tier: 10 },
            totalTon: nextTon,
            companions: nextCompanions,
            adminRankUpdatedAt: now,
            ...(bonusTon > 0 ? { adminEconomyUpdatedAt: now } : {}),
            updatedAt: now,
          }),
          sdk.update(sdk.ref(this.db, `leaderboard/${uid}`), {
            isZavoyevatel: true,
            zavoyevatelUntil: seasonEndsAt,
            zavoyevatelCount: nextConquerorCount,
            rankName: 'ZAVOYEVATEL',
            rankTier: 10,
            totalTon: nextTon,
            companions: nextCompanions,
            equippedCompanion: nextCompanions.equipped,
            updatedAt: now,
          }),
          this.pushNotification(uid, {
            kind: 'zavoyevatel_promoted',
            amountTon: bonusTon,
            resultTon: nextTon,
            cycleId,
            seasonNumber,
            conquerorCount: nextConquerorCount,
            newRankName: 'ZAVOYEVATEL',
            unlockedCompanionId: 'cyber_falcon',
            fromUid: this.uid,
            fromNickname: 'Administrator',
            fromPlayerId: adminId || ADMIN_PLAYER_ID,
            fromAdmin: true,
            message: `Admin (#${adminId}) tomonidan TOP 5 ZAVOYEVATEL mukofoti berildi! +${bonusTon.toLocaleString('en-US')} TON · 24h Zava oynasi ochildi!`,
            createdAt: now,
          })
        );
        if (isValidShortPlayerId(holder.shortId)) {
          ops.push(
            sdk.update(sdk.ref(this.db, `playerIds/${holder.shortId}`), {
              isZavoyevatel: true,
              zavoyevatelCount: nextConquerorCount,
              companions: nextCompanions,
              equippedCompanion: nextCompanions.equipped,
              updatedAt: now,
            })
          );
        }
      }

      const nextZavMeta: ZavoyevatelMeta = {
        cycleId,
        seasonNumber,
        cycleStartedAt: curZav?.cycleStartedAt ?? now,
        cycleEndsAt: curZav?.cycleEndsAt ?? seasonEndsAt,
        zavaWindowStartedAt: now,
        zavaWindowEndsAt: now + ZAVA_WINDOW_DURATION_MS,
        lastUpdatedAt: now,
        transitionFrozen: false,
        transitionFrozenUntil: 0,
        holders,
      };
      ops.unshift(sdk.set(sdk.ref(this.db, 'zavoyevatelMeta'), nextZavMeta));

      await Promise.all(ops);
      const prevLimits = loadCycleLimitsState(now);
      saveCycleLimitsState({
        ...prevLimits,
        zavaWindowStartedAt: now,
        zavaWindowEndsAt: now + ZAVA_WINDOW_DURATION_MS,
        holders,
        lastUpdatedAt: now,
      });

      return { ok: true, grantedCount: holderUids.length };
    } catch {
      return { ok: false, grantedCount: 0, error: 'Top 5 ga qo‘lda Zava berishda xatolik.' };
    }
  }

  // -------------------- BONUS PASS 7-DAY CYCLE & ADMIN FREEZE ("YAXLATISH") --------------------

  public subscribeBonusPassMeta(onMeta: (meta: BonusPassMeta) => void): () => void {
    const now = Date.now();
    const theme1 = getBonusPassThemeForCycle(1);
    const defaultMeta: BonusPassMeta = {
      cycleId: 1,
      startedAt: now,
      endsAt: now + BONUS_PASS_CYCLE_MS,
      frozen: false,
      frozenRemainingMs: 0,
      updatedAt: now,
      themeTitle: theme1.title,
    };
    let activeUnsub: (() => void) | null = null;
    let disposed = false;

    const attach = () => {
      if (disposed || activeUnsub || !this.sdk || !this.db) return;
      const sdk = this.sdk;
      const ref = sdk.ref(this.db, 'bonusPass');
      activeUnsub = sdk.onValue(
        ref,
        (snap) => {
          if (disposed) return;
          if (!snap.exists() || !snap.val() || typeof snap.val() !== 'object') {
            void sdk.set(ref, defaultMeta);
            onMeta(defaultMeta);
            return;
          }
          const raw = snap.val() as Partial<BonusPassMeta>;
          const computed = computeBonusPassState(raw, Date.now());
          onMeta({
            cycleId: computed.cycleId,
            startedAt: computed.startedAt,
            endsAt: computed.endsAt,
            frozen: computed.frozen,
            frozenRemainingMs: computed.frozenRemainingMs,
            updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
            updatedBy: raw.updatedBy,
            themeTitle: raw.themeTitle || computed.theme.title,
          });
        },
        () => {
          if (!disposed) onMeta(defaultMeta);
        }
      );
    };

    const detach = () => {
      if (activeUnsub) {
        activeUnsub();
        activeUnsub = null;
      }
    };

    const unsubStatus = this.onStatusChange((st) => {
      if (disposed) return;
      if (st === 'connected') attach();
      else {
        detach();
        onMeta(defaultMeta);
      }
    });

    return () => {
      disposed = true;
      unsubStatus();
      detach();
    };
  }

  public async runBonusPassCycleCheck(options?: {
    forceByAdmin?: boolean;
    adminShortId?: string;
  }): Promise<{ ok: boolean; meta?: BonusPassMeta; error?: string }> {
    const force = Boolean(options?.forceByAdmin);
    if (force && !this.isShortIdAdmin(options?.adminShortId ?? '')) {
      return { ok: false, error: 'Faqat Administrator (#6603) Bonus Pass siklini yangilay oladi.' };
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }
    const sdk = this.sdk;
    const now = Date.now();
    const ref = sdk.ref(this.db, 'bonusPass');
    try {
      const snap = await withTimeout(sdk.get(ref), 3500, 'BonusPass meta read');
      const curRaw = snap.exists() && snap.val() ? (snap.val() as Partial<BonusPassMeta>) : null;
      const state = computeBonusPassState(curRaw, now);
      if (state.frozen && !force) {
        return {
          ok: true,
          meta: {
            cycleId: state.cycleId,
            startedAt: state.startedAt,
            endsAt: state.endsAt,
            frozen: true,
            frozenRemainingMs: state.frozenRemainingMs,
            updatedAt: now,
            themeTitle: state.theme.title,
          },
        };
      }
      if (!force && snap.exists() && !state.expired) {
        return {
          ok: true,
          meta: {
            cycleId: state.cycleId,
            startedAt: state.startedAt,
            endsAt: state.endsAt,
            frozen: state.frozen,
            frozenRemainingMs: state.frozenRemainingMs,
            updatedAt: now,
            themeTitle: state.theme.title,
          },
        };
      }

      const nextCycle = snap.exists() ? state.cycleId + 1 : 1;
      const nextTheme = getBonusPassThemeForCycle(nextCycle);
      const nextMeta: BonusPassMeta = {
        cycleId: nextCycle,
        startedAt: now,
        endsAt: now + BONUS_PASS_CYCLE_MS,
        frozen: false,
        frozenRemainingMs: 0,
        updatedAt: now,
        updatedBy: force ? normalizeShortId(options?.adminShortId) || ADMIN_PLAYER_ID : 'auto',
        themeTitle: nextTheme.title,
      };
      await sdk.set(ref, nextMeta);
      return { ok: true, meta: nextMeta };
    } catch {
      return { ok: false, error: 'Bonus Pass holatini yangilashda xatolik.' };
    }
  }

  public async adminSetBonusPassFrozen(params: {
    adminShortId: string;
    freeze: boolean;
  }): Promise<{ ok: boolean; meta?: BonusPassMeta; error?: string }> {
    const cleanAdmin = normalizeShortId(params.adminShortId);
    if (!this.isShortIdAdmin(cleanAdmin)) {
      return { ok: false, error: 'Faqat Administrator (#6603) Bonus Pass vaqtini yaxlata oladi.' };
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }
    const sdk = this.sdk;
    const now = Date.now();
    const ref = sdk.ref(this.db, 'bonusPass');
    try {
      const snap = await withTimeout(sdk.get(ref), 3500, 'BonusPass freeze read');
      const curRaw = snap.exists() && snap.val() ? (snap.val() as Partial<BonusPassMeta>) : null;
      const cur = computeBonusPassState(curRaw, now);

      const nextMeta: BonusPassMeta = params.freeze
        ? {
            cycleId: cur.cycleId,
            startedAt: cur.startedAt,
            endsAt: cur.endsAt,
            frozen: true,
            frozenRemainingMs: Math.max(60_000, cur.remainingMs),
            updatedAt: now,
            updatedBy: cleanAdmin || ADMIN_PLAYER_ID,
            themeTitle: cur.theme.title,
          }
        : {
            cycleId: cur.cycleId,
            startedAt: now - Math.max(0, BONUS_PASS_CYCLE_MS - cur.remainingMs),
            endsAt: now + Math.max(60_000, cur.remainingMs),
            frozen: false,
            frozenRemainingMs: 0,
            updatedAt: now,
            updatedBy: cleanAdmin || ADMIN_PLAYER_ID,
            themeTitle: cur.theme.title,
          };

      await sdk.set(ref, nextMeta);
      return { ok: true, meta: nextMeta };
    } catch {
      return { ok: false, error: 'Bonus Pass vaqtini o‘zgartirishda xatolik.' };
    }
  }

  public async adminForceRotateBonusPass(params: {
    adminShortId: string;
  }): Promise<{ ok: boolean; meta?: BonusPassMeta; error?: string }> {
    return this.runBonusPassCycleCheck({
      forceByAdmin: true,
      adminShortId: params.adminShortId,
    });
  }

  public subscribeBentleyCaseMeta(onMeta: (meta: BentleyCaseMeta) => void): () => void {
    const now = Date.now();
    const defaultMeta: BentleyCaseMeta = {
      cycleId: 1,
      startedAt: now,
      endsAt: now + BENTLEY_CASE_DURATION_MS,
      frozen: false,
      frozenRemainingMs: 0,
      archived: false,
      archivedReason: '',
      updatedAt: now,
    };
    let activeUnsub: (() => void) | null = null;
    let disposed = false;

    const attach = () => {
      if (disposed || activeUnsub || !this.sdk || !this.db) return;
      const sdk = this.sdk;
      const ref = sdk.ref(this.db, 'bentleyCase');
      activeUnsub = sdk.onValue(
        ref,
        (snap) => {
          if (disposed) return;
          if (!snap.exists() || !snap.val() || typeof snap.val() !== 'object') {
            void sdk.set(ref, defaultMeta);
            onMeta(defaultMeta);
            return;
          }
          const raw = snap.val() as Partial<BentleyCaseMeta>;
          const computed = computeBentleyCaseState(raw, Date.now());
          const resolved: BentleyCaseMeta = {
            cycleId: computed.cycleId,
            startedAt: computed.startedAt,
            endsAt: computed.endsAt,
            frozen: computed.frozen,
            frozenRemainingMs: computed.frozenRemainingMs,
            archived: computed.archived,
            archivedReason: computed.archivedReason ?? undefined,
            updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
            updatedBy: raw.updatedBy,
          };
          if (computed.expired && !raw.archived && !computed.frozen) {
            void sdk.update(ref, {
              archived: true,
              archivedReason: resolved.archivedReason,
              updatedAt: Date.now(),
              updatedBy: 'auto',
            });
          }
          onMeta(resolved);
        },
        () => {
          if (!disposed) onMeta(defaultMeta);
        }
      );
    };

    const detach = () => {
      if (activeUnsub) {
        activeUnsub();
        activeUnsub = null;
      }
    };

    const unsubStatus = this.onStatusChange((st) => {
      if (disposed) return;
      if (st === 'connected') attach();
      else {
        detach();
        onMeta(defaultMeta);
      }
    });

    return () => {
      disposed = true;
      unsubStatus();
      detach();
    };
  }

  public async adminSetBentleyCaseFrozen(params: {
    adminShortId: string;
    freeze: boolean;
  }): Promise<{ ok: boolean; meta?: BentleyCaseMeta; error?: string }> {
    const cleanAdmin = normalizeShortId(params.adminShortId);
    if (!this.isShortIdAdmin(cleanAdmin)) {
      return { ok: false, error: 'Faqat Administrator (#6603) Bentley Kaysni muzlata oladi.' };
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }
    const sdk = this.sdk;
    const now = Date.now();
    const ref = sdk.ref(this.db, 'bentleyCase');
    try {
      const snap = await withTimeout(sdk.get(ref), 3500, 'BentleyCase freeze read');
      const curRaw = snap.exists() && snap.val() ? (snap.val() as Partial<BentleyCaseMeta>) : null;
      const cur = computeBentleyCaseState(curRaw, now);
      const nextMeta: BentleyCaseMeta = params.freeze
        ? {
            cycleId: cur.cycleId,
            startedAt: cur.startedAt,
            endsAt: cur.endsAt,
            frozen: true,
            frozenRemainingMs: Math.max(60_000, cur.remainingMs),
            archived: cur.archived,
            archivedReason: cur.archivedReason ?? undefined,
            updatedAt: now,
            updatedBy: cleanAdmin || ADMIN_PLAYER_ID,
          }
        : {
            cycleId: cur.cycleId,
            startedAt: now - Math.max(0, BENTLEY_CASE_DURATION_MS - cur.remainingMs),
            endsAt: now + Math.max(60_000, cur.remainingMs),
            frozen: false,
            frozenRemainingMs: 0,
            archived: cur.archived,
            archivedReason: cur.archivedReason ?? undefined,
            updatedAt: now,
            updatedBy: cleanAdmin || ADMIN_PLAYER_ID,
          };
      await sdk.set(ref, nextMeta);
      return { ok: true, meta: nextMeta };
    } catch {
      return { ok: false, error: 'Bentley Kays holatini o‘zgartirishda xatolik.' };
    }
  }

  public async adminArchiveBentleyCase(params: {
    adminShortId: string;
    reason?: string;
  }): Promise<{ ok: boolean; meta?: BentleyCaseMeta; error?: string }> {
    const cleanAdmin = normalizeShortId(params.adminShortId);
    if (!this.isShortIdAdmin(cleanAdmin)) {
      return { ok: false, error: 'Faqat Administrator (#6603) kaysni arxivga ola oladi.' };
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }
    const sdk = this.sdk;
    const now = Date.now();
    const ref = sdk.ref(this.db, 'bentleyCase');
    try {
      const snap = await withTimeout(sdk.get(ref), 3500, 'BentleyCase archive read');
      const curRaw = snap.exists() && snap.val() ? (snap.val() as Partial<BentleyCaseMeta>) : null;
      const cur = computeBentleyCaseState(curRaw, now);
      const nextMeta: BentleyCaseMeta = {
        cycleId: cur.cycleId,
        startedAt: cur.startedAt,
        endsAt: cur.endsAt,
        frozen: cur.frozen,
        frozenRemainingMs: cur.frozenRemainingMs,
        archived: true,
        archivedReason: params.reason || 'Administrator tomonidan vaqtincha olib tashlandi',
        updatedAt: now,
        updatedBy: cleanAdmin || ADMIN_PLAYER_ID,
      };
      await sdk.set(ref, nextMeta);
      return { ok: true, meta: nextMeta };
    } catch {
      return { ok: false, error: 'Bentley Kaysni arxivlashda xatolik.' };
    }
  }

  public async adminSimulateBentleyCaseExpiry(params: {
    adminShortId: string;
  }): Promise<{ ok: boolean; meta?: BentleyCaseMeta; error?: string }> {
    const cleanAdmin = normalizeShortId(params.adminShortId);
    if (!this.isShortIdAdmin(cleanAdmin)) {
      return { ok: false, error: 'Faqat Administrator (#6603) muddatni tugata oladi.' };
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }
    const sdk = this.sdk;
    const now = Date.now();
    const ref = sdk.ref(this.db, 'bentleyCase');
    try {
      const snap = await withTimeout(sdk.get(ref), 3500, 'BentleyCase expiry read');
      const curRaw = snap.exists() && snap.val() ? (snap.val() as Partial<BentleyCaseMeta>) : null;
      const cur = computeBentleyCaseState(curRaw, now);
      const nextMeta: BentleyCaseMeta = {
        cycleId: cur.cycleId,
        startedAt: now - BENTLEY_CASE_DURATION_MS - 1000,
        endsAt: now - 1000,
        frozen: false,
        frozenRemainingMs: 0,
        archived: true,
        archivedReason: '15 kunlik muddat yakunlandi (Admin test)',
        updatedAt: now,
        updatedBy: cleanAdmin || ADMIN_PLAYER_ID,
      };
      await sdk.set(ref, nextMeta);
      return { ok: true, meta: nextMeta };
    } catch {
      return { ok: false, error: '15 kunlik muddatni tugatishda xatolik.' };
    }
  }

  public async adminRestoreBentleyCase(params: {
    adminShortId: string;
  }): Promise<{ ok: boolean; meta?: BentleyCaseMeta; error?: string }> {
    const cleanAdmin = normalizeShortId(params.adminShortId);
    if (!this.isShortIdAdmin(cleanAdmin)) {
      return { ok: false, error: 'Faqat Administrator (#6603) Bentley Kaysni tiklay oladi.' };
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }
    const sdk = this.sdk;
    const now = Date.now();
    const ref = sdk.ref(this.db, 'bentleyCase');
    try {
      const snap = await withTimeout(sdk.get(ref), 3500, 'BentleyCase restore read');
      const curRaw = snap.exists() && snap.val() ? (snap.val() as Partial<BentleyCaseMeta>) : null;
      const cur = computeBentleyCaseState(curRaw, now);
      const nextCycle = snap.exists() ? cur.cycleId + 1 : 1;
      const nextMeta: BentleyCaseMeta = {
        cycleId: nextCycle,
        startedAt: now,
        endsAt: now + BENTLEY_CASE_DURATION_MS,
        frozen: false,
        frozenRemainingMs: 0,
        archived: false,
        archivedReason: '',
        updatedAt: now,
        updatedBy: cleanAdmin || ADMIN_PLAYER_ID,
      };
      await sdk.set(ref, nextMeta);
      return { ok: true, meta: nextMeta };
    } catch {
      return { ok: false, error: 'Bentley Kaysni qayta faollashtirishda xatolik.' };
    }
  }

  public subscribeSnowyGiftMeta(onMeta: (meta: SnowyGiftMeta) => void): () => void {
    const now = Date.now();
    const defaultMeta: SnowyGiftMeta = {
      roundId: 1,
      status: 'open',
      currentHp: SNOWY_GIFT_MAX_HP,
      maxHp: SNOWY_GIFT_MAX_HP,
      openedAt: now,
      closedAt: 0,
      nextOpenAt: 0,
      broadcastMessage: null,
    };
    let activeUnsub: (() => void) | null = null;
    let disposed = false;
    let inFlightMetaTx = false;

    const attach = () => {
      if (disposed || activeUnsub || !this.sdk || !this.db) return;
      const sdk = this.sdk;
      const ref = sdk.ref(this.db, 'snowyGiftMeta');
      activeUnsub = sdk.onValue(
        ref,
        (snap) => {
          if (disposed) return;
          if (!snap.exists() || !snap.val() || typeof snap.val() !== 'object') {
            if (!inFlightMetaTx) {
              inFlightMetaTx = true;
              void sdk
                .runTransaction(ref, (cur) => {
                  if (cur && typeof cur === 'object') return cur;
                  return defaultMeta;
                })
                .finally(() => {
                  inFlightMetaTx = false;
                });
            }
            onMeta(defaultMeta);
            return;
          }
          const raw = snap.val() as Partial<SnowyGiftMeta>;
          const tNow = Date.now();
          if (raw.status === 'closed' && typeof raw.nextOpenAt === 'number' && raw.nextOpenAt > 0 && tNow >= raw.nextOpenAt) {
            const nextRoundId = (typeof raw.roundId === 'number' ? raw.roundId : 1) + 1;
            const reopened: SnowyGiftMeta = {
              roundId: nextRoundId,
              status: 'open',
              currentHp: SNOWY_GIFT_MAX_HP,
              maxHp: SNOWY_GIFT_MAX_HP,
              openedAt: tNow,
              closedAt: 0,
              nextOpenAt: 0,
              broadcastMessage: null,
            };
            if (!inFlightMetaTx) {
              inFlightMetaTx = true;
              void sdk
                .runTransaction(ref, (cur) => {
                  const curObj = (cur && typeof cur === 'object' ? cur : null) as Partial<SnowyGiftMeta> | null;
                  if (
                    !curObj ||
                    curObj.status !== 'closed' ||
                    typeof curObj.nextOpenAt !== 'number' ||
                    curObj.nextOpenAt <= 0 ||
                    Date.now() < curObj.nextOpenAt
                  ) {
                    return undefined;
                  }
                  const curRound = typeof curObj.roundId === 'number' ? curObj.roundId : 1;
                  return {
                    roundId: curRound + 1,
                    status: 'open',
                    currentHp: SNOWY_GIFT_MAX_HP,
                    maxHp: SNOWY_GIFT_MAX_HP,
                    openedAt: Date.now(),
                    closedAt: 0,
                    nextOpenAt: 0,
                    broadcastMessage: null,
                  };
                })
                .finally(() => {
                  inFlightMetaTx = false;
                });
            }
            onMeta(reopened);
            return;
          }
          onMeta({
            roundId: typeof raw.roundId === 'number' ? raw.roundId : 1,
            status: raw.status === 'closed' ? 'closed' : 'open',
            currentHp:
              typeof raw.currentHp === 'number' && Number.isFinite(raw.currentHp)
                ? Math.max(0, Math.floor(raw.currentHp))
                : SNOWY_GIFT_MAX_HP,
            maxHp: typeof raw.maxHp === 'number' && raw.maxHp > 0 ? raw.maxHp : SNOWY_GIFT_MAX_HP,
            openedAt: typeof raw.openedAt === 'number' ? raw.openedAt : now,
            closedAt: typeof raw.closedAt === 'number' ? raw.closedAt : 0,
            nextOpenAt: typeof raw.nextOpenAt === 'number' ? raw.nextOpenAt : 0,
            winnerUid: raw.winnerUid ?? null,
            winnerNickname: raw.winnerNickname ?? null,
            winnerShortId: raw.winnerShortId ?? null,
            finishedAt: typeof raw.finishedAt === 'number' ? raw.finishedAt : undefined,
            broadcastMessage: typeof raw.broadcastMessage === 'string' ? raw.broadcastMessage : null,
          });
        },
        () => {
          if (!disposed) onMeta(defaultMeta);
        }
      );
    };

    const detach = () => {
      if (activeUnsub) {
        activeUnsub();
        activeUnsub = null;
      }
    };

    const unsubStatus = this.onStatusChange((st) => {
      if (disposed) return;
      if (st === 'connected') attach();
      else {
        detach();
        onMeta(defaultMeta);
      }
    });

    return () => {
      disposed = true;
      unsubStatus();
      detach();
    };
  }

  public subscribeSnowyGiftDamages(
    roundId: number,
    onList: (entries: SnowyGiftDamageEntry[]) => void
  ): () => void {
    if (!this.sdk || !this.db || !roundId) {
      onList([]);
      return () => {};
    }
    const sdk = this.sdk;
    const ref = sdk.ref(this.db, `snowyGiftDamage/${roundId}`);
    return sdk.onValue(
      ref,
      (snap) => {
        if (!snap.exists() || !snap.val() || typeof snap.val() !== 'object') {
          onList([]);
          return;
        }
        const map = snap.val() as Record<string, Partial<SnowyGiftDamageEntry>>;
        const list: SnowyGiftDamageEntry[] = Object.values(map)
          .filter((e): e is SnowyGiftDamageEntry => Boolean(e && e.uid && typeof e.damage === 'number'))
          .sort((a, b) => b.damage - a.damage);
        onList(list);
      },
      () => onList([])
    );
  }

  public async dealSnowyGiftDamage(params: {
    roundId: number;
    damageDelta: number;
    playerShortId: string;
    playerNickname: string;
  }): Promise<{
    remainingHp: number;
    personalDamage: number;
    finishedSummary?: SnowyGiftVictorySummary;
  } | null> {
    if (!this.sdk || !this.db || this.status !== 'connected' || !this.isBrowserOnline()) return null;
    if (params.damageDelta <= 0) return null;
    const sdk = this.sdk;
    const now = Date.now();
    const metaRef = sdk.ref(this.db, 'snowyGiftMeta');
    const dmgRef = sdk.ref(this.db, `snowyGiftDamage/${params.roundId}/${this.uid}`);

    try {
      const cleanNick = sanitizeNickname(params.playerNickname) || `O‘yinchi-${params.playerShortId}`;
      const delta = Math.max(1, Math.round(params.damageDelta));
      const nextOpenAt = now + SNOWY_GIFT_COOLDOWN_MS;
      const broadcastMessage = `SNOWY GIFT YORILDI! ${cleanNick} (#${params.playerShortId}) so'nggi zarbani berdi! Sovrinlar tarqatildi — keyingi ochilish 1 soatdan keyin!`;

      let didThisClientClose = false;
      let resultingHp = 0;

      const metaTx = await withTimeout(
        sdk.runTransaction(metaRef, (cur) => {
          didThisClientClose = false;
          if (!cur || typeof cur !== 'object') return undefined;
          const metaCur = cur as Partial<SnowyGiftMeta>;
          if (metaCur.status !== 'open' || (metaCur.roundId ?? 1) !== params.roundId) {
            return undefined;
          }
          const curHp = typeof metaCur.currentHp === 'number' ? metaCur.currentHp : SNOWY_GIFT_MAX_HP;
          if (curHp <= 0) {
            return undefined;
          }
          const nextHp = Math.max(0, Math.round(curHp - delta));
          resultingHp = nextHp;
          if (nextHp > 0) {
            return {
              ...metaCur,
              currentHp: nextHp,
            };
          }
          didThisClientClose = true;
          return {
            ...metaCur,
            status: 'closed',
            currentHp: 0,
            closedAt: now,
            nextOpenAt,
            winnerUid: this.uid,
            winnerNickname: cleanNick,
            winnerShortId: params.playerShortId,
            finishedAt: now,
            broadcastMessage,
          };
        }),
        4000,
        'Snowy gift HP transaction'
      );

      if (!metaTx.committed) {
        return { remainingHp: 0, personalDamage: 0 };
      }

      // Atomically accumulate this player's damage so rapid/concurrent hits never lose updates
      let nextSelfDamage = delta;
      await withTimeout(
        sdk.runTransaction(dmgRef, (cur) => {
          const prevObj = (cur && typeof cur === 'object' ? cur : null) as Partial<SnowyGiftDamageEntry> | null;
          const prevDmg = typeof prevObj?.damage === 'number' && Number.isFinite(prevObj.damage) ? prevObj.damage : 0;
          nextSelfDamage = Math.round(prevDmg + delta);
          return {
            uid: this.uid,
            shortId: params.playerShortId,
            nickname: cleanNick,
            damage: nextSelfDamage,
            updatedAt: now,
          };
        }),
        3500,
        'Snowy gift dmg transaction'
      );

      if (!didThisClientClose || resultingHp > 0) {
        return { remainingHp: resultingHp, personalDamage: nextSelfDamage };
      }

      // Only the single client whose atomic transaction transitioned status open -> closed distributes rewards
      const allDmgSnap = await withTimeout(
        sdk.get(sdk.ref(this.db, `snowyGiftDamage/${params.roundId}`)),
        4000,
        'All gift damages'
      );
      const rawAll = allDmgSnap.exists() && allDmgSnap.val() ? (allDmgSnap.val() as Record<string, SnowyGiftDamageEntry>) : {};
      const entries = Object.values(rawAll).sort((a, b) => b.damage - a.damage);
      const allocations = computeSnowyGiftRewards(entries, this.uid);

      const rewardOps: Promise<unknown>[] = [];
      const localAllocation = allocations.find((a) => a.uid === this.uid) ?? null;
      for (const alloc of allocations) {
        if (!isValidRealAuthUid(alloc.uid)) continue;
        rewardOps.push(
          (async () => {
            let nextTon = alloc.rewardTon;
            let nextRp = alloc.rewardRp;
            let nextWins = 1;
            let isZav = false;
            await sdk.runTransaction(sdk.ref(this.db!, `users/${alloc.uid}`), (cur) => {
              const userObj = (cur && typeof cur === 'object' ? cur : {}) as Partial<SavedProgress>;
              const curTon = typeof userObj.totalTon === 'number' && Number.isFinite(userObj.totalTon) ? userObj.totalTon : 0;
              const curRp = typeof userObj.rankPoints === 'number' && Number.isFinite(userObj.rankPoints) ? userObj.rankPoints : 0;
              const curWins = typeof userObj.realWins === 'number' && Number.isFinite(userObj.realWins) ? userObj.realWins : 0;
              isZav = Boolean(userObj.isZavoyevatel);
              nextTon = curTon + alloc.rewardTon;
              nextRp = curRp + alloc.rewardRp;
              nextWins = curWins + 1;
              return {
                ...userObj,
                totalTon: nextTon,
                rankPoints: nextRp,
                realWins: nextWins,
                adminEconomyUpdatedAt: now,
                updatedAt: now,
              };
            });
            const rankInfo = getRankForPoints(nextRp, isZav);
            await Promise.all([
              sdk.update(sdk.ref(this.db!, `leaderboard/${alloc.uid}`), {
                totalTon: nextTon,
                rankPoints: nextRp,
                realWins: nextWins,
                rankName: rankInfo.shortName,
                rankTier: rankInfo.current.tier,
                updatedAt: now,
              }),
              this.pushNotification(alloc.uid, {
                kind: 'snowy_gift_reward',
                amountTon: alloc.rewardTon,
                resultTon: nextTon,
                newRankPoints: nextRp,
                newRankName: rankInfo.shortName,
                fromUid: this.uid,
                fromNickname: cleanNick,
                fromPlayerId: params.playerShortId,
                fromAdmin: false,
                message: `SNOWY GIFT YORILDI! Sovrin: +${alloc.rewardTon.toLocaleString('en-US')} TON va +${alloc.rewardRp} RP!`,
                createdAt: now,
              }),
            ]);
          })()
        );
      }
      await Promise.all(rewardOps);

      return {
        remainingHp: 0,
        personalDamage: nextSelfDamage,
        finishedSummary: {
          roundId: params.roundId,
          winnerNickname: cleanNick,
          winnerShortId: params.playerShortId,
          personalDamage: nextSelfDamage,
          isFinalBlow: true,
          topRank: localAllocation?.topRank ?? 1,
          rewardTon: localAllocation?.rewardTon ?? 0,
          rewardRp: localAllocation?.rewardRp ?? 0,
          topDamageers: entries.slice(0, 5),
          nextOpenAt,
          broadcastMessage,
        },
      };
    } catch {
      return null;
    }
  }

  public async adminControlSnowyGift(params: {
    adminProgress: SavedProgress;
    action: 'open' | 'close';
  }): Promise<{ ok: boolean; error?: string }> {
    const adminId = normalizeShortId(params.adminProgress.playerId ?? params.adminProgress.shortId);
    if (!this.isShortIdAdmin(adminId)) {
      return { ok: false, error: 'Faqat Administrator (#6603) boshqara oladi.' };
    }
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }
    const sdk = this.sdk;
    const now = Date.now();
    const metaRef = sdk.ref(this.db, 'snowyGiftMeta');
    try {
      const snap = await withTimeout(sdk.get(metaRef), 3500, 'Snowy meta read');
      const cur = snap.exists() ? (snap.val() as Partial<SnowyGiftMeta>) : null;
      const nextRound = (typeof cur?.roundId === 'number' ? cur.roundId : 1) + (params.action === 'open' ? 1 : 0);
      if (params.action === 'open') {
        await sdk.set(metaRef, {
          roundId: nextRound,
          status: 'open',
          currentHp: SNOWY_GIFT_MAX_HP,
          maxHp: SNOWY_GIFT_MAX_HP,
          openedAt: now,
          closedAt: 0,
          nextOpenAt: 0,
          broadcastMessage: 'Administrator tomonidan SNOWY GIFT qayta ochildi (5,000,000 HP)!',
        });
      } else {
        await sdk.update(metaRef, {
          status: 'closed',
          closedAt: now,
          nextOpenAt: now + SNOWY_GIFT_COOLDOWN_MS,
          broadcastMessage: 'Administrator tomonidan SNOWY GIFT 1 soatga yopildi.',
        });
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Snowy Gift holatini o‘zgartirishda xatolik.' };
    }
  }

  // -------------------- SNOWY GIFT SHARED MULTIPLAYER ARENA --------------------

  public async joinSnowyGiftRoom(player: SnowyGiftRoomPlayerSync): Promise<void> {
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db || !isValidRealAuthUid(this.uid) || this.isBanned) {
      return;
    }
    const sdk = this.sdk;
    const playerRef = sdk.ref(this.db, `snowyGiftRoom/players/${this.uid}`);
    const payload: SnowyGiftRoomPlayerSync = {
      ...player,
      uid: this.uid,
      updatedAt: Date.now(),
    };
    try {
      await withTimeout(sdk.set(playerRef, payload), 4000, 'Join snowy gift room');
      try {
        await sdk.onDisconnect(playerRef).remove();
      } catch {
        // ignore onDisconnect errors
      }
    } catch {
      // ignore non-fatal join error
    }
  }

  public pushSnowyGiftPlayerState(player: SnowyGiftRoomPlayerSync): void {
    if (
      !this.sdk ||
      !this.db ||
      this.status !== 'connected' ||
      !this.isBrowserOnline() ||
      !isValidRealAuthUid(this.uid) ||
      this.isBanned
    ) {
      return;
    }
    try {
      const payload: SnowyGiftRoomPlayerSync = {
        ...player,
        uid: this.uid,
        updatedAt: Date.now(),
      };
      void this.sdk.set(this.sdk.ref(this.db, `snowyGiftRoom/players/${this.uid}`), payload);
    } catch {
      // ignore
    }
  }

  public subscribeSnowyGiftPlayers(
    onPlayers: (players: SnowyGiftRoomPlayerSync[]) => void
  ): () => void {
    let activeUnsub: (() => void) | null = null;
    let disposed = false;
    let latestRaw: Record<string, Partial<SnowyGiftRoomPlayerSync> | null> = {};

    const emitFiltered = () => {
      if (disposed) return;
      const now = Date.now();
      const active = filterActiveSnowyGiftPlayers(latestRaw, this.uid, this.bannedMapCache, now, 15_000, 24);
      onPlayers(active);

      if (this.sdk && this.db && this.status === 'connected' && this.isBrowserOnline()) {
        for (const [key, item] of Object.entries(latestRaw)) {
          if (!item || typeof item !== 'object') continue;
          const uid = typeof item.uid === 'string' && item.uid.trim() ? item.uid.trim() : key;
          if (!uid || uid === this.uid) continue;
          const ts = typeof item.updatedAt === 'number' ? item.updatedAt : 0;
          if (!isValidRealAuthUid(uid) || (ts > 0 && now - ts > 30_000)) {
            void this.sdk.remove(this.sdk.ref(this.db, `snowyGiftRoom/players/${key}`)).catch(() => {});
          }
        }
      }
    };

    const attach = () => {
      if (disposed || activeUnsub || !this.sdk || !this.db) return;
      const sdk = this.sdk;
      const roomPlayersRef = sdk.ref(this.db, 'snowyGiftRoom/players');
      activeUnsub = sdk.onValue(
        roomPlayersRef,
        (snap) => {
          if (disposed) return;
          latestRaw =
            snap.exists() && snap.val() && typeof snap.val() === 'object'
              ? (snap.val() as Record<string, Partial<SnowyGiftRoomPlayerSync> | null>)
              : {};
          emitFiltered();
        },
        () => {
          if (!disposed) {
            latestRaw = {};
            onPlayers([]);
          }
        }
      );
    };

    const detach = () => {
      if (activeUnsub) {
        activeUnsub();
        activeUnsub = null;
      }
    };

    const sweepTimer = window.setInterval(() => {
      emitFiltered();
    }, 4000);

    const unsubStatus = this.onStatusChange((st) => {
      if (disposed) return;
      if (st === 'connected') attach();
      else {
        detach();
        latestRaw = {};
        onPlayers([]);
      }
    });

    return () => {
      disposed = true;
      window.clearInterval(sweepTimer);
      unsubStatus();
      detach();
    };
  }

  public async leaveSnowyGiftRoom(): Promise<void> {
    if (!this.sdk || !this.db || !isValidRealAuthUid(this.uid) || !this.isBrowserOnline()) return;
    try {
      await this.sdk.remove(this.sdk.ref(this.db, `snowyGiftRoom/players/${this.uid}`));
    } catch {
      // ignore
    }
  }

  // -------------------- ATOMIC CASHBACK UPGRADES, DAILY REWARDS & PROMO CODES --------------------

  public async commitAtomicUpgradeCashback(params: {
    savedProgress: SavedProgress;
    currency: 'TON' | 'UC';
    preBalance: number;
    postBalance: number;
  }): Promise<void> {
    this.cancelPendingSync();
    this.lastSyncedProgress = params.savedProgress;
    if (this.isBanned || !isValidRealAuthUid(this.uid)) return;
    if (!this.isBrowserOnline() || !this.sdk || !this.db || this.status !== 'connected') {
      this.hasPendingCloudWrite = true;
      return;
    }

    const sdk = this.sdk;
    const now = Date.now();
    const rawId = normalizeShortId(params.savedProgress.playerId || params.savedProgress.shortId);
    const resolvedPlayerId = isValidShortPlayerId(rawId) ? rawId : deriveShortPlayerId(this.uid);
    const normKopus = normalizeKopusProgress(params.savedProgress.kopus);
    const normVehicles = normalizeVehicleProgress(params.savedProgress.vehicles);
    const vehicleStats = getVehicleStats(normVehicles);
    const userRef = sdk.ref(this.db, `users/${this.uid}`);

    try {
      const txRes = await withTimeout(
        sdk.runTransaction(userRef, (cur) => {
          const base =
            cur && typeof cur === 'object'
              ? { ...params.savedProgress, ...(cur as Record<string, unknown>) }
              : { ...params.savedProgress };
          const curTon =
            typeof (base as Record<string, unknown>).totalTon === 'number'
              ? Math.max(0, Math.floor((base as Record<string, unknown>).totalTon as number))
              : params.savedProgress.totalTon;
          const curUc =
            typeof (base as Record<string, unknown>).uc === 'number'
              ? Math.max(0, Math.floor((base as Record<string, unknown>).uc as number))
              : Math.max(0, Math.floor(params.savedProgress.uc ?? 0));

          const serverBal = params.currency === 'TON' ? curTon : curUc;
          const concurrentBonus = cur ? Math.max(0, serverBal - params.preBalance) : 0;
          const nextBal = Math.max(0, params.postBalance + concurrentBonus);

          return {
            ...base,
            playerId: resolvedPlayerId,
            shortId: resolvedPlayerId,
            totalTon: params.currency === 'TON' ? nextBal : curTon,
            uc: params.currency === 'UC' ? nextBal : curUc,
            kopus: normKopus,
            vehicles: normVehicles,
            permanentUpgrades: { ...params.savedProgress.permanentUpgrades },
            dailyRewards: normalizeDailyRewards(params.savedProgress.dailyRewards),
            redeemedCodes: normalizeRedeemedCodes(params.savedProgress.redeemedCodes),
            updatedAt: now,
          };
        }),
        6000,
        'Upgrade cashback tx'
      );

      if (txRes.committed && txRes.snapshot?.val()) {
        const finalVal = txRes.snapshot.val() as SavedProgress;
        const safeTon = Math.max(0, Math.floor(finalVal.totalTon ?? params.savedProgress.totalTon));
        const safeUc = Math.max(0, Math.floor(finalVal.uc ?? params.savedProgress.uc ?? 0));
        await Promise.all([
          sdk.update(sdk.ref(this.db, `leaderboard/${this.uid}`), {
            totalTon: safeTon,
            uc: safeUc,
            kopus: normKopus,
            equippedVehicle: vehicleStats.def?.id ?? null,
            vehicleLevel: vehicleStats.level,
            updatedAt: now,
          }),
          sdk.update(sdk.ref(this.db, `playerIds/${resolvedPlayerId}`), {
            totalTon: safeTon,
            uc: safeUc,
            kopus: normKopus,
            equippedVehicle: vehicleStats.def?.id ?? null,
            vehicleLevel: vehicleStats.level,
            updatedAt: now,
          }),
        ]);
      }
      this.hasPendingCloudWrite = false;
    } catch {
      this.hasPendingCloudWrite = true;
    }
  }

  public async commitDailyRewardClaim(params: {
    claimedProgress: SavedProgress;
    currency: 'TON' | 'UC';
    amount: number;
  }): Promise<void> {
    this.cancelPendingSync();
    this.lastSyncedProgress = params.claimedProgress;
    if (this.isBanned || !isValidRealAuthUid(this.uid)) return;
    if (!this.isBrowserOnline() || !this.sdk || !this.db || this.status !== 'connected') {
      this.hasPendingCloudWrite = true;
      return;
    }

    const sdk = this.sdk;
    const now = Date.now();
    const rawId = normalizeShortId(params.claimedProgress.playerId || params.claimedProgress.shortId);
    const resolvedPlayerId = isValidShortPlayerId(rawId) ? rawId : deriveShortPlayerId(this.uid);
    const normDaily = normalizeDailyRewards(params.claimedProgress.dailyRewards);
    const userRef = sdk.ref(this.db, `users/${this.uid}`);

    try {
      const txRes = await withTimeout(
        sdk.runTransaction(userRef, (cur) => {
          const base =
            cur && typeof cur === 'object'
              ? { ...params.claimedProgress, ...(cur as Record<string, unknown>) }
              : { ...params.claimedProgress };
          const curTon =
            typeof (base as Record<string, unknown>).totalTon === 'number'
              ? Math.max(0, Math.floor((base as Record<string, unknown>).totalTon as number))
              : params.claimedProgress.totalTon;
          const curUc =
            typeof (base as Record<string, unknown>).uc === 'number'
              ? Math.max(0, Math.floor((base as Record<string, unknown>).uc as number))
              : Math.max(0, Math.floor(params.claimedProgress.uc ?? 0));

          const alreadyWritten =
            Boolean(cur) &&
            typeof (base as Record<string, unknown>).dailyRewards === 'object' &&
            normalizeDailyRewards(
              (base as Record<string, unknown>).dailyRewards as SavedProgress['dailyRewards']
            ).lastClaimAt === normDaily.lastClaimAt;

          const nextTon =
            alreadyWritten || params.currency !== 'TON'
              ? curTon
              : cur
              ? curTon + params.amount
              : params.claimedProgress.totalTon;
          const nextUc =
            alreadyWritten || params.currency !== 'UC'
              ? curUc
              : cur
              ? curUc + params.amount
              : Math.max(0, Math.floor(params.claimedProgress.uc ?? 0));

          return {
            ...base,
            playerId: resolvedPlayerId,
            shortId: resolvedPlayerId,
            totalTon: nextTon,
            uc: nextUc,
            dailyRewards: normDaily,
            updatedAt: now,
          };
        }),
        6000,
        'Daily reward tx'
      );

      if (txRes.committed && txRes.snapshot?.val()) {
        const finalVal = txRes.snapshot.val() as SavedProgress;
        const safeTon = Math.max(0, Math.floor(finalVal.totalTon ?? params.claimedProgress.totalTon));
        const safeUc = Math.max(0, Math.floor(finalVal.uc ?? params.claimedProgress.uc ?? 0));
        await Promise.all([
          sdk.update(sdk.ref(this.db, `leaderboard/${this.uid}`), {
            totalTon: safeTon,
            uc: safeUc,
            updatedAt: now,
          }),
          sdk.update(sdk.ref(this.db, `playerIds/${resolvedPlayerId}`), {
            totalTon: safeTon,
            uc: safeUc,
            updatedAt: now,
          }),
        ]);
      }
      this.hasPendingCloudWrite = false;
    } catch {
      this.hasPendingCloudWrite = true;
    }
  }

  public subscribePromoCodes(onList: (codes: PromoCodeDef[]) => void): () => void {
    let activeUnsub: (() => void) | null = null;
    let disposed = false;

    const attach = () => {
      if (disposed || activeUnsub || !this.sdk || !this.db) return;
      const sdk = this.sdk;
      const rootRef = sdk.ref(this.db, 'promoCodes');
      activeUnsub = sdk.onValue(
        rootRef,
        (snap) => {
          if (disposed) return;
          if (!snap.exists() || !snap.val() || typeof snap.val() !== 'object') {
            onList([]);
            return;
          }
          const map = snap.val() as Record<string, Partial<PromoCodeDef> | null>;
          const list: PromoCodeDef[] = [];
          for (const [key, item] of Object.entries(map)) {
            if (!item || typeof item !== 'object') continue;
            const code = normalizePromoCodeString(item.code ?? key);
            if (!code) continue;
            list.push({
              code,
              rewardTon: Math.max(0, Math.floor(item.rewardTon ?? 0)),
              rewardUc: Math.max(0, Math.floor(item.rewardUc ?? 0)),
              rewardKopusId: item.rewardKopusId ?? null,
              rewardVehicleBonus: item.rewardVehicleBonus ?? null,
              maxUses: item.unlimitedUses ? 0 : Math.max(1, Math.floor(item.maxUses ?? 1)),
              unlimitedUses: Boolean(item.unlimitedUses),
              usedCount: Math.max(0, Math.floor(item.usedCount ?? 0)),
              active: item.active !== false,
              createdAt: typeof item.createdAt === 'number' ? item.createdAt : 0,
              createdBy: typeof item.createdBy === 'string' ? item.createdBy : ADMIN_PLAYER_ID,
              expiresAt:
                typeof item.expiresAt === 'number' && item.expiresAt > 0
                  ? Math.floor(item.expiresAt)
                  : null,
              redeemedBy:
                item.redeemedBy && typeof item.redeemedBy === 'object'
                  ? (item.redeemedBy as Record<string, number>)
                  : undefined,
            });
          }
          list.sort((a, b) => b.createdAt - a.createdAt);
          onList(list);
        },
        () => {
          if (!disposed) onList([]);
        }
      );
    };

    const detach = () => {
      if (activeUnsub) {
        activeUnsub();
        activeUnsub = null;
      }
    };

    const unsubStatus = this.onStatusChange((st) => {
      if (disposed) return;
      if (st === 'connected') attach();
      else {
        detach();
        onList([]);
      }
    });

    return () => {
      disposed = true;
      unsubStatus();
      detach();
    };
  }

  public async adminCreatePromoCode(params: {
    adminShortId: string;
    code: string;
    rewardTon: number;
    rewardUc: number;
    rewardKopusId: KopusId | null;
    rewardVehicleBonus: PromoVehicleBonusId | null;
    maxUses: number;
    unlimitedUses?: boolean;
    durationMs: number | null;
    active?: boolean;
  }): Promise<{ ok: boolean; promo?: PromoCodeDef; error?: string }> {
    const cleanAdmin = normalizeShortId(params.adminShortId);
    if (!this.isShortIdAdmin(cleanAdmin)) {
      return { ok: false, error: 'Faqat Administrator (#6603) promo kod yarata oladi.' };
    }
    const unlimitedUses = Boolean(params.unlimitedUses);
    const validation = validatePromoCodeForBuild({
      code: params.code,
      rewardTon: params.rewardTon,
      rewardUc: params.rewardUc,
      rewardKopusId: params.rewardKopusId,
      rewardVehicleBonus: params.rewardVehicleBonus,
      maxUses: params.maxUses,
      unlimitedUses,
    });
    if (!validation.ok) {
      return { ok: false, error: validation.error };
    }

    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Promo kod yaratish uchun internet va Firebase ulanishi zarur.' };
    }

    const sdk = this.sdk;
    const now = Date.now();
    const promoRef = sdk.ref(this.db, `promoCodes/${validation.cleanCode}`);
    try {
      const existing = await withTimeout(sdk.get(promoRef), 4000, 'Promo check');
      if (existing.exists()) {
        return {
          ok: false,
          error: `"${validation.cleanCode}" nomli promo kod allaqachon mavjud. Boshqa nom kiriting.`,
        };
      }
      const promo: PromoCodeDef = {
        code: validation.cleanCode,
        rewardTon: Math.max(0, Math.floor(params.rewardTon || 0)),
        rewardUc: Math.max(0, Math.floor(params.rewardUc || 0)),
        rewardKopusId: params.rewardKopusId,
        rewardVehicleBonus: params.rewardVehicleBonus,
        maxUses: unlimitedUses ? 0 : Math.max(1, Math.floor(params.maxUses || 1)),
        unlimitedUses,
        usedCount: 0,
        active: params.active !== false,
        createdAt: now,
        createdBy: cleanAdmin || ADMIN_PLAYER_ID,
        expiresAt:
          typeof params.durationMs === 'number' && params.durationMs > 0
            ? now + params.durationMs
            : null,
      };
      await withTimeout(sdk.set(promoRef, promo), 5000, 'Promo save');
      return { ok: true, promo };
    } catch {
      return { ok: false, error: 'Promo kodni saqlashda xatolik yuz berdi.' };
    }
  }

  public async adminTogglePromoCode(params: {
    adminShortId: string;
    code: string;
    active: boolean;
  }): Promise<{ ok: boolean; error?: string }> {
    if (!this.isShortIdAdmin(params.adminShortId)) {
      return { ok: false, error: 'Faqat Administrator (#6603) boshqara oladi.' };
    }
    const cleanCode = normalizePromoCodeString(params.code);
    if (!cleanCode) return { ok: false, error: 'Noto‘g‘ri promo kod.' };
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }
    try {
      await this.sdk.update(this.sdk.ref(this.db, `promoCodes/${cleanCode}`), {
        active: params.active,
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Promo kod holatini o‘zgartirib bo‘lmadi.' };
    }
  }

  public async adminDeletePromoCode(params: {
    adminShortId: string;
    code: string;
  }): Promise<{ ok: boolean; error?: string }> {
    if (!this.isShortIdAdmin(params.adminShortId)) {
      return { ok: false, error: 'Faqat Administrator (#6603) o‘chira oladi.' };
    }
    const cleanCode = normalizePromoCodeString(params.code);
    if (!cleanCode) return { ok: false, error: 'Noto‘g‘ri promo kod.' };
    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db) {
      return { ok: false, error: 'Internet va Firebase ulanishi zarur.' };
    }
    try {
      await this.sdk.remove(this.sdk.ref(this.db, `promoCodes/${cleanCode}`));
      return { ok: true };
    } catch {
      return { ok: false, error: 'Promo kodni o‘chirishda xatolik.' };
    }
  }

  public async redeemPromoCode(params: {
    rawCode: string;
    progress: SavedProgress;
    activeCycleId?: number;
  }): Promise<{
    ok: boolean;
    nextProgress?: SavedProgress;
    rewardTon?: number;
    rewardUc?: number;
    grantedKopusName?: string | null;
    grantedVehicleLabel?: string | null;
    code?: string;
    error?: string;
  }> {
    if (this.isBanned) {
      return { ok: false, error: 'Bloklangan hisob promo kod faollashtira olmaydi.' };
    }
    const cleanCode = normalizePromoCodeString(params.rawCode);
    if (cleanCode.length < 3) {
      return { ok: false, error: 'Promo kod kamida 3 ta belgidan iborat bo‘lishi kerak.' };
    }
    const alreadyLocal = normalizeRedeemedCodes(params.progress.redeemedCodes);
    if (alreadyLocal[cleanCode]) {
      return { ok: false, error: 'Siz bu promo koddan allaqachon foydalangansiz.' };
    }

    const ready = await this.ensureOnlineForCoop();
    if (!ready || !this.sdk || !this.db || !isValidRealAuthUid(this.uid)) {
      return {
        ok: false,
        error: 'Promo kodni tekshirish uchun internet va Firebase ulanishi zarur.',
      };
    }

    const sdk = this.sdk;
    const now = Date.now();
    const promoRef = sdk.ref(this.db, `promoCodes/${cleanCode}`);

    try {
      const initialSnap = await withTimeout(sdk.get(promoRef), 5000, 'Promo read');
      if (!initialSnap.exists() || !initialSnap.val()) {
        return { ok: false, error: `"${cleanCode}" promo kodi topilmadi.` };
      }

      const preRaw = initialSnap.val() as Partial<PromoCodeDef>;
      const preUnlimited = Boolean(preRaw.unlimitedUses);
      const preCheck = applyPromoCodeRewardsToProgress({
        promo: {
          code: cleanCode,
          rewardTon: Math.max(0, Math.floor(preRaw.rewardTon ?? 0)),
          rewardUc: Math.max(0, Math.floor(preRaw.rewardUc ?? 0)),
          rewardKopusId: preRaw.rewardKopusId ?? null,
          rewardVehicleBonus: preRaw.rewardVehicleBonus ?? null,
          maxUses: preUnlimited ? 0 : Math.max(1, Math.floor(preRaw.maxUses ?? 1)),
          unlimitedUses: preUnlimited,
          usedCount: Math.max(0, Math.floor(preRaw.usedCount ?? 0)),
          active: preRaw.active !== false,
          createdAt: typeof preRaw.createdAt === 'number' ? preRaw.createdAt : 0,
          createdBy: typeof preRaw.createdBy === 'string' ? preRaw.createdBy : ADMIN_PLAYER_ID,
          expiresAt: typeof preRaw.expiresAt === 'number' ? preRaw.expiresAt : null,
          redeemedBy: preRaw.redeemedBy,
        },
        progress: params.progress,
        uid: this.uid,
        activeCycleId: params.activeCycleId,
        nowMs: now,
      });

      if (!preCheck.ok) {
        return { ok: false, error: preCheck.error };
      }

      let abortReason: string | null = null;
      const txResult = await withTimeout(
        sdk.runTransaction(promoRef, (cur) => {
          if (cur === null) {
            // Returning null avoids premature abort on optimistic cache miss until server syncs
            return cur;
          }
          if (typeof cur !== 'object') {
            abortReason = 'Promo kod topilmadi.';
            return undefined;
          }
          const raw = cur as Partial<PromoCodeDef>;
          const active = raw.active !== false;
          const unlimitedUses = Boolean(raw.unlimitedUses);
          const usedCount = Math.max(0, Math.floor(raw.usedCount ?? 0));
          const maxUses = unlimitedUses ? 0 : Math.max(1, Math.floor(raw.maxUses ?? 1));
          const expiresAt = typeof raw.expiresAt === 'number' ? raw.expiresAt : null;
          const redeemedMap =
            raw.redeemedBy && typeof raw.redeemedBy === 'object'
              ? { ...(raw.redeemedBy as Record<string, number>) }
              : {};

          if (!active) {
            abortReason = 'Bu promo kod hozircha pauza qilingan (faol emas).';
            return undefined;
          }
          if (expiresAt && expiresAt > 0 && now >= expiresAt) {
            abortReason = 'Bu promo kodning amal qilish muddati tugagan.';
            return undefined;
          }
          if (redeemedMap[this.uid]) {
            abortReason = 'Siz bu promo koddan allaqachon foydalangansiz.';
            return undefined;
          }
          if (!unlimitedUses && usedCount >= maxUses) {
            abortReason = 'Bu promo kodning maksimal foydalanish limiti tugagan.';
            return undefined;
          }

          redeemedMap[this.uid] = now;
          return {
            ...raw,
            code: cleanCode,
            usedCount: usedCount + 1,
            redeemedBy: redeemedMap,
          };
        }),
        6000,
        'Promo redeem tx'
      );

      if (!txResult.committed || !txResult.snapshot?.val()) {
        return { ok: false, error: abortReason ?? 'Promo kodni faollashtirib bo‘lmadi.' };
      }

      const committedRaw = txResult.snapshot.val() as Partial<PromoCodeDef>;
      const committedUnlimited = Boolean(committedRaw.unlimitedUses);
      const committedPromo: PromoCodeDef = {
        code: cleanCode,
        rewardTon: Math.max(0, Math.floor(committedRaw.rewardTon ?? 0)),
        rewardUc: Math.max(0, Math.floor(committedRaw.rewardUc ?? 0)),
        rewardKopusId: committedRaw.rewardKopusId ?? null,
        rewardVehicleBonus: committedRaw.rewardVehicleBonus ?? null,
        maxUses: committedUnlimited ? 0 : Math.max(1, Math.floor(committedRaw.maxUses ?? 1)),
        unlimitedUses: committedUnlimited,
        usedCount: Math.max(0, Math.floor(committedRaw.usedCount ?? 1)),
        active: committedRaw.active !== false,
        createdAt: typeof committedRaw.createdAt === 'number' ? committedRaw.createdAt : 0,
        createdBy:
          typeof committedRaw.createdBy === 'string' ? committedRaw.createdBy : ADMIN_PLAYER_ID,
        expiresAt: typeof committedRaw.expiresAt === 'number' ? committedRaw.expiresAt : null,
        redeemedBy: undefined, // pass without uid check since transaction just marked uid
      };

      const rewardRes = applyPromoCodeRewardsToProgress({
        promo: committedPromo,
        progress: params.progress,
        uid: this.uid,
        activeCycleId: params.activeCycleId,
        nowMs: now,
      });

      if (!rewardRes.ok) {
        return { ok: false, error: rewardRes.error };
      }

      this.cancelPendingSync();
      const nextProg = rewardRes.progress;
      this.lastSyncedProgress = nextProg;

      const rawId = normalizeShortId(nextProg.playerId || nextProg.shortId);
      const resolvedPlayerId = isValidShortPlayerId(rawId)
        ? rawId
        : deriveShortPlayerId(this.uid);
      const normKopus = normalizeKopusProgress(nextProg.kopus);
      const normVehicles = normalizeVehicleProgress(nextProg.vehicles);
      const vehicleStats = getVehicleStats(normVehicles);

      await withTimeout(
        sdk.runTransaction(sdk.ref(this.db, `users/${this.uid}`), (cur) => {
          const base =
            cur && typeof cur === 'object'
              ? { ...nextProg, ...(cur as Record<string, unknown>) }
              : { ...nextProg };
          const serverTon =
            cur && typeof (base as Record<string, unknown>).totalTon === 'number'
              ? Math.max(0, Math.floor((base as Record<string, unknown>).totalTon as number)) +
                rewardRes.rewardTon
              : nextProg.totalTon;
          const serverUc =
            cur && typeof (base as Record<string, unknown>).uc === 'number'
              ? Math.max(0, Math.floor((base as Record<string, unknown>).uc as number)) +
                rewardRes.rewardUc
              : Math.max(0, Math.floor(nextProg.uc ?? 0));
          const serverRedeemed = normalizeRedeemedCodes(
            (base as Record<string, unknown>).redeemedCodes
          );
          serverRedeemed[cleanCode] = now;

          return {
            ...base,
            playerId: resolvedPlayerId,
            shortId: resolvedPlayerId,
            totalTon: serverTon,
            uc: serverUc,
            kopus: normKopus,
            vehicles: normVehicles,
            bonusPassClaimedCycles: nextProg.bonusPassClaimedCycles ?? [],
            redeemedCodes: serverRedeemed,
            updatedAt: now,
          };
        }),
        6000,
        'Promo user credit tx'
      ).then(async (userTx) => {
        if (userTx.committed && userTx.snapshot?.val()) {
          const uVal = userTx.snapshot.val() as SavedProgress;
          nextProg.totalTon = Math.max(0, Math.floor(uVal.totalTon ?? nextProg.totalTon));
          nextProg.uc = Math.max(0, Math.floor(uVal.uc ?? nextProg.uc ?? 0));
          nextProg.redeemedCodes = normalizeRedeemedCodes(uVal.redeemedCodes);
          await Promise.all([
            sdk.update(sdk.ref(this.db, `leaderboard/${this.uid}`), {
              totalTon: nextProg.totalTon,
              uc: nextProg.uc,
              kopus: normKopus,
              equippedVehicle: vehicleStats.def?.id ?? null,
              vehicleLevel: vehicleStats.level,
              updatedAt: now,
            }),
            sdk.update(sdk.ref(this.db, `playerIds/${resolvedPlayerId}`), {
              totalTon: nextProg.totalTon,
              uc: nextProg.uc,
              kopus: normKopus,
              equippedVehicle: vehicleStats.def?.id ?? null,
              vehicleLevel: vehicleStats.level,
              updatedAt: now,
            }),
          ]);
        }
      });

      return {
        ok: true,
        code: cleanCode,
        nextProgress: nextProg,
        rewardTon: rewardRes.rewardTon,
        rewardUc: rewardRes.rewardUc,
        grantedKopusName: rewardRes.grantedKopusName,
        grantedVehicleLabel: rewardRes.grantedVehicleLabel,
      };
    } catch {
      return { ok: false, error: 'Promo kodni faollashtirishda tarmoq xatoligi yuz berdi.' };
    }
  }
}

export const firebaseService = new FirebaseCloudService();
