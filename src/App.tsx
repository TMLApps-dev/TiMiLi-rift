import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CustomizeAvatar } from './components/CustomizeAvatar';
import { GameCanvas } from './components/GameCanvas';
import { GameHUD } from './components/GameHUD';
import { GameOver } from './components/GameOver';
import { InstallHelpDialog } from './components/InstallBanner';
import { LeaderboardModal } from './components/LeaderboardModal';
import { MainMenu } from './components/MainMenu';
import { PauseMenu } from './components/PauseMenu';
import { ReadyOverlay } from './components/ReadyOverlay';
import { Settings } from './components/Settings';
import type { AvatarThemeId } from './customization/avatarThemes';
import {
  getUnlockedLineages,
  isLineageUnlocked,
  type LineageId,
} from './customization/lineages';
import type { GameEngine } from './engine/GameEngine';
import type { HudSnapshot, RunSummary } from './engine/GameState';
import {
  LeaderboardService,
  type LeaderboardEntry,
  type MyRankingResult,
  type PlayerIdentity,
  type ScoreSubmissionResult,
} from './leaderboard/LeaderboardService';
import {
  LocalLeaderboardManager,
  type LocalLeaderboardEntry,
} from './leaderboard/LocalLeaderboard';
import { getTranslations, type Language } from './localization/i18n';
import { usePWAInstall } from './pwa/usePWAInstall';
import { SaveManager, type GameSettings, type SaveData } from './storage/SaveManager';

const GLOBAL_PAGE_SIZE = 25;

const INITIAL_SCORE_SUBMISSION: ScoreSubmissionResult = {
  status: 'idle',
  isNewBestScore: false,
};

function createClientRunId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  score: 0,
  distance: 0,
  shards: 0,
  comboMultiplier: 1,
  comboTimerRatio: 0,
  overchargeRatio: 0,
  overchargeActive: false,
  overchargeTimeRemaining: 0,
  dashCooldownRatio: 0,
  dashReady: true,
  speedLevel: 1,
  lineageId: 'volt',
  shieldRemaining: 0,
  frostSlowActive: false,
  weave: {
    state: 'NORMAL_RUN',
    pattern: null,
    warningPhase: 0,
    anchorsActivated: 0,
    anchorsTotal: 0,
    timeRatio: 0,
    feedbackKind: 'none',
    lastRewardScore: 0,
    riftsRestoredRun: 0,
  },
  runSummary: null,
};

