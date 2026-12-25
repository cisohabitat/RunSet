import {badges,seats,chineseSeats,readRoom,roomKey} from "../lib/room";
import {suggestedLevel} from "../lib/adaptive";
import {readRoundHistory} from "../lib/roundHistory";
import "./Setup.css";
import { useI18n } from "../i18n/I18n";
import type { GameSettings } from "../lib/gameSettings";
import { useState } from "react";
import type { Difficulty, GameOptions } from "../engine/game";
export function Setup({
  onStart,
  onBack,
  hasSave,
  initial,
}: {
  onStart: (
    name: string,
    bots: number,
    difficulty: Difficulty,
    options?: GameOptions,
    seats?: string[],
  ) => void;
  onBack: () => void;
  hasSave: boolean;
  initial?: GameSettings;
}) {
  const { t, locale } = useI18n();
  const [history]=useState(()=>readRoundHistory().rounds??[]);
  const [optionsOpen, setOptionsOpen] = useState(!!initial);
  const [coach, setCoach] = useState(initial?.coach ?? true);
  const [classicRounds, setClassicRounds] = useState<GameOptions["classicRounds"]>(initial?.classicRounds);
  const [target, setTarget] = useState<0 | 100 | 200 | 500>(
      initial?.target ?? 0,
    ),
    [turnSeconds, setTurnSeconds] = useState<0 | 60 | 120>(
      initial?.turnSeconds ?? 60,
    );
  const [name, setName] = useState(
      initial?.name ?? (locale === "zh-CN" ? "你" : "You"),
    ),
    [bots, setBots] = useState(initial?.bots ?? 1),
    [difficulty, setDifficulty] = useState<Difficulty>(
      initial?.difficulty ?? "easy",
    );
  const [style,setStyle]=useState("");
  const [room,setRoom]=useState(readRoom);
  const [badge,setBadge]=useState("");
  const [first,setFirst]=useState(0);
  const [notice,setNotice]=useState("");
  const names=locale==="zh-CN"?chineseSeats:seats;
  const opponents=names.map((_,i)=>names[(first+i)%3]).slice(0,bots);
  const suggested=suggestedLevel(history,name.trim(),difficulty);
  return (
    <main id="main-content" tabIndex={-1} className="page setup">
      <button className="text-button" onClick={onBack}>
        {t("← Back")}
      </button>
      <div className="eyebrow">{t("PULL UP A CHAIR")}</div>
      <h1>{t("Ready to play?")}</h1>
      <p>{t("Take your time. Choose your challenge.")}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          try{
            if(style) sessionStorage.setItem("runset.nextStyle",JSON.stringify({style,name:name.trim(),at:Date.now()}));
            else sessionStorage.removeItem("runset.nextStyle");
          }catch{ /* Optional preferences. */ }
          onStart(
            name.trim() || (locale === "zh-CN" ? "你" : "You"),
            bots,
            difficulty,
            { target, classicRounds, turnSeconds, coach },
            opponents,
          );
        }}
      >
        <label className="field-label" htmlFor="name">
          {t("What should we call you?")}
        </label>
        <input
          id="name"
          value={name}
          maxLength={24}
          onChange={(e) => setName(e.target.value)}
          autoComplete="nickname"
        />
        <details
          className="setup-options"
          open={optionsOpen}
          onToggle={(event) => setOptionsOpen(event.currentTarget.open)}
        >
          <summary>{t("More game options")}</summary>
          <div className="setup-options-content">
            <fieldset>
              <legend>{t("Computer opponents")}</legend>
              <div className="choices">
                {[1, 2, 3].map((n) => (
                  <button
                    type="button"
                    className={bots === n ? "choice active" : "choice"}
                    aria-pressed={bots === n}
                    key={n}
                    onClick={() => setBots(n)}
                  >
                    {n} {t(n === 1 ? "opponent" : "opponents")}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>{t("A little challenge?")}</legend>
              <div className="difficulty-choices">
                {(["easy", "normal", "hard"] as const).map((d, i) => (
                  <button
                    type="button"
                    className={difficulty === d ? "choice active" : "choice"}
                    aria-pressed={difficulty === d}
                    aria-describedby="difficulty-advice"
                    key={d}
                    onClick={() => setDifficulty(d)}
                  >
                    <strong>
                      {t(
                        ["Easy does it", "A fair match", "Table strategist"][i],
                      )}
                    </strong>
                    <span>
                      {t(
                        [
                          "New melds only. Room to learn.",
                          "New melds and additions. Practise connecting tiles.",
                          "Also tries rebuilding the table. Take your time.",
                        ][i],
                      )}
                    </span>
                  </button>
                ))}
              </div>
              <p
                id="difficulty-advice"
                className="difficulty-advice"
                role="status"
              >
                {t(
                  difficulty === "easy"
                    ? "Start here to learn groups and runs. Easy makes new melds and leaves existing table melds alone."
                    : difficulty === "normal"
                      ? "Try this when you want to practise adding tiles to existing groups and runs. Normal leaves their structure intact."
                      : "Try this when table rearrangements feel familiar. Hard also searches for ways to rebuild the table; a move is not guaranteed every turn.",
                )}
              </p>
              <p>{t("When the pool is empty and their usual moves run out, all computers also try additions and rearrangements to keep the game moving.")}</p>
              <details className="difficulty-guide">
                <summary>{t("Compare the opponents")}</summary>
                <p>{t("On equal additions, Juniper saves jokers, Atlas sheds high points and Cleo spreads tiles across melds.")}</p>
                {suggested!==difficulty && <button type="button" className="secondary" onClick={()=>setDifficulty(suggested)}>{t("Based on your last three rounds, try")} {t(suggested)}</button>}
                <table>
                  <caption>{t("Moves after the 30-point opening")}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t("Level")}</th>
                      <th scope="col">{t("New melds")}</th>
                      <th scope="col">{t("Add tiles")}</th>
                      <th scope="col">{t("Split / join")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(["easy", "normal", "hard"] as const).map((d) => (
                      <tr key={d}>
                        <th scope="row">{t(d)}</th>
                        {[true, d !== "easy", d === "hard"].map((yes, i) => (
                          <td key={i}>
                            <span aria-label={t(yes ? "Yes" : "No")}>
                              {yes ? "✓" : "—"}
                            </span>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p>
                  {t(
                    "All opponents follow the same rules and cannot see your rack. Hints can help with table rearrangements on every difficulty.",
                  )}
                </p>
                <p>
                  {t(
                    "Normal and Hard can find the same move. Choose the style you enjoy; you can change it when starting a fresh game.",
                  )}
                </p>
              </details>
            </fieldset>
            <fieldset>
              <legend>{t("How long would you like to play?")}</legend>
              <label className="field-label" htmlFor="match-length">
                {t("Game length")}
              </label>
              <select
                id="match-length"
                value={classicRounds ? -classicRounds : target}
                onChange={(e) => {
                  const value = Number(e.target.value);
                  setClassicRounds(value < 0 ? -value as 1 | 2 | 3 : undefined);
                  setTarget(value > 0 ? value as 100 | 200 | 500 : 0);
                }}
              >
                <option value={0}>{t("One game")}</option>
                {[1,2,3].map(n => <option key={n} value={-n}>{t(n===1 ? "Classic series · 1 round" : `Classic series · ${n} rounds`)}</option>)}
                <option value={100}>{t("Match · first to 100 points")}</option>
                <option value={200}>{t("Match · first to 200 points")}</option>
                <option value={500}>{t("Match · first to 500 points")}</option>
              </select>
              <p className="muted">{t("Score-target matches are an optional RunSet format. Classic scoring applies to each game.")}</p>
              <p className="muted">{t(`Classic series: ${classicRounds ? classicRounds * (bots + 1) : bots + 1} games. Most game wins takes the series; points break a tie. Equal wins and points share victory.`)}</p>
            </fieldset>
            <fieldset>
              <legend>{t("Turn timer")}</legend>
              <label className="field-label" htmlFor="turn-timer">
                {t("Time per turn")}
              </label>
              <select
                id="turn-timer"
                value={turnSeconds} disabled={style==="easy"}
                onChange={(e) =>
                  setTurnSeconds(Number(e.target.value) as 0 | 60 | 120)
                }
              >
                <option value={0}>
                  {t("No timer · relaxed play")}
                </option>
                <option value={60}>{t("1 minute")}</option>
                <option value={120}>{t("2 minutes · relaxed play")}</option>
              </select>
              {turnSeconds > 0 && (
                <p className="muted">
                  {t(
                    "Classic uses one-minute turns. An unfinished invalid turn is restored with up to three penalty tiles; otherwise expiry draws one tile or passes. The clock keeps running away from the game.",
                  )}
                </p>
              )}
            </fieldset>
            <details className="difficulty-guide">
              <summary>{t("My game room")}</summary>
              <label>{t("Playing style")}
                <select value={style} onChange={e=>{
                  const value=e.target.value;
                  setStyle(value);
                  if(value==="easy"){setTurnSeconds(0);setCoach(true);}
                  if(value==="expert") setCoach(false);
                }}>
                  <option value="">{t("Keep current view")}</option>
                  <option value="easy">{t("Relaxed · untimed with guidance")}</option>
                  <option value="classic">{t("Classic · balanced controls")}</option>
                  <option value="expert">{t("Advanced · Focus")}</option>
                  <option value="saved">{t("My saved table")}</option>
                </select>
              </label>
              <label>{t("First opponent")}
                <select value={first} onChange={e=>setFirst(Number(e.target.value))}>
                  {names.map((n,i)=><option value={i} key={n}>{n}</option>)}
                </select>
              </label>
              <p>{opponents.join(" · ")}</p>
              <label>{t("Profile picture")}
                <select value={badge} onChange={e=>setBadge(e.target.value)}>
                  {badges.map(b=><option key={b} value={b}>{b||"—"}</option>)}
                </select>
              </label>
              <button className="secondary" disabled={!name.trim()} type="button" onClick={()=>{
                const saved={name:name.trim(),bots,difficulty,target,classicRounds,turnSeconds,coach,first,badge,style};
                try{localStorage.setItem(roomKey,JSON.stringify(saved));setRoom(saved);setNotice("Favourite saved");}
                catch{setNotice("Could not save favourite");}
              }}>{t("Save game setup")}</button>
              {room && <>
                <button type="button" className="secondary" onClick={()=>{
                  setStyle(room.style??"");setName(room.name);setBots(room.bots);setDifficulty(room.difficulty);
                  setTarget(room.target);setClassicRounds(room.classicRounds);setTurnSeconds(room.turnSeconds);
                  setCoach(room.coach);setFirst(room.first);setBadge(room.badge);setNotice("Favourite restored");
                }}>{t("Restore game setup")} · {room.badge} {room.name}</button>
                <button type="button" className="text-button" onClick={()=>{
                  try{localStorage.removeItem(roomKey);setRoom(undefined);setNotice("Favourite removed");}
                  catch{setNotice("Could not save favourite");}
                }}>{t("Remove favourite")}</button>
              </>}
              <span role="status">{t(notice)}</span>
            </details>
            <label className="setup-coach">
              <input
                type="checkbox"
                checked={coach}
                onChange={(e) => setCoach(e.target.checked)}
              />
              {t("Show first-game guidance")}
            </label>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setStyle("");setFirst(0);setBots(1);
                setDifficulty("easy");
                setTarget(0);
                setClassicRounds(undefined);
                setTurnSeconds(0);
                setCoach(true);
              }}
            >
              {t("Use gentle defaults")}
            </button>
          </div>
        </details>
        <p className="setup-summary" aria-live="polite">
          {bots} {t(bots === 1 ? "opponent" : "opponents")} · {t(difficulty)} ·{" "}
          {classicRounds ? t(classicRounds===1 ? "Classic series · 1 round" : `Classic series · ${classicRounds} rounds`) : target ? `${target} ${t("points")}` : t("One game")} ·{" "}
          {turnSeconds ? `${turnSeconds} ${t("seconds")}` : t("No timer")} ·{" "}
          {t(coach ? "Guidance on" : "Guidance off")}
        </p>
        {hasSave && (
          <p className="muted">
            {t("Starting a new game replaces your saved round.")}
          </p>
        )}
        <button className="primary" type="submit">
          {t("Deal the tiles ")}
          <span>→</span>
        </button>
      </form>
    </main>
  );
}
