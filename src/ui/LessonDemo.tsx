import { useRef, useState } from "react";
import { useI18n } from "../i18n/I18n";
import type { Lesson } from "../engine/practice";
import { TileArt } from "./TileFace";
import "./LessonDemo.css";

type Frame = { table: number[][]; rack?: number[]; note?: string };
type Example = { before: Frame; after: Frame; why: string };
const tens = [9, 35, 61], run = [0, 1, 2], opening = [tens, run];
const replaced = { table: [[3, 4, 5, 104]], rack: [30, 56] };

function example(lesson: Lesson, step: number, jokerReplaced: boolean): Example {
  if (lesson === "jokers") {
    if (jokerReplaced) return {
      before: replaced,
      after: { table: [[3, 4, 5], [104, 30, 56]] },
      why: "Move the joker from the end of the run to make a new group with the blue and orange fives.",
    };
    return {
      before: { table: [[3, 104, 5]], rack: [4, 30, 56] },
      after: replaced,
      why: "Add red 5 to the run. The joker moves to the end as red 7. Next, reuse it before ending your turn.",
    };
  }
  if (lesson === "rearrange") return {
    before: { table: [[0, 1, 2, 3, 4]], rack: [5, 6] },
    after: { table: [run, [3, 4, 5, 6]] },
    why: "Leave three tiles in the first run. The second run starts at red 4.",
  };
  switch (step) {
    case 0: return {
      before: { table: [], rack: tens },
      after: { table: [tens] },
      why: "Three different colours, all tens. This group earns 30 points.",
    };
    case 1: return {
      before: { table: [tens], rack: run },
      after: { table: opening },
      why: "One colour, with no gaps. The numbers go up by one.",
    };
    case 2: return {
      before: { table: opening, note: "10 + 10 + 10 = 30" },
      after: { table: opening, note: "30 + (1 + 2 + 3) = 36" },
      why: "The tens earn 30 points and the run earns 6. Both are complete, so you can end the turn.",
    };
    case 3: return {
      before: { table: opening, note: "Your turn" },
      after: { table: opening, note: "Juniper’s turn" },
      why: "End turn keeps both sets on the table. Juniper plays next.",
    };
    case 4: case 5: {
      const opponent = step === 4;
      return {
        before: { table: opening, note: opponent ? "Juniper’s turn" : "Your turn" },
        after: { table: opening, note: opponent ? "Juniper draws one. Your turn." : "You draw one. Juniper plays next." },
        why: "Drawing adds a hidden tile to the player’s rack and ends the turn. The table stays the same.",
      };
    }
    default: return {
      before: { table: [...opening, [12]] },
      after: { table: opening, rack: [12] },
      why: "The single 13 cannot stand alone. Reset puts it back on your rack without a penalty.",
    };
  }
}

export function LessonDemo({ lesson, step, jokerReplaced }: {
  lesson: Lesson; step: number; jokerReplaced: boolean;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const [after, setAfter] = useState(false);
  const demo = example(lesson, step, jokerReplaced);
  const frame = after ? demo.after : demo.before;
  return <>
    <button className="text-button" onClick={() => {
      setAfter(false);
      ref.current?.showModal();
    }}>{t("Show me this step")}</button>
    <dialog ref={ref} className="lesson-demo" aria-label={t("Show me this step")}>
      <button className="text-button" onClick={() => ref.current?.close()}>{t("Back to practice")}</button>
      <div aria-live="polite" aria-atomic="true">
        <h2>{t(after ? "After move" : "Before move")}</h2>
        {frame.table.length > 0 && <>
          <strong>{t("On the table")}</strong>
          <div className="demo-rows">{frame.table.map((ids, i) => <TileArt key={i} ids={ids}/>)}</div>
        </>}
        {frame.rack && <>
          <strong>{t("Your rack")}</strong>
          <div className="demo-rows demo-rack"><TileArt ids={frame.rack}/></div>
        </>}
        {frame.note && <p className="demo-note">
          {after && lesson === "basics" && (step === 4 || step === 5) && <span aria-hidden="true">+1 </span>}
          {t(frame.note)}
        </p>}
        <p>{t(demo.why)}</p>
      </div>
      <button className="secondary" onClick={() => setAfter(!after)}>{t(after ? "Before move" : "Show result")}</button>
    </dialog>
  </>;
}