export default function App() {
  const saveManager = useMemo(() => new SaveManager(), []);
  const localLeaderboard = useMemo(() => new LocalLeaderboardManager(), []);
  const leaderboardService = useMemo(() => new LeaderboardService(), []);
  const pwaInstall = usePWAInstall();

  const [saveData, setSaveData] = useState<SaveData>(() => saveManager.load());
  const [leaderboardEntries, setLeaderboardEntries] = useState<LocalLeaderboardEntry[]>(() =>
    localLeaderboard.load()
  );
  const [lastRunRank, setLastRunRank] = useState<number | null>(null);
  const [lastRunEntryId, setLastRunEntryId] = useState<string | null>(null);
  const [lastRunUnlocked, setLastRunUnlocked] = useState<LineageId[]>([]);

  const [playerIdentity, setPlayerIdentity] = useState<PlayerIdentity>(() =>
    leaderboardService.getIdentity()
  );
  const [scoreSubmission, setScoreSubmission] = useState<ScoreSubmissionResult>(
    INITIAL_SCORE_SUBMISSION
  );
  const [globalEntries, setGlobalEntries] = useState<LeaderboardEntry[]>([]);
  const [globalTotalTopCount, setGlobalTotalTopCount] = useState<number>(0);
  const [globalPage, setGlobalPage] = useState<number>(1);
  const [globalMyRanking, setGlobalMyRanking] = useState<MyRankingResult | null>(null);
  const [globalLoading, setGlobalLoading] = useState<boolean>(false);
  const [globalLoadingMore, setGlobalLoadingMore] = useState<boolean>(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);

  const engineRef = useRef<GameEngine | null>(null);
  const saveDataRef = useRef(saveData);
  saveDataRef.current = saveData;
  const hudPhaseRef = useRef(hud.phase);
  hudPhaseRef.current = hud.phase;
  const activeRunIdRef = useRef<string | null>(null);
  const lastCompletedRunRef = useRef<{
    runId: string;
    score: number;
    distance: number;
    crystals: number;
    durationMs: number;
  } | null>(null);

  const t = useMemo(() => getTranslations(saveData.language), [saveData.language]);

  const activeLineage: LineageId = useMemo(
    () =>
      isLineageUnlocked(saveData.lineage, saveData.cumulativeScore)
        ? saveData.lineage
        : 'volt',
    [saveData.lineage, saveData.cumulativeScore]
  );

  const uncelebratedUnlocks = useMemo(() => {
    const unlocked = getUnlockedLineages(saveData.cumulativeScore);
    return unlocked.filter((id) => !saveData.celebratedUnlocks.includes(id));
  }, [saveData.cumulativeScore, saveData.celebratedUnlocks]);

  // Initialize persistent anonymous player session on launch and flush pending uploads when idle
  useEffect(() => {
    let cancelled = false;

    const initIdentityAndSync = async () => {
      const identity = await leaderboardService.ensureAnonymousIdentity();
      if (cancelled) return;
      setPlayerIdentity(identity);

      if (identity.ready && leaderboardService.hasPendingSubmission() && hudPhaseRef.current !== 'playing') {
        const res = await leaderboardService.retryPendingSubmission();
        if (!cancelled && res && hudPhaseRef.current === 'gameover') {
          setScoreSubmission(res);
        }
      }
    };

    void initIdentityAndSync();

    const handleOnline = () => {
      if (hudPhaseRef.current !== 'playing') {
        void initIdentityAndSync();
      }
    };
    window.addEventListener('online', handleOnline);
    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
    };
  }, [leaderboardService]);

  const loadGlobalLeaderboard = useCallback(
    async (forceRefresh: boolean) => {
      const identity = await leaderboardService.ensureAnonymousIdentity();
      setPlayerIdentity(identity);
      if (!identity.configured) {
        setGlobalEntries([]);
        setGlobalTotalTopCount(0);
        setGlobalMyRanking(null);
        setGlobalError(null);
        return;
      }

      setGlobalLoading(true);
      setGlobalError(null);
      try {
        const [pageRes, myRankRes] = await Promise.all([
          leaderboardService.fetchLeaderboard({
            scope: 'global',
            page: 1,
            pageSize: GLOBAL_PAGE_SIZE,
            forceRefresh,
          }),
          leaderboardService.fetchMyRanking(forceRefresh),
        ]);
        setGlobalEntries(pageRes.entries);
        setGlobalTotalTopCount(pageRes.totalTopCount);
        setGlobalPage(1);
        setGlobalMyRanking(myRankRes);
      } catch (err) {
        setGlobalError(err instanceof Error ? err.message : 'Unable to load leaderboard');
      } finally {
        setGlobalLoading(false);
      }
    },
    [leaderboardService]
  );

  const loadMoreGlobalLeaderboard = useCallback(async () => {
    if (globalLoadingMore || !playerIdentity.configured) return;
    const nextPage = globalPage + 1;
    setGlobalLoadingMore(true);
    try {
      const pageRes = await leaderboardService.fetchLeaderboard({
        scope: 'global',
        page: nextPage,
        pageSize: GLOBAL_PAGE_SIZE,
        forceRefresh: false,
      });
      setGlobalEntries((prev) => {
        const seenRanks = new Set(prev.map((e) => e.rank));
        const merged = [...prev];
        for (const item of pageRes.entries) {
          if (!seenRanks.has(item.rank)) {
            merged.push(item);
          }
        }
        return merged.slice(0, 100);
      });
      setGlobalTotalTopCount(pageRes.totalTopCount);
      setGlobalPage(nextPage);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Unable to load more entries');
    } finally {
      setGlobalLoadingMore(false);
    }
  }, [globalLoadingMore, globalPage, leaderboardService, playerIdentity.configured]);

  const handleEngineReady = useCallback((engine: GameEngine) => {
    engineRef.current = engine;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        engine.startPlaying();
      }
    } catch {
      // Ignore query parse failures
    }
  }, []);

  const handleHudUpdate = useCallback((snapshot: HudSnapshot) => {
    setHud(snapshot);
  }, []);

  const handleRunStarted = useCallback(() => {
    setLastRunRank(null);
    setLastRunUnlocked([]);
    setScoreSubmission(INITIAL_SCORE_SUBMISSION);
    activeRunIdRef.current = createClientRunId();
    lastCompletedRunRef.current = null;
    void leaderboardService.beginRunSession();
  }, [leaderboardService]);

  const handleRunComplete = useCallback(
    (summary: Omit<RunSummary, 'isNewRecord'>): boolean => {
      const { updated, isNewBestScore, newlyUnlockedLineages } = saveManager.recordRun(
        saveDataRef.current,
        summary
      );
      setSaveData(updated);
      setLastRunUnlocked(newlyUnlockedLineages);

      const boardResult = localLeaderboard.recordRun({
        score: summary.score,
        distance: summary.distance,
      });
      setLeaderboardEntries(boardResult.entries);
      setLastRunRank(boardResult.rank);
      setLastRunEntryId(boardResult.insertedId);

      const runId = activeRunIdRef.current ?? createClientRunId();
      activeRunIdRef.current = null;
      const runPayload = {
        runId,
        score: summary.score,
        distance: summary.distance,
        crystals: summary.shards,
        durationMs: summary.durationMs ?? 0,
      };
      lastCompletedRunRef.current = runPayload;

      if (!leaderboardService.getIdentity().configured) {
        const isPortal = (() => {
          try {
            return (
              (import.meta as unknown as { env?: Record<string, string | undefined> }).env
                ?.VITE_HTML5_EXPORT === 'true'
            );
          } catch {
            return false;
          }
        })();
        setScoreSubmission(
          isPortal
            ? INITIAL_SCORE_SUBMISSION
            : { status: 'unconfigured', isNewBestScore: false }
        );
      } else {
        setScoreSubmission({ status: 'submitting', runId, isNewBestScore: false });
        void leaderboardService.submitCompletedRun(runPayload).then((result) => {
          setPlayerIdentity(leaderboardService.getIdentity());
          if (lastCompletedRunRef.current?.runId === runId) {
            setScoreSubmission(result);
          }
        });
      }

      return isNewBestScore;
    },
    [leaderboardService, localLeaderboard, saveManager]
  );

  const handleRetryScoreSubmit = useCallback(() => {
    const lastRun = lastCompletedRunRef.current;
    if (!lastRun) return;
    setScoreSubmission({ status: 'submitting', runId: lastRun.runId, isNewBestScore: false });
    void leaderboardService.submitCompletedRun(lastRun).then((result) => {
      setPlayerIdentity(leaderboardService.getIdentity());
      if (lastCompletedRunRef.current?.runId === lastRun.runId) {
        setScoreSubmission(result);
      }
    });
  }, [leaderboardService]);

  const handleResetLeaderboard = useCallback(() => {
    const cleared = localLeaderboard.reset();
    setLeaderboardEntries(cleared);
    setLastRunRank(null);
    setLastRunEntryId(null);
  }, [localLeaderboard]);

  const handlePlay = useCallback(() => {
    setSettingsOpen(false);
    setCustomizeOpen(false);
    setLeaderboardOpen(false);
    engineRef.current?.enterReady();
  }, []);

  const handleStartRun = useCallback(() => {
    engineRef.current?.startPlaying(true);
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pause();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resume();
  }, []);

  const handleRestart = useCallback(() => {
    engineRef.current?.restart();
  }, []);

  const handleMainMenu = useCallback(() => {
    setLastRunRank(null);
    setScoreSubmission(INITIAL_SCORE_SUBMISSION);
    engineRef.current?.returnToMenu();
  }, []);

  const handleJump = useCallback(() => {
    engineRef.current?.triggerJump();
  }, []);

  const handleDash = useCallback(() => {
    engineRef.current?.triggerDash();
  }, []);

  const handleToggleSound = useCallback(() => {
    setSaveData((prev) => {
      const next: SaveData = { ...prev, soundEnabled: !prev.soundEnabled };
      saveManager.save(next);
      engineRef.current?.setSoundEnabled(next.soundEnabled);
      return next;
    });
  }, [saveManager]);

  const handleChangeLanguage = useCallback(
    (lang: Language) => {
      setSaveData((prev) => {
        const next: SaveData = { ...prev, language: lang };
        saveManager.save(next);
        return next;
      });
    },
    [saveManager]
  );

  const handleUpdateSettings = useCallback(
    (partial: Partial<GameSettings>) => {
      setSaveData((prev) => {
        const nextSettings: GameSettings = { ...prev.settings, ...partial };
        const next: SaveData = { ...prev, settings: nextSettings };
        saveManager.save(next);
        engineRef.current?.updateSettings(nextSettings);
        return next;
      });
    },
    [saveManager]
  );

  const handleApplyCustomization = useCallback(
    (lineageId: LineageId, themeId: AvatarThemeId) => {
      setSaveData((prev) => {
        if (!isLineageUnlocked(lineageId, prev.cumulativeScore)) {
          return prev;
        }
        const next: SaveData = { ...prev, lineage: lineageId, avatarTheme: themeId };
        saveManager.save(next);
        engineRef.current?.setAvatarCustomization(lineageId, themeId);
        return next;
      });
      setCustomizeOpen(false);
    },
    [saveManager]
  );

  const handleCelebrateSeen = useCallback(
    (ids: LineageId[]) => {
      setSaveData((prev) => saveManager.markLineagesCelebrated(prev, ids));
    },
    [saveManager]
  );

  const handleResetRecords = useCallback(() => {
    setSaveData((prev) => {
      const next = saveManager.resetRecords(prev);
      engineRef.current?.setAvatarCustomization('volt', next.avatarTheme);
      return next;
    });
  }, [saveManager]);

  const modalOpen =
    settingsOpen || customizeOpen || leaderboardOpen || pwaInstall.showHelpDialog;

  return (
    <main className="relative w-full h-dvh overflow-hidden bg-[#0B1938] touch-none select-none">
      <GameCanvas
        initialSoundEnabled={saveData.soundEnabled}
        initialSettings={saveData.settings}
        initialAvatarTheme={saveData.avatarTheme}
        initialLineage={activeLineage}
        onEngineReady={handleEngineReady}
        onHudUpdate={handleHudUpdate}
        onRunStarted={handleRunStarted}
        onRunComplete={handleRunComplete}
      />

      {hud.phase === 'title' && (
        <MainMenu
          t={t}
          language={saveData.language}
          bestScore={saveData.bestScore}
          soundEnabled={saveData.soundEnabled}
          showControlHints={saveData.settings.showControlHints}
          reducedMotion={saveData.settings.reducedMotion}
          isMobile={pwaInstall.isMobile}
          modalOpen={modalOpen}
          storageAvailable={saveManager.isStorageAvailable()}
          pwaInstall={pwaInstall}
          onPlay={handlePlay}
          onOpenCustomize={() => setCustomizeOpen(true)}
          onOpenLeaderboard={() => {
            setLeaderboardEntries(localLeaderboard.load());
            setLeaderboardOpen(true);
            void loadGlobalLeaderboard(false);
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onToggleSound={handleToggleSound}
          onChangeLanguage={handleChangeLanguage}
        />
      )}

      {hud.phase === 'ready' && (
        <ReadyOverlay t={t} isMobile={pwaInstall.isMobile} onStartRun={handleStartRun} />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHUD
          hud={hud}
          t={t}
          soundEnabled={saveData.soundEnabled}
          showControlHints={saveData.settings.showControlHints}
          reducedMotion={saveData.settings.reducedMotion}
          isMobile={pwaInstall.isMobile}
          riftsRestoredTotal={saveData.riftsRestored}
          onPause={handlePause}
          onToggleSound={handleToggleSound}
          onJump={handleJump}
          onDash={handleDash}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseMenu
          t={t}
          soundEnabled={saveData.soundEnabled}
          onResume={handleResume}
          onRestart={handleRestart}
          onMainMenu={handleMainMenu}
          onToggleSound={handleToggleSound}
        />
      )}

      {hud.phase === 'gameover' && hud.runSummary && (
        <GameOver
          t={t}
          summary={hud.runSummary}
          bestScore={saveData.bestScore}
          bestCombo={saveData.bestCombo}
          riftsRestoredTotal={saveData.riftsRestored}
          localRank={lastRunRank}
          newlyUnlockedLineages={lastRunUnlocked}
          playerIdentity={playerIdentity}
          scoreSubmission={scoreSubmission}
          onRetryScoreSubmit={handleRetryScoreSubmit}
          onPlayAgain={handleRestart}
          onMainMenu={handleMainMenu}
        />
      )}

      {customizeOpen && (
        <CustomizeAvatar
          t={t}
          currentLineageId={activeLineage}
          currentThemeId={saveData.avatarTheme}
          cumulativeScore={saveData.cumulativeScore}
          uncelebratedUnlocks={uncelebratedUnlocks}
          reducedMotion={saveData.settings.reducedMotion}
          onApply={handleApplyCustomization}
          onCelebrateSeen={handleCelebrateSeen}
          onBack={() => setCustomizeOpen(false)}
        />
      )}

      {leaderboardOpen && (
        <LeaderboardModal
          t={t}
          language={saveData.language}
          entries={leaderboardEntries}
          highlightEntryId={lastRunEntryId}
          playerIdentity={playerIdentity}
          globalEntries={globalEntries}
          globalTotalTopCount={globalTotalTopCount}
          globalMyRanking={globalMyRanking}
          globalLoading={globalLoading}
          globalLoadingMore={globalLoadingMore}
          globalError={globalError}
          onRefreshGlobal={(forceRefresh) => {
            void loadGlobalLeaderboard(forceRefresh);
          }}
          onLoadMoreGlobal={() => {
            void loadMoreGlobalLeaderboard();
          }}
          onReset={handleResetLeaderboard}
          onClose={() => setLeaderboardOpen(false)}
        />
      )}

      {settingsOpen && (
        <Settings
          t={t}
          saveData={saveData}
          pwaInstall={pwaInstall}
          onChangeLanguage={handleChangeLanguage}
          onToggleSound={handleToggleSound}
          onUpdateSettings={handleUpdateSettings}
          onResetRecords={handleResetRecords}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {pwaInstall.showHelpDialog && (
        <InstallHelpDialog
          t={t}
          isIOS={pwaInstall.isIOS}
          onClose={() => pwaInstall.setShowHelpDialog(false)}
        />
      )}
    </main>
  );
}
