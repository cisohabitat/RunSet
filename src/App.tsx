import { LanguageSwitch, useI18n } from "./i18n/I18n";
import { lazy, Suspense, useCallback, useEffect, useReducer, useRef, useState } from "react";
import {
  type GameState,
  type Difficulty,
  type GameOptions,
  type Action,
  reducer,
  newGame,
  turnCheck,
  reviewingBlocked,
} from "./engine/game";
import { runPlanner } from "./lib/planner";
import { deleteGame, loadGame, persistGame, SAVE_KEY } from "./lib/storage";
import {
  nameFreshComputers,
  settingsForGame,
  type GameSettings,
} from "./lib/gameSettings";
import { sound, primeAudio, stopSounds, transitionCue } from "./lib/sound";
import { useScreenFocus } from "./ui/useScreenFocus";
import { RecoveryBoundary, RecoveryScreen } from "./ui/RecoveryBoundary";
const Home=lazy(()=>import("./ui/Home").then(m=>({default:m.Home})));
import { useTheme } from "./ui/useTheme";
import { usePreference } from "./ui/usePreference";
const RoundHistory = lazy(() => import("./ui/RoundHistory"));
const SimpleHome = lazy(() => import("./ui/SimpleHome"));
import { LoadingScreen } from "./ui/LoadingScreen";
const Setup = lazy(() =>
  import("./ui/Setup").then((module) => ({ default: module.Setup })),
);
const HowToPlay = lazy(() =>
  import("./ui/HowToPlay").then((module) => ({ default: module.HowToPlay })),
);
const Game = lazy(() =>
  import("./ui/Game").then((module) => ({ default: module.Game })),
);
const GameOver = lazy(() =>
  import("./ui/GameOver").then((module) => ({ default: module.GameOver })),
);
const Settings = lazy(() => import("./ui/Settings"));
const SaveTools = lazy(() =>
  import("./ui/SaveTools").then((module) => ({ default: module.SaveTools })),
);
import { Offline } from "./ui/Offline";
import { ConfirmDialog } from "./ui/ConfirmDialog";
const Tutorial = lazy(() => import("./ui/Tutorial"));
const Exercises = lazy(() => import("./ui/Exercises"));
type AppAction = Action | { type: "start"; game: GameState } | { type: "clear" };
type Screen = "home" | "setup" | "help" | "game" | "learn" | "exercises";
const initial = loadGame();
export default function App() {
  const { t, locale } = useI18n();
  const [screen, setScreen] = useState<Screen>("home"),
    [helpBack, setHelpBack] = useState<Screen>("home");
  const [game, dispatchRaw] = useReducer(
    (
      s: GameState | null,
      a: AppAction,
    ) =>
      a.type === "clear"
        ? null
        : a.type === "start"
          ? a.game
          : s
            ? reducer(s, a)
            : null,
    initial.game,
  );
  const replacement = useRef<GameState | null | undefined>(undefined);
  const [replayEpoch, setReplayEpoch] = useState(0);
  const dispatchBase = useCallback((action: AppAction) => {
    if (action.type === "start" || action.type === "clear") setReplayEpoch(n => n + 1);
    if (action.type === "start") replacement.current = action.game;
    else if (action.type === "clear") replacement.current = null;
    dispatchRaw(action);
  }, [dispatchRaw]);
  useScreenFocus(
    screen === "game" && game?.phase === "over" ? "results" : screen,
  );
  const latestGame = useRef(game);
  latestGame.current = game;
  const failedView = useRef(false);
  const [viewFailed, setViewFailed] = useState(false),
    [viewAttempt, setViewAttempt] = useState(0);
  async function saveLatestGame(): Promise<boolean> {
    for (let attempt = 0; attempt < 3; attempt++) {
      const snapshot = latestGame.current;
      if (!snapshot) return true;
      if (!(await persistGame(snapshot)).ok) return false;
      if (latestGame.current === snapshot) return true;
    }
    return false;
  }

  const [confirmation, setConfirmation] = useState<{
    kind: "delete" | "replace" | "penalty";
    next?: GameState;
    preserveDeadline?: boolean;
    expectedTurn?: number;
    expectedSeed?: number;
  } | null>(null);
  const [setupPreset, setSetupPreset] = useState<GameSettings>();
  const openSetup = (source?: GameState) => {
    setSetupPreset(source ? settingsForGame(source) : undefined);
    setScreen("setup");
  };
  const [theme, setTheme] = useTheme();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [simple, setSimple] = usePreference("runset.simpleHome");
  const [reading, setReading] = usePreference("runset.reading");
  const [contrast, setContrast] = usePreference("runset.contrast");
  const [learning, setLearning] = usePreference("runset.learning", true);
  const [narrate, setNarrate] = usePreference("runset.narrate", true);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.contrast = contrast ? "high" : "";
    return () => {
      delete root.dataset.contrast;
    };
  }, [contrast]);
  const [pace, setPace] = useState(() => {
    try {
      const n = Number(localStorage.getItem("runset.pace"));
      return [700, 1400, 2400, 5000].includes(n) ? n : 1400;
    } catch {
      return 1400;
    }
  });
  const [touch, setTouch] = usePreference("runset.largeTiles");
  useEffect(() => {
    try {
      localStorage.setItem("runset.pace", String(pace));
    } catch {
      /* Optional preference. */
    }
  }, [pace]);
  const skipSave = useRef<GameState | null | undefined>(undefined);
  const [storageBusy, setStorageBusy] = useState(false);
  const [saveStatus, setSaveStatus] = useState(
    initial.game ? "Saved" : "No saved game",
  );
  const [notice, setNotice] = useState(initial.notice);
  const [muted, setMuted] = usePreference("runset.muted", false, true);
  useEffect(() => {
    const silenceHiddenPage = () => {
      if (document.hidden) stopSounds();
    };
    if (muted) stopSounds();
    document.addEventListener("visibilitychange", silenceHiddenPage);
    window.addEventListener("pagehide", stopSounds);
    return () => {
      document.removeEventListener("visibilitychange", silenceHiddenPage);
      window.removeEventListener("pagehide", stopSounds);
      stopSounds();
    };
  }, [muted, screen]);
  useEffect(() => {
    if (!game) {
      setSaveStatus("No saved game");
      return;
    }
    if (skipSave.current === game) {
      skipSave.current = undefined;
      setSaveStatus("Saved");
      return;
    }
    let active = true;
    setSaveStatus("Saving…");
    void persistGame(game).then((result) => {
      if (!active) return;
      if (result.ok) {
        setSaveStatus("Saved");
        return;
      }
      setSaveStatus(
        result.reason === "conflict" ? "Changed in another tab" : "Not saved",
      );
      if (result.reason === "conflict") {
        const remote = loadGame();
        if (remote.unreadable) {
          setNotice(remote.notice);
          setSaveStatus("Not saved");
          return;
        }
        skipSave.current = remote.game;
        dispatchBase(
          remote.game
            ? { type: "start", game: remote.game }
            : { type: "clear" },
        );
        setConfirmation(null);
        setNotice(
          "This game changed in another tab. The latest saved position has been loaded.",
        );
      } else
        setNotice(
          result.reason === "invalid"
            ? "This position failed validation and was not saved. Your previous saved game is preserved."
            : "Browser storage is unavailable. This round cannot be saved.",
        );
    });
    return () => {
      active = false;
    };
  }, [game]);
  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (event.key !== SAVE_KEY && event.key !== null) return;
      const remote = loadGame();
      if (remote.unreadable) {
        setNotice(remote.notice);
        setSaveStatus("Not saved");
        return;
      }
      setSaveStatus(remote.game ? "Saved" : "No saved game");
      skipSave.current = remote.game;
      setConfirmation(null);
      dispatchBase(
        remote.game ? { type: "start", game: remote.game } : { type: "clear" },
      );
      setNotice(
        remote.game
          ? "Updated to the game saved in another tab."
          : "The saved game was deleted in another tab.",
      );
      if (!remote.game)
        setScreen((current) => (current === "game" ? "home" : current));
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  useEffect(() => {
    if (!game || screen !== "game" || viewFailed || !reviewingBlocked(game)) return;
    const controller = new AbortController();
    const submit = (blocked: boolean | null) => {
      if (!controller.signal.aborted && latestGame.current === game && !failedView.current)
        dispatchBase({ type: "blockedReview", seed: game.seed, turn: game.turn, blocked, at: Date.now() });
    };
    runPlanner(game, "blocked", controller.signal).then(submit).catch(() => submit(null));
    return () => controller.abort();
  }, [game, screen, viewFailed]);
  useEffect(() => {
    if (
      screen !== "game" ||
      confirmation ||
      settingsOpen ||
      viewFailed ||
      !game ||
      game.phase !== "playing" ||
      reviewingBlocked(game) ||
      !game.players[game.current].bot
    )
      return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      runPlanner(game, "bot", controller.signal)
        .then((table) => {
          if (
            !controller.signal.aborted &&
            !failedView.current &&
            latestGame.current === game
          )
            dispatchBase({ type: "botTurn", table, at: Date.now() });
        })
        .catch(() => {
          if (
            !controller.signal.aborted &&
            !failedView.current &&
            latestGame.current === game
          )
            dispatchBase({ type: "draw", at: Date.now() });
        });
    }, pace + (!game.deadline && document.querySelector("[data-pause-bots]") ? 3000 : 0));
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [game, screen, confirmation, settingsOpen, pace, viewFailed]);
  const audibleGame = useRef(game);
  const [celebration, setCelebration] = useState<GameState | null>(null);
  useEffect(() => {
    const cue = replacement.current === game
      ? null
      : transitionCue(audibleGame.current, game);
    replacement.current = undefined;
    audibleGame.current = game;
    if (screen !== "game") setCelebration(null);
    else if (!viewFailed && !failedView.current && cue) {
      sound(cue, muted);
      if (cue === "win") setCelebration(game);
    }
  }, [game, screen, muted, viewFailed]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);
  useEffect(() => {
    if (screen !== "game" || !game?.turnSeconds || game.phase !== "playing")
      return;
    const tick = () => dispatchBase({ type: "tick", now: Date.now() });
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [screen, game?.seed, game?.phase, game?.turnSeconds]);
  useEffect(() => {
    if (
      confirmation?.kind === "penalty" &&
      (game?.turn !== confirmation.expectedTurn || game?.phase !== "playing")
    )
      setConfirmation(null);
  }, [game?.turn, game?.phase, confirmation]);
  const dispatch = (action: Action) => {
    const a = { ...action, at: Date.now() };
    if (
      game?.turnSeconds &&
      game.deadline !== undefined &&
      a.at >= game.deadline
    ) {
      dispatchBase(a);
      return;
    }
    if (a.type === "endTurn" && learning && game && !turnCheck(game).valid) {
      setConfirmation({
        kind: "penalty",
        expectedTurn: game.turn,
        expectedSeed: game.seed,
      });
      return;
    }
    dispatchBase(a);
  };
  const start = (
    name: string,
    bots: number,
    d: Difficulty,
    options: GameOptions = {},
    seats?:string[],
  ) => {
    const next = nameFreshComputers(
      newGame(name, bots, d, Date.now(), {
        ...options,
        now: Date.now(),
      }),
      locale,seats,
    );
    if (game) {
      setConfirmation({ kind: "replace", next });
      return;
    }
    dispatchBase({ type: "start", game: next });
    setScreen("game");
  };
  const replay = () => {
    if (!game) return;
    const { name, bots, difficulty, ...options } = settingsForGame(game);
    start(name, bots, difficulty, options,game.players.filter(p=>p.bot).map(p=>p.name));
  };
  const restore = (restored: GameState) => {
    if (game) {
      setConfirmation({
        kind: "replace",
        next: restored,
        preserveDeadline: true,
      });
    } else {
      dispatchBase({ type: "start", game: restored });
      setScreen("game");
    }
    setNotice(
      "The backup has been validated. Saved games keep their original turn and timer.",
    );
  };
  const help = () => {
    setHelpBack(screen);
    setScreen("help");
  };
  const gameMenu =
    screen === "game" && game ? (
      <details
        className="game-dropdown"
        onToggle={(e) => {
          if (e.target === e.currentTarget && e.currentTarget.open) {
            const menu = e.currentTarget.querySelector<HTMLElement>(".game-menu-content");
            if (menu) menu.scrollTop = 0;
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.currentTarget.open = false;
            e.currentTarget.querySelector<HTMLElement>("summary")?.focus();
          }
        }}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("[data-menu-action]"))
            e.currentTarget.open = false;
        }}
      >
        <summary aria-label={t("Game menu")}>
          <span className="desktop-word">{t("Game")}</span> {t("Menu")}
        </summary>
        <nav className="game-menu-content" aria-label={t("Game options")}>
          <button
            className="text-button game-menu-close"
            data-menu-action
            onClick={(event) => {
              const menu = event.currentTarget.closest<HTMLDetailsElement>(".game-dropdown");
              if (!menu) return;
              menu.open = false;
              menu.querySelector<HTMLElement>("summary")?.focus({ preventScroll: true });
            }}
          >
            {t("Close menu")} <span aria-hidden="true">×</span>
          </button>
          <button
            className="text-button"
            data-menu-action
            onClick={() => setScreen("learn")}
          >
            {t("Practice · keep this game")}
          </button>
          <button
            className="text-button"
            data-menu-action
            onClick={() => replay()}
          >
            {t(
              game.phase === "over"
                ? "Rematch with same players"
                : "Restart game",
            )}
          </button>
          <button
            className="text-button"
            data-menu-action
            onClick={() => setSettingsOpen(true)}
          >
            {t("Settings")}
          </button>
          <details className="keyboard-guide">
            <summary>{t("Keyboard controls")}</summary>
            <p>
              {t(
                "Use left/right arrows or Home/End within tiles. Space selects. N places selected tiles in a new group or run. Ctrl/⌘ Z undoes. Escape clears selection. H asks for a hint.",
              )}
            </p>
          </details>
          <Suspense fallback={<p role="status">{t("Preparing save tools…")}</p>}>
            <SaveTools game={game} onRestore={restore} />
          </Suspense>
          <Offline beforeUpdate={saveLatestGame} />
          <button
            className="text-button danger-text"
            data-menu-action
            onClick={() => setConfirmation({ kind: "delete" })}
          >
            {t("Delete saved game")}
          </button>
        </nav>
      </details>
    ) : null;
  const HomeView = simple ? SimpleHome : Home;
  return (
    <RecoveryBoundary
      key={viewAttempt}
      onFailure={() => {
        failedView.current = true;
        setViewFailed(true);
      }}
      fallback={
        <RecoveryScreen
          reading={reading}
          beforeReload={saveLatestGame}
          onHome={() => {
            if (screen === "home" && !settingsOpen) setSimple(false);
            setSettingsOpen(false);
            setConfirmation(null);
            setScreen("home");
            failedView.current = false;
            setViewFailed(false);
            setViewAttempt((n) => n + 1);
          }}
        />
      }
    >
      <div
        onPointerDownCapture={() => {
          if (!muted) primeAudio();
        }}
        onKeyDownCapture={() => {
          if (!muted) primeAudio();
        }}
        onKeyUpCapture={(event) => {
          if (event.key !== "Tab") return;
          const target = event.target;
          // Firefox can finish native Tab scrolling with a control cut off.
          if (
            target instanceof HTMLElement &&
            target.matches("button,input,select,summary,a[href]")
          ) {
            target.scrollIntoView({ block: "nearest", inline: "nearest" });
          }
        }}
        className={`app ${reading ? "comfortable-reading" : ""} ${screen === "game" && game?.phase === "playing" ? "playing" : ""}`}
      >
        <a className="skip-link" href="#main-content">
          {t("Skip to content")}
        </a>
        <header className="site-header">
          <button
            className="brand"
            onClick={() => setScreen("home")}
            aria-label={t("RunSet home")}
          >
            <span className="brand-icon">
              {t("r")}
              <span>◆</span>
            </span>
            <span className="brand-word">{t("runset")}</span>
            <span className="brand-period">.</span>
          </button>
          <div className="header-right">
            <LanguageSwitch />
            {gameMenu}
            <span className="header-tag">{t("A GOOD TIME, WELL PLAYED.")}</span>
            <button
              className="sound-button"
              onClick={() => setSettingsOpen(true)}
              aria-haspopup="dialog"
            >
              {t("Settings")}
            </button>
            {screen !== "home" && (
              <button className="text-button" onClick={() => setScreen("home")}>
                {t("Home")}
              </button>
            )}
          </div>
        </header>
        {settingsOpen && (
          <Suspense
            fallback={
              <p role="status" className="notice">
                {t("Loading settings…")}
              </p>
            }
          >
            <Settings
              theme={theme}
              setTheme={setTheme}
              reading={reading}
              setReading={setReading}
              simple={simple}
              setSimple={setSimple}
              contrast={contrast}
              setContrast={setContrast}
              touch={touch}
              setTouch={setTouch}
              muted={muted}
              setMuted={setMuted}
              learning={learning}
              setLearning={setLearning}
              narrate={narrate}
              setNarrate={setNarrate}
              pace={pace}
              setPace={setPace}
              timed={
                !!game?.turnSeconds &&
                screen === "game" &&
                game.phase === "playing"
              }
              onClose={() => setSettingsOpen(false)}
            />
          </Suspense>
        )}
        {confirmation && (
          <ConfirmDialog
            title={t(
              confirmation.kind === "penalty"
                ? "This turn would draw penalty tiles"
                : confirmation.kind === "delete"
                  ? "Delete this saved game?"
                  : confirmation.preserveDeadline
                    ? "Restore this backup?"
                    : "Replace your saved game?",
            )}
            cancelLabel={
              confirmation.kind === "penalty" ? "Keep editing" : "Keep game"
            }
            confirmLabel={
              confirmation.kind === "penalty"
                ? "End turn +3 tiles"
                : confirmation.kind === "delete"
                  ? "Delete game"
                  : confirmation.preserveDeadline
                    ? "Restore backup"
                    : "Start new game"
            }
            onCancel={() => {
              setConfirmation(null);
              setNotice("");
            }}
            busy={storageBusy}
            onConfirm={async () => {
              if (storageBusy) return;
              if (confirmation.kind === "penalty") {
                if (
                  !game ||
                  game.turn !== confirmation.expectedTurn ||
                  game.seed !== confirmation.expectedSeed ||
                  game.phase !== "playing"
                ) {
                  setConfirmation(null);
                  setNotice("That turn has already ended.");
                  return;
                }
                dispatchBase({ type: "endTurn", at: Date.now() });
              } else if (confirmation.kind === "delete") {
                setStorageBusy(true);
                const deleted = await deleteGame();
                setStorageBusy(false);
                if (!deleted) {
                  setNotice(
                    "The saved game could not be deleted. Your progress is still available.",
                  );
                  return;
                }
                dispatchBase({ type: "clear" });
                setScreen("home");
              } else if (confirmation.next) {
                const next = confirmation.next;
                dispatchBase({
                  type: "start",
                  game: {
                    ...next,
                    ...(!confirmation.preserveDeadline && next.turnSeconds
                      ? { deadline: Date.now() + next.turnSeconds * 1000 }
                      : {}),
                  },
                });
                setScreen("game");
              }
              setConfirmation(null);
              setNotice("");
            }}
          >
            {confirmation.kind === "penalty" && game ? (
              <>
                <p>
                  {t(turnCheck(game).reason)}
                  {t(
                    " Ending now restores your moves and draws up to three penalty tiles.",
                  )}
                </p>
                <button
                  className="secondary"
                  onClick={() => {
                    dispatchBase({ type: "resetTurn" });
                    setConfirmation(null);
                  }}
                >
                  {t("Reset turn instead")}
                </button>
              </>
            ) : confirmation.kind === "replace" &&
              game?.phase === "over" &&
              !confirmation.preserveDeadline ? (
              <p>
                {t(
                  "A fresh game replaces this saved result. The new deal starts at round 1 with zero match scores; your display and sound preferences stay the same.",
                )}
              </p>
            ) : (
              <p>
                {t("Your progress")}{" "}
                {t(
                  confirmation.kind === "delete"
                    ? "will be removed"
                    : "will be replaced",
                )}{" "}
                {t("on this browser. Sound and learning preferences are kept.")}
              </p>
            )}
            {notice && <p role="alert">{t(notice)}</p>}
          </ConfirmDialog>
        )}
        {notice && (
          <div className="notice" role="status" tabIndex={0}>
            {t(notice)}
            <button
              aria-label={t("Dismiss notice")}
              onClick={() => setNotice("")}
            >
              ×
            </button>
          </div>
        )}
        {screen === "home" && (
          <Suspense
            key={`home-${simple}`}
            fallback={<LoadingScreen message={t("Loading…")} />}
          >
            <HomeView
              onStart={start}
              onNew={() => openSetup()}
              onContinue={() => setScreen("game")}
              onHelp={help}
              hasSave={!!game}
              game={game}
              onDelete={() => setConfirmation({ kind: "delete" })}
              onLearn={() => setScreen("learn")}
              onExercises={() => setScreen("exercises")}
              status={saveStatus}
            >
              <Suspense fallback={<p role="status">{t("Preparing save tools…")}</p>}>
                <SaveTools game={game} onRestore={restore} />
              </Suspense>
              <Suspense fallback={null}><RoundHistory /></Suspense>
            </HomeView>
          </Suspense>
        )}
        {screen === "setup" && (
          <Suspense
            fallback={<LoadingScreen message={t("Preparing game setup…")} />}
          >
            <Setup
              onStart={start}
              onBack={() => setScreen("home")}
              hasSave={!!game && game.phase === "playing"}
              initial={setupPreset}
            />
          </Suspense>
        )}
        {screen === "learn" && (
          <Suspense
            fallback={
              <LoadingScreen message={t("Preparing your practice table…")} />
            }
          >
            <Tutorial
              muted={muted}
              onExit={() => setScreen("home")}
              onPlay={() =>
                start(locale === "zh-CN" ? "你" : "You", 1, "easy", {
                  coach: true,
                })
              }
            />
          </Suspense>
        )}

        {screen === "exercises" && (
          <Suspense
            fallback={
              <LoadingScreen message={t("Preparing your practice table…")} />
            }
          >
            <Exercises muted={muted} onExit={() => setScreen("home")} />
          </Suspense>
        )}
        {screen === "help" && (
          <Suspense fallback={<LoadingScreen message={t("Loading rules…")} />}>
            <HowToPlay onBack={() => setScreen(helpBack)} />
          </Suspense>
        )}
        {screen === "game" &&
          game &&
          (game.phase === "over" ? (
            <Suspense
              key="results"
              fallback={<LoadingScreen message={t("Loading results…")} />}
            >
              <GameOver
                replayEpoch={replayEpoch}
                celebrate={celebration === game}
                onNextRound={() =>
                  dispatchBase({ type: "nextRound", at: Date.now() })
                }
                game={game}
                onNew={() => openSetup(game)}
                onReplay={replay}
                onPractice={() => setScreen("exercises")}
                onHome={() => setScreen("home")}
              />
            </Suspense>
          ) : (
            <Suspense
              key="playing"
              fallback={<LoadingScreen message={t("Preparing game table…")} />}
            >
              <Game
                replayEpoch={replayEpoch}
                muted={muted}
                saveLabel={saveStatus}
                narrate={narrate}
                touch={touch || reading}
                key={`${game.seed}-${game.turn}`}
                game={game}
                dispatch={dispatch}
                onHelp={help}
                onBreak={async (signal) => {
                  const saved = await saveLatestGame();
                  if (signal.aborted) return;
                  if (saved) {
                    setSaveStatus("Saved");
                    setNotice("");
                    setScreen("home");
                  } else
                    setNotice(
                      "Could not save yet. Keep this tab open and try again.",
                    );
                }}
              />
            </Suspense>
          ))}
        {screen !== "game" && <Offline beforeUpdate={saveLatestGame} />}
        <footer className="site-footer">
          <span>
            {t("runset.")}{" "}
            <span className="footer-note">
              {t("A classic game. A fresh perspective.")}
            </span>
          </span>
          {screen !== "home" && screen !== "help" && (
            <button className="text-button" onClick={help}>
              {t("How to play →")}
            </button>
          )}
          <span>{t("MADE FOR THE LOVE OF THE GAME")}</span>
        </footer>
      </div>
    </RecoveryBoundary>
  );
}
