import {useTurnVoice} from "./useTurnVoice";
import clips from "../lib/narration.json";
import {pairDraft} from "../lib/felt";
import {tiles} from "../engine/tiles";
import "./GameLayout.css";
import "./Tabletop.css";
import { useSeatPlay } from "./useSeatPlay";
import { useBoard, type BoardSlots } from "./useBoard";
import { TableProfile, finishes,readFavourite,type Favourite } from "./TableProfile";
import { PlanningStrip } from "./PlanningStrip";
import "./GameStates.css";
import { useI18n } from "../i18n/I18n";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
} from "react";
import { type GameState, type Action, reducer, turnCheck, reviewingBlocked } from "../engine/game";
import { inspectMeld } from "../engine/meld";
import { explainMeld, narrateMove, type Hint } from "../engine/coaching";
import { runPlanner } from "../lib/planner";
import { suggestedDestinations, turnGuidance } from "../lib/guidance";
import { Tile } from "./Tile";
import { MoveReview } from "./MoveReview";
import { MeldInspector } from "./MeldInspector";
import { HintPreview } from "./HintPreview";
import { ConfirmDialog } from "./ConfirmDialog";
import { Companion } from "./Companion";
import { ReadAloud } from "./ReadAloud";
import { useTileFeedback } from "./useTileFeedback";
import { sound } from "../lib/sound";
import { placementFeedback } from "../lib/placementFeedback";
import { rackGroups } from "../lib/rackGroups";
import { orderedRack } from "../lib/rackOrder";
import { useRackOrder } from "./useRackOrder";
import { RackOrganizer } from "./RackOrganizer";
import { useTouchClick } from "./useTouchClick";
import { BoardFinder } from "./BoardFinder";
import { moveHelp, type MoveHelpData } from "../lib/moveHelp";
import { MoveHelp } from "./MoveHelp";
import { OpponentGuide } from "./OpponentGuide";
import { TableOverview } from "./TableOverview";
import {
  orderedTable,
  readTableOrder,
  type TableOrder,
} from "../lib/tableOrder";
import { TableArrangement } from "./TableArrangement";
import { TileArt } from "./TileFace";
import { recentTurns, type PublicTurn } from "../lib/recentTurns";
import { useRecentTurns } from "./useRecentTurns";
const RecentTurns = lazy(() => import("./RecentTurns"));
const PositionPractice = lazy(() =>
  import("./PositionPractice").then((m) => ({ default: m.PositionPractice })),
);
export function Game({
  game: s,
  replayEpoch = 0,
  dispatch:sendAction,
  onHelp,
  onBreak,
  suggested = [],
  coaching = true,
  coachTarget,
  onSelectionChange,
  saveLabel,
  narrate = false,
  touch = false,
  lessonAction,
  autoScrollLessonAction = true,
  muted = true,
  embedded = false,
  practiceEndCheck = false,
  positionCopy = false,
}: {
  game: GameState;
  replayEpoch?: number;
  dispatch: (a: Action) => void;
  onHelp: () => void;
  onBreak?: (signal: AbortSignal) => Promise<void>;
  suggested?: number[];
  coaching?: boolean;
  coachTarget?: string;
  onSelectionChange?: (ids: number[]) => void;
  saveLabel?: string;
  narrate?: boolean;
  touch?: boolean;
  lessonAction?: { label: string; onClick: () => void };
  autoScrollLessonAction?: boolean;
  muted?: boolean;
  embedded?: boolean;
  practiceEndCheck?: boolean;
  positionCopy?: boolean;
}) {
  const { t, locale } = useI18n();
  useRecentTurns(s, replayEpoch, coaching && !positionCopy);
  const feedbackRoot = useRef<HTMLElement>(null);
  const [practiceRequest, setPracticeRequest] = useState<{
    source: GameState;
    opener: HTMLButtonElement | null;
    guidance?: Pick<MoveHelpData, "reason" | "next">;
  } | null>(null);
  const practiceOpener = useRef<HTMLButtonElement>(null);
  const themes=finishes;
  const [felt,setFelt]=useState(()=>{
    try { const stored=localStorage.getItem("runset.felt"); if(stored && themes.includes(stored)) return stored; }
    catch { /* Use the default finish. */ }
    return themes[0];
  });
  const [digits,setDigits]=useState(()=>{
    try { const saved=localStorage.getItem("runset.numerals"); if(saved==="large" || saved==="largest") return saved; }
    catch { /* Use normal tile numbers. */ }
    return "auto";
  });
  const [activeMeld,setActiveMeld]=useState<string>();
  const [immersive,setImmersive]=useState(()=>{
    try {return sessionStorage.getItem("runset.focus")==="true";} catch {return false;}
  });
  const [lowPower,setLowPower]=useState(()=>{
    try {return localStorage.getItem("runset.lowPower")==="true";} catch {return false;}
  });
  const [haptic,setHaptic]=useState(()=>{
    try {return localStorage.getItem("runset.haptic")==="true";} catch {return false;}
  });
  const [assistance,setAssistance]=useState(()=>{
    try {return localStorage.getItem("runset.assist")==="true";} catch {return false;}
  });
  const [confirmDraw,setConfirmDraw]=useState(()=>{
    try {return localStorage.getItem("runset.confirmDraw")==="true";} catch {return false;}
  });
  const [drawRequest,requestDraw]=useState<GameState>();
  const drawReady=useRef(0);
  const askDraw=()=>{drawReady.current=performance.now()+350;requestDraw(s);};
  const [showPlan,setShowPlan]=useState(false);
  const [tidied,setTidied]=useState(false);
  const [tidyFit,setTidyFit]=useState(false);
  const [zoom, setZoom] = useState(()=>{
    try {const saved=localStorage.getItem("runset.zoom"); if(saved && ["fit","100","125","150"].includes(saved)) return saved;}
    catch { /* Use readable defaults. */ }
    return "100";
  });
  const [fitAll,setFitAll]=useState(false);
  const displayedZoom=fitAll || (tidied && tidyFit) ? "fit" : zoom;
  const zoomRef=useRef(zoom); zoomRef.current=displayedZoom;
  const chooseZoom=(level:string)=>{
    setFitAll(false); setTidyFit(false); setZoom(level);
    try {localStorage.setItem("runset.zoom",level);} catch { /* Session only. */ }
  };
  const [boardStyle, setBoardStyle] = useState(() => {
    try { return localStorage.getItem("runset.boardStyle") !== "classic"; }
    catch { return true; }
  });
  const tabletop = coaching && !embedded && !positionCopy && boardStyle;
  const effect=useRef<HTMLAudioElement|null>(null);
  const playFelt=(cue:"place"|"shuffle")=>{
    if(!tabletop || muted || lowPower || document.hidden) return;
    effect.current?.pause();
    const clip=new Audio("/"+cue+".wav");
    effect.current=clip;
    clip.volume=0.48;
    void clip.play().catch(()=>{});
  };
  useEffect(()=>()=>effect.current?.pause(),[muted,lowPower,tabletop]);
  useLayoutEffect(()=>{
    if(!tabletop || s.players[s.current].bot || lowPower || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const key="runset.rackArrival";
    const rack=s.turnStart.rack;
    try{
      const identity=[s.seed,s.match?.round].join("/");
      const previous=JSON.parse(sessionStorage.getItem(key)??"null");
      sessionStorage.setItem(key,JSON.stringify({identity,count:rack.length}));
      if(previous?.identity!==identity || !Number.isInteger(previous.count) || previous.count<0 || rack.length<=previous.count) return;
      for(const id of rack.slice(previous.count)){
        feedbackRoot.current?.querySelector('.rack [data-tile-id="'+id+'"]')?.animate(
          [{translate:"12px -6px",opacity:.65},{translate:"0 0",opacity:1}],{duration:320,easing:"ease-out"});
      }
    }catch{ /* Optional visual cue. */ }
  },[s.turnStart,tabletop,lowPower]);
  const dealt=useRef(false);
  useLayoutEffect(()=>{
    if(dealt.current || s.turn!==1 || s.table.length || s.history?.length || !tabletop || lowPower ||
       !matchMedia("(min-width:960px) and (orientation:landscape) and (prefers-reduced-motion:no-preference)").matches) return;
    dealt.current=true;
    feedbackRoot.current?.querySelectorAll<HTMLElement>(".rack-tiles .tile,.seat-backs i").forEach((tile,i)=>{
      tile.animate([{translate:"-9px -4px",rotate:"-4deg",opacity:.7},{translate:"0 0",rotate:"0deg",opacity:1}],
        {duration:210,delay:i*10,easing:"ease-out",fill:"backwards"});
    });
  },[s.turn,tabletop,lowPower]);
  const lastPool=useRef(s.pool.length);
  useEffect(()=>{
    const drawn=lastPool.current>s.pool.length;
    lastPool.current=s.pool.length;
    if(!drawn || !tabletop || lowPower || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    feedbackRoot.current?.querySelectorAll(".pool-count strong,.strip-pool").forEach(el=>
      el.animate([{transform:"translateY(-3px) rotate(-5deg)"},{transform:"none"}],{duration:280,easing:"ease-out"}));
    if(!s.players[(s.current+s.players.length-1)%s.players.length].bot)
      feedbackRoot.current?.querySelector(".rack-tiles")?.animate([{translate:"0 3px"},{translate:"0 0"}],{duration:260,easing:"ease-out"});
  },[s.pool.length,tabletop,lowPower]);
  useSeatPlay(feedbackRoot,s,tabletop && !lowPower,muted,replayEpoch);
  const [tableOrder, setTableOrder] = useState<TableOrder>(readTableOrder);
  const displayTable = useMemo(
    () => orderedTable(s.table, coaching ? tableOrder : "placed"),
    [s.table, coaching, tableOrder],
  );
  useEffect(() => setPracticeRequest(null), [s]);
  const undoAction = useRef<HTMLButtonElement>(null);
  const resetAction = useRef<HTMLButtonElement>(null);
  const [breaking, setBreaking] = useState(false);
  const breakRequest = useRef<AbortController | null>(null);
  useEffect(() => () => breakRequest.current?.abort(), []);
  const [menuReady,prepareMenu]=useState(false);
  const [focused, setFocused] = useState<number | null>(null);
  const rackRef = useRef<HTMLDivElement>(null);
  const focusRack = () => {
    const owner = document.activeElement;
    requestAnimationFrame(() => {
      // A lesson heading, newer player focus or another dialog owns the next key.
      const dialog = document.querySelector("dialog[open]");
      if (
        (dialog && !dialog.contains(rackRef.current)) ||
        (document.activeElement !== owner &&
          !(document.activeElement === document.body && owner && !owner.isConnected))
      ) return;
      rackRef.current
        ?.querySelector<HTMLButtonElement>('button[tabindex="0"]')
        ?.focus({ preventScroll: true });
    });
  };
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    if (!s.turnSeconds) return;
    const timer = setInterval(() => setClock(Date.now()), 500);
    return () => clearInterval(timer);
  }, [s.turnSeconds]);
  const [expanded, setExpanded] = useState(false),
    [tableView, setTableView] = useState<"normal" | "wide">(() => {
      try {
        return coaching &&
          localStorage.getItem("runset.tableExpanded") === "true"
          ? "wide"
          : "normal";
      } catch {
        return "normal";
      }
    });
  const viewButton = useRef<HTMLSelectElement>(null);
  const actionBubble=useRef<HTMLDivElement>(null);
  const [quiet,setQuiet]=useState(false);
  const [folded,foldRack]=useState(false);
  const [rackHidden, setRackHidden] = useState(false);
  useEffect(()=>foldRack(false),[tableView,immersive,s.current]);
  const previousView = useRef(tableView);
  const lessonButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (coaching) {
      try {
        localStorage.setItem(
          "runset.tableExpanded",
          String(tableView === "wide"),
        );
      } catch {
        /* Optional view preference. */
      }
    }
    if (previousView.current === "wide" && tableView === "normal") {
      setRackHidden(false);
      requestAnimationFrame(() => {
        viewButton.current?.focus({ preventScroll: true });
        viewButton.current?.scrollIntoView({ block: "nearest" });
      });
    }
    previousView.current = tableView;
    if (tableView !== "wide") return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const exitOnEscape = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        document.querySelector("dialog[open]") ||
        (event.target instanceof Element &&
          event.target.closest("input,textarea,select") &&
          event.target !== viewButton.current)
      )
        return;
      event.preventDefault();
      setTableView("normal");
    };
    window.addEventListener("keydown", exitOnEscape);
    return () => {
      window.removeEventListener("keydown", exitOnEscape);
      document.body.style.overflow = before;
    };
  }, [tableView, coaching]);
  useLayoutEffect(() => {
    if (lessonAction && autoScrollLessonAction)
      lessonButton.current?.scrollIntoView({ block: "nearest" });
  }, [lessonAction?.label, autoScrollLessonAction]);
  const tableRef = useRef<HTMLElement>(null);
  const hintRef = useRef<HTMLElement>(null);
  const hintButton = useRef<HTMLButtonElement>(null);
  const [hint, setHint] = useState<Hint | null>(null),
    [planning, setPlanning] = useState(false);
  const [preview, setPreview] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    if (hint) hintRef.current?.scrollIntoView({ block: "nearest" });
  }, [hint]);
  useEffect(() => {
    setHint(null);
    setPreview(false);
    setPlanning(false);
    return () => request.current?.abort();
  }, [s]);
  const askHint = () => {
    const controller = new AbortController();
    request.current?.abort();
    request.current = controller;
    setPlanning(true);
    runPlanner(s, "hint", controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setHint(value);
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setHint({ table: null, used: [], message: error.message });
      })
      .finally(() => {
        if (!controller.signal.aborted) setPlanning(false);
      });
  };
  const [selected, setSelected] = useState<number[]>([]);
  // Replay only commands observed during this turn. Every redo goes through
  // the same reducer and validator as the original action.
  type TurnEdit = {action:Action; slots:BoardSlots};
  const past=useRef<TurnEdit[]>([]),future=useRef<TurnEdit[]>([]);
  const submitted=useRef<{before:GameState;action:Action;redo:boolean}|undefined>(undefined);
  const dispatch=(action:Action,redo=false)=>{
    if(coaching && !embedded && !positionCopy) submitted.current={before:s,action,redo};
    sendAction(action);
  };
  useLayoutEffect(()=>{
    const entry=submitted.current;
    if(!entry || entry.before===s) return;
    submitted.current=undefined;
    const {before,action,redo}=entry;
    if(before.seed!==s.seed || before.turn!==s.turn || action.type==="resetTurn"){
      if(action.type==="resetTurn" && before.seed===s.seed && before.turn===s.turn)
        board.resetSlots(s.table);
      past.current=[];future.current=[];setCanRedo(false);return;
    }
    if(action.type==="undo" && before.history?.length){
      const last=past.current.pop();
      if(last) future.current.push({action:last.action,slots:board.exchangeSlots(s.table,last.slots)});
      else future.current=[];
    }else if((action.type==="move" || action.type==="applyPlan") && s.history?.length &&
      (s.history.length!==(before.history?.length??0) || JSON.stringify(s.table)!==JSON.stringify(before.table))){
      // Capture disappearing slots before useBoard prunes the committed table.
      const slots=board.exchangeSlots(s.table,redo ? future.current.at(-1)?.slots : undefined);
      past.current.push({action,slots});
      if(past.current.length>100) past.current.shift();
      if(redo) future.current.pop();else future.current=[];
    }
    setCanRedo(future.current.length>0);
  },[s]);
  const [canRedo,setCanRedo]=useState(false);
  const redoMove=()=>{
    const action=future.current.at(-1)?.action;
    if(action && myTurn){clearSelection();dispatch(action,true);}
  };
  const pendingPlacement = useRef<{
    before: GameState;
    ids: number[];
    target: string;
  } | null>(null);
  const [blockedMove, setBlockedMove] = useState<{
    state: GameState;
    ids: number[];
  } | null>(null);
  const [placement, setPlacement] =
    useState<ReturnType<typeof placementFeedback>>(null);
  useEffect(() => {
    const pending = pendingPlacement.current;
    if (!pending) {
      setPlacement(null);
      setBlockedMove((old) => (old?.state === s ? old : null));
      return;
    }
    if (pending.before === s) return;
    pendingPlacement.current = null;
    const result = placementFeedback(
      pending.before,
      s,
      pending.ids,
      pending.target,
    );
    setPlacement(result);
    if (result) {
      setBlockedMove(null);
      if(result.group) playFelt("place");
      if(tabletop && haptic) navigator.vibrate?.(15);
    }
    if (
      !result &&
      pending.before.seed === s.seed &&
      pending.before.turn === s.turn &&
      pending.before.current === s.current
    ) {
      setBlockedMove({ state: s, ids: [...pending.ids] });
      setSelected(pending.ids);
      onSelectionChange?.(pending.ids);
    }
  }, [s, onSelectionChange]);
  const placementMessage = placement
    ? placement.group
      ? `Placed ${placement.count} in group/run ${placement.index + 1}.`
      : `Returned ${placement.count} to rack.`
    : "";
  const p = s.players[s.current],
    human = s.players.find((x) => !x.bot)!,
    myTurn = !p.bot && !reviewingBlocked(s),
    check = useMemo(() => turnCheck(s), [s]),
    dirty = useMemo(
      () => JSON.stringify(s.table) !== JSON.stringify(s.turnStart.table),
      [s],
    );
  const expiryAction = !s.pool.length ? "pass" : dirty && !check.valid ? "draw up to 3" : "draw one";
  const activeSelected = selected.filter(
    (id) =>
      human.rack.includes(id) || s.table.some((m) => m.tiles.includes(id)),
  );
  const turnStage = !myTurn
    ? "waiting"
    : dirty && !check.valid
      ? "unfinished"
      : activeSelected.length
        ? "selected"
        : check.valid && check.played.length
        ? "ready"
        : dirty
          ? "rearranged"
          : "start";
  const helpData = useMemo(
    () => moveHelp(s, blockedMove?.state === s ? blockedMove.ids : undefined),
    [s, blockedMove],
  );
  const [rackOrder, rememberRackOrder] = useRackOrder();
  const [orderNotice, setOrderNotice] = useState("");
  const [findNotice, setFindNotice] = useState<{
    kind: "selected" | "latest" | "help" | "overview";
    index: number;
    total: number;
  } | null>(null);
  const ordered = coaching
    ? orderedRack(human.rack, rackOrder, s.seed)
    : human.rack;
  const rackKey="runset.rackLayout";
  const [layout,setLayout]=useState(()=>{
    const fallback={pins:[] as number[],locked:false,gaps:[] as number[],rows:0};
    try {
      const data=JSON.parse(localStorage.getItem(rackKey)??"null");
      if(data?.seed===s.seed && data.round===s.match?.round && Array.isArray(data.gaps) &&
        data.gaps.length<=106 && data.gaps.every(Number.isInteger) && [0,1,2,3].includes(data.rows))
        return {pins:Array.isArray(data.pins) && data.pins.length<=106 && data.pins.every(Number.isInteger)?[...new Set<number>(data.pins)]:[],locked:data.locked===true,gaps:data.gaps as number[],rows:Number(data.rows)};
    } catch { /* Ignore invalid preferences. */ }
    return fallback;
  });
  const pins=tabletop?layout.pins.filter(id=>ordered.includes(id)):[];
  const displayRack=pins.length?[...pins,...ordered.filter(id=>!pins.includes(id))]:ordered;
  const changeLayout=(patch:Partial<typeof layout>)=>{
    const next={...layout,...patch}; setLayout(next);
    try {localStorage.setItem(rackKey,JSON.stringify({...next,seed:s.seed,round:s.match?.round}));} catch { /* Session only. */ }
  };
  const saveOrder = (
    mode: "manual" | "color" | "number",
    ids: number[] = [],
  ) => {
    if(tabletop && layout.locked) return;
    if(mode!=="manual" && layout.gaps.length) changeLayout({gaps:[]});
    if(mode==="manual") playFelt("shuffle");
    else if(tabletop) sound("draw",muted);
    const saved = rememberRackOrder({ seed: s.seed, mode, ids });
    setOrderNotice(
      saved
        ? "Rack order remembered."
        : "Rack order changed for this view, but could not be remembered on this device.",
    );
  };
  const autoKey="runset.autoGroup";
  const [autoGroup,setAutoGroup]=useState(()=>{
    try{return localStorage.getItem(autoKey)==="yes";}catch{return false;}
  });
  useEffect(()=>{
    if(!tabletop || !myTurn || !autoGroup || !coaching) return;
    const signature=[s.seed,s.match?.round,...s.turnStart.rack].join("/");
    try{
      const last=localStorage.getItem(autoKey+".rack");
      if(last===signature) return;
      localStorage.setItem(autoKey+".rack",signature);
      if(!last?.startsWith([s.seed,s.match?.round,""].join("/")) || layout.locked || dirty || last.split("/").length>=s.turnStart.rack.length+2) return;
      const groups=rackGroups(human.rack);
      rememberRackOrder({seed:s.seed,mode:"manual",ids:groups.ids});
      changeLayout({gaps:groups.gaps});
    }catch{ /* Storage unavailable. */ }
  },[autoGroup,myTurn,tabletop,s.turnStart,layout.locked]);
  const selectionKey = activeSelected.join(",");
  useTileFeedback(
    feedbackRoot,
    s,
    [tableView, rackHidden, expanded, touch, locale, selectionKey, !!hint,lowPower].join(
      "|",
    ),
  );
  const destinations = useMemo(
    () =>
      coaching
        ? suggestedDestinations(
            s,
            selectionKey ? selectionKey.split(",").map(Number) : [],
          )
        : [],
    [s, selectionKey, coaching],
  );
  const guidance = turnGuidance(s, activeSelected, destinations);
  const turnLabel = reviewingBlocked(s) ? "Checking for legal plays…" : turnStage === "waiting"
    ? "Opponent turn"
    : turnStage === "unfinished"
      ? "Unfinished turn"
      : turnStage === "selected"
        ? guidance.openingTableSelection
          ? "Open with rack tiles"
          : "Choose where to place"
        : turnStage === "ready"
          ? "Ready to end turn"
          : turnStage === "rearranged"
            ? "Play a rack tile"
            : s.pool.length ? "Choose tiles or draw" : "Choose tiles or pass";
  useEffect(() => {
    if (myTurn && !embedded) focusRack();
  }, [s.turn, myTurn, embedded]);
  const clearSelection = () => {
    lastTap.current=null;
    setSelected([]);
    onSelectionChange?.([]);
  };
  const lastTap=useRef<{id:number;time:number;before:number[]} | null>(null);
  const [lens,setLens]=useState<number>();
  useEffect(()=>{
    lastTap.current=null;
    setLens(undefined);
  },[s]);
  useEffect(()=>{
    if(lens===undefined) return;
    const hide=()=>setLens(undefined);
    const timer=window.setTimeout(hide,3000);
    window.addEventListener("pointerdown",hide,true);
    window.addEventListener("keydown",hide,true);
    return ()=>{
      clearTimeout(timer);
      window.removeEventListener("pointerdown",hide,true);
      window.removeEventListener("keydown",hide,true);
    };
  },[lens]);
  const handleSelect = useCallback(
    (id: number) => {
      if (myTurn) {
        const tap=lastTap.current;
        const now=performance.now();
        if(tabletop && matchMedia("(min-width:960px) and (orientation:landscape)").matches){
          if(tap?.id===id && now-tap.time<320){
            lastTap.current=null;
            setSelected(tap.before); onSelectionChange?.(tap.before);
            setLens(id);
            return;
          }
          lastTap.current={id,time:now,before:selected};
        }
        pendingPlacement.current = null;
        setPlacement(null);
        setBlockedMove(null);
        sound("select", muted);
        const next = selected.includes(id)
          ? selected.filter((v) => v !== id)
          : [...selected, id];
        setSelected(next);
        onSelectionChange?.(next);
      }
    },
    [selected, myTurn, muted, onSelectionChange,tabletop],
  );
  // A stable callback lets unchanged memoised tiles skip selection renders.
  const currentSelect=useRef(handleSelect);
  useLayoutEffect(()=>{currentSelect.current=handleSelect;},[handleSelect]);
  const select=useCallback((id:number)=>currentSelect.current(id),[]);
  const dragTile = useCallback(() => {
    pendingPlacement.current = null;
    setPlacement(null);
    setBlockedMove(null);
  }, []);
  const move = (target: string, ids = activeSelected) => {
    if (!myTurn) return;
    setPlacement(null);
    setBlockedMove(null);
    pendingPlacement.current = coaching
      ? { before: s, ids: [...ids], target }
      : null;
    dispatch({ type: "move", ids, target });
    clearSelection();
  };
  const rowChoice=layout.rows || undefined;
  const setTwoRows=(two:boolean)=>changeLayout({rows:two?2:1});
  const [autoRows, setAutoRows] = useState(false);
  const rows=rowChoice ?? (autoRows?2:1);
  const twoRows=rows===2;
  const reorder = (id:number, to:number) => {
    if (!myTurn || !displayRack.includes(id) || id===to) return;
    const group=activeSelected.includes(id) ? displayRack.filter(tile=>activeSelected.includes(tile)) : [id];
    if(group.includes(to)) return;
    const ids=displayRack.filter(tile=>!group.includes(tile));
    const index=ids.indexOf(to);
    ids.splice(index<0 ? ids.length : index,0,...group);
    saveOrder("manual",ids);
  };
  const planIdentity=[s.seed,s.match?.round,s.turn].join("/");
  const setPreset=(mode:"easy"|"classic"|"expert")=>{
    const easy=mode==="easy", focus=mode==="expert";
    setSimpleTable(easy); setAssistance(easy); setConfirmDraw(easy);
    setDigits(easy?"largest":"auto");
    setImmersive(focus); setRackHidden(false); setTableView(focus?"wide":"normal");
    setFitAll(false); setTidied(false); chooseZoom(focus?"fit":"100");
    const menu=feedbackRoot.current?.querySelector<HTMLDetailsElement>(".more-actions");
    if(menu) menu.open=false;
    try {
      sessionStorage.setItem("runset.focus",String(focus));
      for(const [key,value] of Object.entries({simpleTable:easy,assist:easy,confirmDraw:easy,numerals:easy?"largest":"auto"}))
        localStorage.setItem("runset."+key,String(value));
    } catch { /* Preserve in-memory choices. */ }
  };
  const [pauseBots,setPauseBots]=useState(()=>{
    try{return localStorage.getItem("runset.pauseBots")==="true";}catch{return false;}
  });
  const [lastMove,showLastMove]=useState(false);
  const latestMove=recentTurns(s,replayEpoch).at(-1);
  const [plans,setPlans]=useState<number[][]>(()=>{
    if(!tabletop || !myTurn) return [];
    try {
      const saved=JSON.parse(sessionStorage.getItem("runset.plans")??"null");
      if(saved?.identity!==planIdentity || !Array.isArray(saved.groups) || saved.groups.length>106 ||
        !saved.groups.every((g:unknown)=>Array.isArray(g) && g.length>0 && g.length<=106)) return [];
      const ids=saved.groups.flat();
      if(new Set(ids).size===ids.length && ids.every((id:number)=>human.rack.includes(id))) return saved.groups;
    }catch{ /* Ignore malformed or unavailable plans. */ }
    return [];
  });
  useEffect(()=>{
    if(!tabletop || !myTurn) return;
    try{
      if(plans.length) sessionStorage.setItem("runset.plans",JSON.stringify({identity:planIdentity,groups:plans}));
      else sessionStorage.removeItem("runset.plans");
    }catch{ /* Private planning works without storage. */ }
  },[plans,planIdentity,tabletop,myTurn]);
  const batch=useMemo(()=>{
    if(!plans.length || !myTurn || plans.flat().some(id=>!human.rack.includes(id))) return null;
    const table=[...s.table];
    let index=0;
    for(const group of plans){
      while(table.some(m=>m.id==="plan-"+index)) index++;
      table.push({id:"plan-"+index++,tiles:group});
    }
    const trial=reducer({...s,history:[]},{type:"applyPlan",table});
    return trial.history?.length ? table : null;
  },[s,plans,myTurn,human.rack]);
  useEffect(()=>setPlans(groups=>groups.length ? groups.filter(g=>g.every(id=>human.rack.includes(id))) : groups),[human.rack]);
  const board = useBoard(feedbackRoot, tabletop && !tidied, [s.seed,s.turn,s.match?.round].join("/"), s.turnStart.table,
    (target,id,to) => {
      if (id === undefined) return;
      if(target==="sweep"){
        const source=displayRack.includes(id)?displayRack:inspectMeld(s.table.find(m=>m.tiles.includes(id))?.tiles??[]).ordered;
        const start=source.indexOf(id),end=source.indexOf(to??id);
        if(start<0 || end<0 || !myTurn) return;
        const next=[...new Set([...activeSelected,...source.slice(start,end+1)])];
        setSelected(next);onSelectionChange?.(next);lastTap.current=null;
        return;
      }
      if(target==="place-plans"){
        if(id===-1){
          if(batch){act({type:"applyPlan",table:batch}); setPlans([]);}
        }else{
          const group=plans.find(g=>g[0]===id);
          if(group) move("new",group);
        }
        return;
      }
      if(target==="plan"){
        const group=activeSelected.includes(id)?activeSelected:[id];
        if(group.every(x=>displayRack.includes(x) && !plans.flat().includes(x))){
          setPlans([...plans,group]); clearSelection();
        }
        return;
      }
      if(target==="unplan"){setPlans(plans.filter(g=>!g.includes(id)));return;}
      if (target==="rack" && displayRack.includes(id)) return reorder(id,to ?? -1);
      move(target, activeSelected.includes(id) ? activeSelected : [id]);
    }, (target,id)=>{
      const ids=activeSelected.includes(id) ? activeSelected : [id];
      const old=s.turnStart.table;
      const blocked=!human.melded && old.some(m=>m.id===target || m.tiles.some(tile=>ids.includes(tile)));
      const existing=s.table.find(m=>m.id===target)?.tiles.filter(tile=>!ids.includes(tile)) ?? [];
      const result=inspectMeld([...existing,...ids]);
      const unfinished=s.table.some(m=>m.id!==target && m.tiles.some(id=>ids.includes(id)) &&
        m.tiles.some(id=>!ids.includes(id)) && !inspectMeld(m.tiles.filter(id=>!ids.includes(id))).valid);
      const pair=existing.length===1 && pairDraft(result.ordered);
      return {ids:result.ordered, moving:ids, kind:blocked?"blocked":result.valid?"complete":pair?"pair":"draft",
        label:t(blocked?"Open first":unfinished?"Source meld needs repair":result.valid?"Complete meld":pair?"Pair · add one tile":"Needs fixing")};
    });
  useEffect(()=>setQuiet(false),[selectionKey,tableView,s,immersive,board.wide]);
  const tucked=folded && immersive && tabletop && board.wide && tableView==="wide" && !rackHidden;
  useLayoutEffect(() => {
    const rack=feedbackRoot.current?.querySelector<HTMLElement>(".rack-tiles");
    const tile=rack?.querySelector<HTMLElement>(".tile");
    if (!rack || !tile || !tabletop || !board.wide || rowChoice!==undefined) {
      setAutoRows(false);
      return;
    }
    const measure=()=>{
      const gap=parseFloat(getComputedStyle(rack).columnGap)||0;
      const needed=(tile.offsetWidth+gap)*displayRack.length-gap+20;
      // Preserve room for the board on shorter displays.
      setAutoRows(needed>rack.clientWidth && innerHeight>=850 && !expanded);
    };
    const observer=new ResizeObserver(measure);
    observer.observe(rack);
    observer.observe(tile);
    window.addEventListener("resize",measure);
    measure();
    return ()=>{ observer.disconnect(); window.removeEventListener("resize",measure); };
  },[tabletop,board.wide,displayRack.length,expanded,rowChoice,rackHidden,tucked,tableView]);
  const [simpleTable,setSimpleTable]=useState(()=>{
    try { return localStorage.getItem("runset.simpleTable")==="true"; }
    catch { return false; }
  });
  useLayoutEffect(()=>{
    const table=tableRef.current;
    if(!table || !tabletop || !board.wide) return;
    let start=0, time=0, midX=0,midY=0;
    let last:{x:number;y:number;time:number}|undefined;
    const tap=(event:MouseEvent)=>{
      const previous=last;
      last=undefined;
      if(!(event.target instanceof Element) || !event.target.matches(".table,.melds") ||
        table.querySelector('.board-handle[aria-pressed="true"]')) return;
      const {clientX:x,clientY:y,timeStamp:time}=event;
      if(previous && time-previous.time<360 && Math.hypot(x-previous.x,y-previous.y)<28){
        setFitAll(fit=>!fit);
        table.scrollTo({top:0,left:0});
      }else last={x,y,time};
    };
    table.addEventListener("click",tap);
    let fingers:Touch[]=[];
    const onEnd=(event:TouchEvent)=>{
      if(event.type==="touchend" && fingers.length===2 && event.timeStamp-time<300 &&
          myTurn && s.history?.length){
        clearSelection();
        dispatch({type:"undo"});
      }
      start=0; fingers=[];
    };
    const pinch=(event:TouchEvent)=>{
      if(event.type==="touchend" || event.type==="touchcancel") return onEnd(event);
      if(event.touches.length!==2){start=0; fingers=[]; return;}
      const [a,b]=Array.from(event.touches);
      const distance=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
      const x=(a.clientX+b.clientX)/2,y=(a.clientY+b.clientY)/2;
      if(!start && event.type==="touchstart"){
        midX=x;midY=y;last=undefined;
        start=distance; time=event.timeStamp;
        fingers=[a,b].every(t=>t.target instanceof Element && t.target.matches(".table,.melds")) ? [a,b] : [];
      }
      if(!start) return;
      if([a,b].some((t,i)=>fingers[i] && Math.hypot(t.clientX-fingers[i].clientX,t.clientY-fingers[i].clientY)>8)) fingers=[];
      if(event.cancelable) event.preventDefault();
      if(!fingers.length && Math.abs(distance-start)<24) table.scrollBy(midX-x,midY-y);
      midX=x;midY=y;
      if(Math.abs(distance-start)<48) return;
      const direction=distance>start?1:-1;
      const levels=["fit","100","125","150"];
      chooseZoom(levels[Math.max(0,Math.min(3,levels.indexOf(zoomRef.current)+direction))]);
      start=distance;
    };
    const events=["touchstart","touchmove","touchend","touchcancel"] as const;
    for(const type of events) table.addEventListener(type,pinch,{passive:false});
    const cancelGestures=()=>{start=0; fingers=[]; last=undefined;};
    window.addEventListener("resize",cancelGestures);
    return ()=>{
      window.removeEventListener("resize",cancelGestures);
      table.removeEventListener("click",tap);
      for(const type of events) table.removeEventListener(type,pinch);
    };
  },[tabletop,board.wide,s]);
  const overviewShortcut=useRef(false);
  const crowded=tabletop && board.wide && s.table.length>=12;
  useEffect(()=>{
    if(!crowded || !placement?.group) return;
    const frame=requestAnimationFrame(()=>{
      const table=tableRef.current;
      const target=table?.querySelector<HTMLElement>(".meld[data-placed-destination]");
      if(!table || !target) return;
      const box=target.getBoundingClientRect(), area=table.getBoundingClientRect();
      const top=table.querySelector(".seat-strip")?.getBoundingClientRect().bottom ?? area.top;
      if(box.top<top || box.bottom>area.bottom)
        table.scrollTop+=box.top-top-Math.max(0,(area.bottom-top-box.height)/2);
    });
    return ()=>cancelAnimationFrame(frame);
  },[crowded,placement]);
  const assisted=tabletop && board.wide && assistance;
  const restoreProfile=(f:Favourite)=>{
    if(f.focus!==undefined){
      setImmersive(f.focus);setTableView(f.focus?"wide":"normal");setRackHidden(false);
      try{sessionStorage.setItem("runset.focus",String(f.focus));}catch{/* session only */}
    }
    if(f.confirm!==undefined){
      setConfirmDraw(f.confirm);
      try{localStorage.setItem("runset.confirmDraw",String(f.confirm));}catch{/* session only */}
    }
    setFelt(f.felt);setDigits(f.digits);chooseZoom(f.zoom);setTidied(false);
    changeLayout({rows:f.rows});setExpanded(false);setLowPower(f.lowPower);
    setSimpleTable(f.simple);setAssistance(f.extra);
    try{
      for(const [key,value] of Object.entries({felt:f.felt,numerals:f.digits,lowPower:f.lowPower,simpleTable:f.simple,assist:f.extra}))
        localStorage.setItem("runset."+key,String(value));
    }catch{/* Apply to current visit. */}

  };
  useLayoutEffect(()=>{
    if(!coaching || embedded || positionCopy || s.turn!==1) return;
    try{
      const next=JSON.parse(sessionStorage.getItem("runset.nextStyle")??"null");
      if(!next || (next.name && next.name!==human.name) || !(s.seed>=next.at && s.seed-next.at<5000)) return;
      sessionStorage.removeItem("runset.nextStyle");
      setBoardStyle(true);localStorage.setItem("runset.boardStyle","tabletop");
      if(next.style==="saved"){
        const f=readFavourite(human.name);
        if(f) restoreProfile(f);
      }else if(["easy","classic","expert"].includes(next.style)){
        setPreset(next.style);
      }
    }catch{ /* Keep existing preferences. */ }
  },[s.seed]);
  const floating=immersive && tableView==="wide" && tabletop && board.wide && !rackHidden &&
    !tucked && !assisted && !board.active && myTurn && !!selectionKey;
  useLayoutEffect(()=>{
    const bubble=actionBubble.current, root=feedbackRoot.current;
    if(!floating || !bubble || !root) return;
    const tile=root.querySelector<HTMLElement>('[data-tile-id="'+activeSelected.at(-1)+'"]');
    if(!tile) return;
    const place=()=>{
      const box=tile.getBoundingClientRect(),surface=tile.closest(".rack-tiles,.table")?.getBoundingClientRect();
      if(!surface || box.bottom<=surface.top || box.top>=surface.bottom || box.right<=surface.left || box.left>=surface.right){
        bubble.style.visibility="hidden";return;
      }
      bubble.style.visibility="visible";
      const top=box.top-bubble.offsetHeight-10;
      bubble.style.top=(top<70?box.bottom+8:top)+"px";
      bubble.style.left=Math.max(8,Math.min(innerWidth-bubble.offsetWidth-8,box.left+(box.width-bubble.offsetWidth)/2))+"px";
    };
    place();
    window.addEventListener("resize",place);
    root.addEventListener("scroll",place,true);
    return ()=>{window.removeEventListener("resize",place);root.removeEventListener("scroll",place,true);};
  },[floating,selectionKey,s]);
  const guided=tabletop && board.wide && (simpleTable || assistance);
  const [idle,setIdle]=useState(false);
  useEffect(()=>{
    setIdle(false);
    if(!assisted || !myTurn || s.turnSeconds || practiceRequest) return;
    const timer=setTimeout(()=>setIdle(true),45000);
    return ()=>clearTimeout(timer);
  },[assisted,myTurn,s,selectionKey,practiceRequest]);
  const problem=assisted && myTurn?s.table.find(m=>!inspectMeld(m.tiles).valid):undefined;
  const missing=useMemo(()=>{
    if(!problem || problem.tiles.length!==2) return [];
    const faces=new Set<string>();
    return [...human.rack,...tiles.map(tile=>tile.id)].filter(id=>{
      const tile=tiles[id],key=tile.color+String(tile.num);
      if(tile.joker || faces.has(key) || !inspectMeld([...problem.tiles,id]).valid) return false;
      faces.add(key);return true;
    }).slice(0,4);
  },[problem,human.rack]);
  const example=problem?"repair":human.melded?"extend":"opening";
  const exampleText=clips.find(c=>c.id==="exercise-"+example)![locale];
  const ready=myTurn && check.valid && check.played.length>0;
  const step=ready?3:activeSelected.length || problem?2:1;
  const greeting=!myTurn ? "" :
    dirty && !check.valid ? t("Almost there. Let's check the tiles together.") :
    check.valid && check.played.length ? t("Well done! This play is ready.") :
    !human.melded ? t("Open with at least thirty points from your rack.") :
    hint && !hint.table && s.pool.length && !dirty ? t("You can draw a tile if you like.") :
    t("Your turn. Take your time.");
  const closing=s.players.filter(x=>x.bot && x.rack.length<=3)
    .map(x=>x.name+" · "+x.rack.length+t(" tiles")).join(" / ");
  const companionText=[greeting,t(guidance.compactMessage)].filter(Boolean).join(" ");
  const voice = useTurnVoice(
    tabletop && !muted && !practiceRequest && !activeSelected.length,
    planIdentity, turnStage, t(guidance.compactMessage),
  );
  const newMeldTouch = useTouchClick(() => move("new"));
  const drop = (e: React.DragEvent, target: string) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData("text/plain");
    if (!raw) return;
    const id = Number(raw);
    if (!Number.isInteger(id)) return;
    if (board.wide && tabletop && target==="rack" && displayRack.includes(id)) {
      const tile=(e.target as Element).closest<HTMLElement>("[data-tile-id]");
      return reorder(id,Number(tile?.dataset.tileId));
    }
    move(target, activeSelected.includes(id) ? activeSelected : [id]);
  };
  const act = (a: Action) => {
    pendingPlacement.current = null;
    setPlacement(null);
    clearSelection();
    dispatch(a);
  };
  const findTile = (
    id: number,
    index: number,
    total: number,
    kind: "selected" | "latest" | "help" | "overview",
  ) => {
    const menu =
      feedbackRoot.current?.querySelector<HTMLDetailsElement>(".more-actions");
    if (menu) menu.open = false;
    if (human.rack.includes(id)) {setRackHidden(false);foldRack(false);}
    requestAnimationFrame(() => {
      const target = Array.from(
        feedbackRoot.current?.querySelectorAll<HTMLButtonElement>(
          `.table [data-tile-id="${id}"],.rack [data-tile-id="${id}"]`,
        ) ?? [],
      ).find((el) => !el.closest("dialog"));
      if (!target?.isConnected || target.disabled) return;
      target.focus({ preventScroll: true });
      // Centre located tiles so nested table/page scrolling leaves them visible.
      target.scrollIntoView({
        block: "center",
        inline: "center",
        behavior: "auto",
      });
      setFindNotice({ kind, index, total });
    });
  };
  const Workspace = embedded ? "section" : "main";
  return (
    <Workspace
      aria-busy={reviewingBlocked(s) || undefined}
      id={embedded ? undefined : "main-content"}
      tabIndex={embedded ? undefined : -1}
      aria-label={embedded ? t("Practice table") : undefined}
      ref={feedbackRoot}
      aria-describedby={coachTarget ? "practice-instructions" : undefined}
      data-board-zoom={tabletop ? displayedZoom : undefined}
      data-fit={tabletop && board.wide && (displayedZoom==="fit" || (zoom==="100" && s.table.length>=18)) || undefined}
      data-dense={tabletop && board.wide && (s.table.length>=12 || tidied || zoom==="fit") || undefined}
      data-assisted={assisted || undefined}
      data-pause-bots={tabletop && board.wide && pauseBots && s.players[(s.current+s.players.length-1)%s.players.length].bot && s.turn>1 || undefined}
      data-guided={guided || undefined}
      data-sweeping={board.active && board.sweep || undefined}
      data-arranging={board.active || undefined}
      data-digits={tabletop && board.wide ? digits : undefined}
      data-low-power={tabletop && lowPower || undefined}
      data-quiet={quiet && !activeSelected.length || undefined}
      data-immersive={immersive && tabletop && board.wide && tableView==="wide" && !rackHidden || undefined}
      data-felt={tabletop ? felt : undefined}
      data-tabletop={tabletop || undefined}
      className={`game ${touch ? "touch-friendly" : ""} ${tableView === "wide" ? "table-expanded" : ""}`}
      onKeyDownCapture={()=>{lastTap.current=null;}}
      onKeyDown={(e) => {
        if (
          (e.target as HTMLElement).closest("input,textarea,select") ||
          (!positionCopy && (e.target as HTMLElement).closest("dialog"))
        )
          return;
        if (e.key === "Escape" && tableView === "wide") {
          e.preventDefault();
          setTableView("normal");
          return;
        }
        if (!myTurn) return;
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
          e.preventDefault();
          if(e.shiftKey && tabletop) redoMove(); else act({ type: "undo" });
          focusRack();
        } else if (e.key === "Escape") {
          clearSelection();
          setHint(null);
        } else if (
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          e.key.toLowerCase() === "n" &&
          activeSelected.length
        ) {
          e.preventDefault();
          move("new");
          focusRack();
        } else if (
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          e.key.toLowerCase() === "h" &&
          coaching &&
          !planning
        ) {
          e.preventDefault();
          askHint();
        }
      }}
    >
      {!positionCopy && (
        <div className="game-context">
          <div className="game-heading">
            <div>
              <span className="eyebrow turn-owner">
                {myTurn ? t("Your turn") : t(`${p.name}’s turn`)}
              </span>
              <h1>{t(reviewingBlocked(s) ? "Checking for legal plays…" : myTurn ? "Your move." : `${p.name} is playing.`)}</h1>
            </div>
            <div className="game-heading-actions">
              {saveLabel && tableView === "normal" && (
                <span
                  className={`save-indicator ${saveLabel === "Not saved" ? "save-error" : ""}`}
                  role="status"
                >
                  {t(saveLabel)}
                </span>
              )}
              <button className="text-button" onClick={onHelp}>
                {t("Rules →")}
              </button>
            </div>
          </div>
          {s.match && (
            <div className="match-bar" aria-label={t("Match scores")}>
              <span>
                {s.match.classicRounds ? t("Classic series") : <>{t("First to")} {s.match.target}</>}
              </span>
              {s.players.map((player, i) => (
                <span key={i}>
                  {player.name}: <strong>{s.match!.totals[i]}</strong>
                </span>
              ))}
            </div>
          )}
          {s.turnSeconds && tableView === "normal" ? (
            <p
              className={`turn-clock ${Math.max(0, (s.deadline ?? clock) - clock) < 15000 ? "urgent" : ""}`}
              role="timer"
              aria-label={t("Time left this turn")}
            >
              {t("Time left:")}{" "}
              {Math.max(0, Math.ceil(((s.deadline ?? clock) - clock) / 1000))}
              {t(check.valid && check.played.length ? "s · on expiry: keep valid plays and " : "s · on expiry: reset unfinished edits and ")}
              {t(expiryAction)}
            </p>
          ) : null}
          <div className="opponents">
            {s.players
              .filter((x) => x.bot)
              .map((x, i) => (
                <div
                  className={`opponent ${x === p ? "is-turn" : ""}`}
                  title={tabletop && x===p ? t(["Taking a careful look.","Weighing up the options.","Looking for a clever play."][i]):undefined}
                  data-near-win={tabletop && x.rack.length<=3 || undefined}
                  data-rhythm={["Atlas","电脑小兰"].includes(x.name)?"steady":["Cleo","电脑老陈"].includes(x.name)?"quick":"patient"}
                  data-seat={["north","west","east"][i]}
                  key={x.name}
                >
                  {tabletop && <span className="seat-backs" aria-hidden="true">
                    {Array.from({length: x.rack.length}, (_, n) => <i key={n} style={{left:(n*60/Math.max(x.rack.length-1,1))+"px"}}/>)}
                  </span>}
                  <span className="avatar">{t(["✳", "◈", "✦"][i])}</span>
                  <div>
                    <strong>{x.name}</strong>
                    <span>
                      {t(x.bot)} · {x.rack.length}
                      {t(" tiles")}
                      {t(x.melded ? "· opened" : "")}
                    </span>
                  </div>
                  {x === p && (
                    <span className="thinking" aria-label={t("Taking a turn")}>
                      •••
                    </span>
                  )}
                </div>
              ))}
            <div className="pool-count">
              <strong>{s.pool.length}</strong>
              <span>{t("in the pool")}</span>
            </div>
          </div>
          {coaching && (
            <p
              id="end-turn-help"
              className="turn-help"
              hidden={!!hint || !!s.coach}
            >
              {t(guidance.endHelp)}
            </p>
          )}
          {s.coach && !hint && (
            <aside
              className="first-game-guide"
              aria-label={t("First real game guidance")}
            >
              <strong>{t("Your first real game")}</strong>
              <p>
                <span className="guide-full">{t(guidance.message)}</span>
                <span className="guide-compact">
                  {t(guidance.compactMessage)}
                </span>
              </p>
              <button
                className="text-button"
                aria-label={t("Got it — hide coaching")}
                onClick={() => dispatch({ type: "dismissCoach" })}
              >
                <span className="coach-dismiss-copy">
                  {t("Got it — hide coaching")}
                </span>
                <span className="coach-dismiss-icon" aria-hidden="true">
                  ×
                </span>
              </button>
            </aside>
          )}
          {hint && (
            <aside
              ref={hintRef}
              className={`coach-card ${hint.table ? "" : "hint-summary"}`}
              aria-label={t("Move hint")}
            >
              <p role="status">
                {t(
                  hint.table
                    ? `Possible move: ${hint.used.length} highlighted tiles.`
                    : hint.message,
                )}
              </p>
              <div className="hint-actions">
                {hint.table && (
                  <button
                    className="primary"
                    onClick={() => {
                      if(assisted && confirmDraw){setPreview(true);return;}
                      dispatch({ type: "applyPlan", table: hint.table! });
                      clearSelection();
                    }}
                  >
                    {t("Place hint")}
                  </button>
                )}
                {hint.table && (
                  <button
                    className="secondary"
                    onClick={() => setPreview(true)}
                  >
                    {t("Preview")}
                  </button>
                )}
                <button
                  className="text-button"
                  onClick={() => {
                    setHint(null);
                    hintButton.current?.focus({ preventScroll: true });
                  }}
                >
                  {t("Dismiss hint")}
                </button>
              </div>
              {hint.explanations && (
                <details className="hint-reasons">
                  <summary>{t("Why this works")}</summary>
                  <p>{t(hint.message)}</p>
                  {assisted && <ReadAloud text={hint.explanations.map(reason=>t(reason)).join(" ")}/>}
                  <ul>
                    {hint.explanations.map((reason, i) => (
                      <li key={i}>{t(reason)}</li>
                    ))}
                  </ul>
                </details>
              )}
            </aside>
          )}
        </div>
      )}
      {!positionCopy && (
        <div className="table-tools">
          {tabletop && board.wide && immersive && tableView==="wide" && !rackHidden && <button className="focus-felt text-button"
            aria-pressed={immersive && tableView==="wide" && !rackHidden}
            onClick={()=>{
              const next=!(immersive && tableView==="wide" && !rackHidden);
              setImmersive(next); setRackHidden(false); setTableView(next?"wide":"normal");
              try {sessionStorage.setItem("runset.focus",String(next));} catch { /* Session only. */ }
            }}>{t(immersive && tableView==="wide" && !rackHidden?"Exit focus":"Focus")}</button>}
      {tabletop && board.wide && s.turn>1 && s.log.length>0 && <div className="last-play">
        <button className="text-button" aria-expanded={lastMove} onClick={()=>showLastMove(!lastMove)}>{t("Last move")}</button>
        {lastMove && <div className="last-copy">
          <p>{t(s.log.at(-1)!)}</p>
          {latestMove && latestMove.turn===s.turn-1 && <LatestChanges frame={latestMove}/>}
        </div>}
      </div>}
          <label className="view-picker">
            <span className="view-picker-label">{t("View")}</span>
            <select
              ref={viewButton}
              aria-label={t("Table view")}
              aria-controls="meld-table player-rack"
              value={
                tableView === "normal"
                  ? "normal"
                  : rackHidden
                    ? "table"
                    : immersive && tabletop && board.wide ? "focus" : "wide"
              }
              onChange={(event) => {
                const value = event.target.value;
                setImmersive(value==="focus");
                try {sessionStorage.setItem("runset.focus",String(value==="focus"));}catch{/* optional */}
                setTableView(value === "normal" ? "normal" : "wide");
                setRackHidden(value === "table");
              }}
            >
              <option value="normal">{t("Standard")}</option>
              {tabletop && board.wide && <option value="focus">{t("Focus")}</option>}
              <option value="wide">{t("Full screen")}</option>
              {coaching && <option value="table">{t("Table only")}</option>}
            </select>
          </label>
          <button
            className="text-button"
            onClick={() =>
              tableRef.current?.scrollTo({ top: 0, behavior: "auto" })
            }
          >
            {t("Table start ↑")}
          </button>
          <button
            className="text-button"
            onClick={() =>
              tableRef.current?.scrollTo({
                top: tableRef.current.scrollHeight,
                behavior: "auto",
              })
            }
          >
            {t("Table end ↓")}
          </button>
          {crowded && !guided && <button className="text-button mini-overview" disabled={!myTurn}
            onClick={()=>{
              const button=feedbackRoot.current?.querySelector<HTMLButtonElement>(".table-overview-button");
              const menu=button?.closest("details");
              overviewShortcut.current=true;
              if(menu) menu.open=true;
              button?.click();
            }}>
            {t("Overview")} · {s.table.length}
          </button>}
          {guided && !(immersive && tableView==="wide") && <details className="help-step">
            <summary>{t("Help me")}</summary>
            <Companion text={companionText} voice={voice} muted={muted} example={exampleText}/>
          </details>}
          {guided && <div className="spoken-step">
            <ReadAloud reminder text={companionText}/>
          </div>}
          {tabletop && board.wide && (!guided || tidied) && <button className="text-button tidy-board"
            onClick={()=>{
              if(tidied){ setTidied(false); return; }
              setTidied(true); setTidyFit(true); board.arm(null);
              tableRef.current?.scrollTo({top:0});
            }}>{t(tidied?"Restore layout":"Tidy table")}</button>}
          {tabletop && !tidied && (!guided || board.manual) && <button className="text-button board-arrange" aria-pressed={board.manual}
            onClick={()=>{setTidied(false); board.toggle()}}>{t(board.manual ? "Auto arrange" : "Free layout")}</button>}
          {board.active && myTurn && <button className="text-button sweep-control" aria-pressed={board.sweep}
            onClick={()=>board.setSweep(!board.sweep)}>{t("Sweep select")}</button>}
          <span>{t("Scroll the table to see more groups and runs.")}</span>
          {tableView === "wide" && (
            <span className="board-save" role="status">
              {t(saveLabel ?? "")}
            </span>
          )}
          {s.turnSeconds ? (
            <span
              className="board-clock"
              role="timer"
              aria-label={t("Time left this turn")}
              aria-description={t(
                check.valid && check.played.length ? "On expiry: valid plays stay; draw one if available. An empty rack wins." : s.pool.length
                  ? dirty && !check.valid
                    ? "On expiry: invalid edits reset, then draw up to three penalty tiles."
                    : "On expiry: unfinished edits reset, then draw one."
                  : "On expiry: unfinished edits reset, then pass.",
              )}
            >
              <span className="board-clock-label">{t("Time left:")} </span>
              {Math.max(0, Math.ceil(((s.deadline ?? clock) - clock) / 1000))}
              {t("s")}
              <span className="board-expiry">
                {" "}
                → {t(expiryAction)}
              </span>
            </span>
          ) : null}
        </div>
      )}
      <section
        ref={tableRef}
        id={positionCopy ? "copy-meld-table" : "meld-table"}
        className={`table ${tableView === "wide" ? "expanded-table" : ""}`}
        aria-label={t("Table melds")}
        tabIndex={0}
      >
        {tabletop && <span className="closing-alert" role="status">{closing && t("Three tiles or fewer")+" · "+closing}</span>}
        {tabletop && tableView === "wide" && <div className="seat-strip">
          {s.players.filter(x=>x.bot).map((x,i)=>
            <span key={i} className="strip-seat" data-near-win={x.rack.length<=3 || undefined} data-seat-index={i} aria-current={x===p ? "true" : undefined}>
              <span aria-hidden="true">{x===p ? "▶ " : ["✳ ","◈ ","✦ "][i]}</span>
              <span className="seat-name">{x.name}</span> · <b>{x.rack.length}{t(" tiles")}</b>
              {x===p && <span> · {t("Taking a turn")}</span>}
            </span>)}
          {immersive && board.wide && !rackHidden && !activeSelected.length && <button className="secondary fold-actions"
            aria-expanded={!quiet} aria-label={t(quiet?"Show turn controls":"Hide turn controls")}
            title={t(quiet?"Show turn controls":"Hide turn controls")}
            onClick={()=>setQuiet(!quiet)}>{quiet?"▲":"▼"}</button>}
          {immersive && board.wide && !rackHidden && <button className="secondary fold-rack"
            aria-controls="player-rack" aria-expanded={!tucked}
            onClick={()=>foldRack(!tucked)}>{t(tucked?"Show rack":"Hide rack")}</button>}
          <span className="strip-pool">{s.pool.length} {t("in the pool")}</span>
        </div>}
        <div className="table-topline">
          <span>
            {t(
              s.lastPlaced.length
                ? "Corner dot: latest play"
                : "MAKE ROOM FOR A GOOD IDEA",
            )}
          </span>
          <span>
            {t(s.match?.classicRounds ? "Game " : "Round ")}
            {s.match?.round ?? 1}{" "}
            {/* s.turn counts every seat's turn; show each player's own turn number. */}
            {t(`· Turn ${Math.floor((s.turn - 1) / s.players.length) + 1}`)}
          </span>
        </div>
        {lens!==undefined && <div className="tile-lens" inert><Tile id={lens}/></div>}
        <div className="melds">
          {displayTable.map((m) => {
            const info = inspectMeld(m.tiles);
            const caption = t(
              placement?.group === m.id
                ? `Placed ${placement.count}`
                : info.valid
                  ? `${info.kind} · ${info.points} pts`
                  : "Incomplete group or run",
            );
            return (
              <div
                key={m.id}
                data-kind={info.kind??undefined}
                data-meld-id={m.id}
                data-show-tools={activeMeld===m.id || activeSelected.length>0 || board.active || !info.valid || undefined}
                onFocus={immersive ? ()=>setActiveMeld(m.id):undefined}
                onPointerDown={immersive ? ()=>setActiveMeld(m.id):undefined}
                data-meld-index={s.table.indexOf(m) + 1}
                data-placed-destination={placement?.group === m.id || undefined}
                data-invalid-label={t("Needs fixing")}
                className={`meld ${info.valid ? "" : "invalid"}`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => drop(e, m.id)}
              >
                <div className="meld-tiles">
                  {info.ordered.map((id) => (
                    <Tile
                      key={id}
                      id={id}
                      tabIndex={
                        m.tiles.includes(focused ?? -1)
                          ? focused === id
                            ? 0
                            : -1
                          : info.ordered[0] === id
                            ? 0
                            : -1
                      }
                      onFocus={setFocused}
                      selected={activeSelected.includes(id)}
                      rejected={
                        blockedMove?.state === s &&
                        activeSelected.includes(id) &&
                        blockedMove.ids.includes(id)
                      }
                      recent={s.lastPlaced.includes(id)}
                      glow={suggested.includes(id) || !!hint?.used.includes(id)}
                      represents={
                        info.values[id]
                          ? `${info.jokerColors[id]} ${info.values[id]}`
                          : undefined
                      }
                      onSelect={myTurn ? select : undefined}
                      draggable={myTurn}
                      onDrag={dragTile}
                    />
                  ))}
                </div>
                {!info.valid && (
                  <p className="meld-explanation">{t(explainMeld(m.tiles))}</p>
                )}
                {tabletop && board.wide && myTurn && human.melded && info.kind==="run" &&
                  activeSelected.length===1 && info.ordered.indexOf(activeSelected[0])>=3 &&
                  info.ordered.indexOf(activeSelected[0])<=info.ordered.length-3 &&
                  <button className="secondary split-run" aria-label={t("Split run here")}
                    onClick={()=>move("new",info.ordered.slice(info.ordered.indexOf(activeSelected[0])))}>
                    {t("Split run here")}
                    <span className="split-preview">{info.ordered.map(id=>
                      (id===activeSelected[0]?" │ ":"")+(tiles[id].num||"★")).join(" ")}</span>
                  </button>}
                <div className="meld-actions">
                {board.active && <button className="board-handle"
                  title={t(board.armed===m.id ? "Tap empty felt" : "Move meld")}
                  aria-pressed={board.armed===m.id}
                  aria-label={t("Move meld")+" "+(s.table.indexOf(m)+1)}
                  aria-description={t("Drag, use arrow keys, or tap here then tap empty felt.")}
                  onClick={()=>board.arm(board.armed===m.id ? null : m.id)}>
                  {board.armed===m.id ? "✓" : "⠿"}</button>}
                  <MeldTarget
                    title={caption}
                    data-coach-target={coachTarget === m.id || undefined}
                    data-suggested-destination={
                      destinations.includes(m.id) || undefined
                    }
                    className="meld-target"
                    disabled={!myTurn || !activeSelected.length}
                    onActivate={() => move(m.id)}
                    aria-description={
                      activeSelected.length
                        ? t(`Place ${activeSelected.length} selected`)
                        : undefined
                    }
                    aria-label={t(
                      `Add selected tiles to meld ${s.table.indexOf(m) + 1}`,
                    )}
                  >
                    {coaching ? (
                      <span className="meld-caption">
                        <span
                          className="meld-index"
                          aria-hidden="true"
                        >{`${s.table.indexOf(m) + 1}\u00a0·\u00a0`}</span>
                        {(board.active || fitAll) && info.valid && placement?.group!==m.id ? info.points : caption}
                      </span>
                    ) : (
                      caption
                    )}{" "}
                    <span>{placement?.group === m.id ? "✓" : "＋"}</span>
                  </MeldTarget>
                  {coaching && (
                    <MeldInspector
                      icon={tabletop && info.valid}
                      ids={m.tiles}
                      index={s.table.indexOf(m)}
                      disabled={!myTurn}
                    />
                  )}
                </div>
              </div>
            );
          })}
          <button
            data-coach-target={coachTarget === "new" || undefined}
            data-suggested-destination={
              destinations.includes("new") || undefined
            }
            className="new-meld"
            disabled={!myTurn}
            {...newMeldTouch}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => drop(e, "new")}
          >
            <span>＋</span>
            {t("New group or run")}
            <small>
              {t(
                activeSelected.length
                  ? `Place ${activeSelected.length} selected`
                  : "Select tiles, then place here",
              )}
            </small>
          </button>
        </div>
        {!s.table.length && (
          <div className="empty-table">
            {tabletop && board.wide ? <span className="runset-seal" aria-hidden="true">◆ RunSet ◆</span> : <span>✳</span>}
            <h2>
              {t("Every good game")}
              <br />
              {t("starts with a possibility.")}
            </h2>
            <p>{t("Open with 30 points from your rack.")}</p>
          </div>
        )}
      </section>
      {myTurn && !p.melded && check.played.length > 0 && (
        <p className="opening-breakdown">
          {t("Opening points:")}{" "}
          {t(
            s.table
              .filter(
                (m) =>
                  !m.tiles.some((id) =>
                    s.turnStart.table.some((old) => old.tiles.includes(id)),
                  ),
              )
              .map((m) =>
                inspectMeld(m.tiles).valid
                  ? `${inspectMeld(m.tiles)
                      .ordered.map((id) => inspectMeld(m.tiles).values[id])
                      .join(" + ")} = ${inspectMeld(m.tiles).points}`
                  : "incomplete group or run",
              )
              .join("; "),
          )}
          {t(". Need at least 30.")}
        </p>
      )}
      <div
        className="status-line"
        data-turn-state={coaching && !positionCopy ? turnStage : undefined}
        role="status"
        aria-live="polite"
        tabIndex={tableView === "wide" ? 0 : undefined}
      >
        <span className={`status-dot ${myTurn ? "" : "waiting"}`} aria-hidden="true" />
        <span className="turn-status-copy">
          {guided && <strong>{myTurn ? t("Your turn") : p.name} · </strong>}
          {guided && <span>{t(guidance.compactMessage)}{myTurn ? " · " : ""}</span>}
          {!guided && coaching && !positionCopy && <strong>{t(turnLabel)} · </strong>}
          {(!guided || myTurn) && t(
            myTurn
              ? p.melded
                ? `${check.played.length} tile${check.played.length === 1 ? "" : "s"} played this turn`
                : `Opening meld: ${check.points} / 30 points`
              : `${p.name} is finding a move…`,
          )}
          {guided && myTurn && !p.melded && check.points<30 &&
            <strong> · {t("Still needed")} {30-check.points}</strong>}
          {myTurn && !check.valid && (dirty || check.played.length > 0) && (
            <span className="warning">{t(check.reason)}</span>
          )}
        </span>
      </div>
      {tabletop && myTurn && <PlanningStrip table={s.table} opening={human.melded?undefined:check.points}
        placeAll={batch?()=>{act({type:"applyPlan",table:batch}); setPlans([]);}:undefined} plans={plans} setPlans={setPlans} key={s.seed+"-"+s.turn} rack={human.rack}
        visible={board.wide && showPlan && !rackHidden && !tucked} selected={activeSelected} clear={clearSelection}
        play={ids=>move("new",ids)} close={()=>setShowPlan(false)}/> }
      {drawRequest===s && myTurn && <ConfirmDialog title="Draw and end your turn?"
        confirmLabel="Draw a tile" onCancel={()=>requestDraw(undefined)}
        onConfirm={()=>{if(performance.now()<drawReady.current)return;requestDraw(undefined);act({type:"draw"});}}>
        {dirty?"Drawing restores your unfinished edits and ends your turn.":"Drawing takes one tile and ends your turn."}
      </ConfirmDialog>}
      {assisted && <div className="assist-row">
        <details><summary>{t("What should I do?")}</summary>
          <div className="turn-lesson">
            {myTurn && <ol>
              {["Choose tiles from your rack","Place or fix the tiles","Check and end your turn"].map((label,i)=>
                <li key={label} aria-current={step===i+1?"step":undefined}>{t(label)}</li>)}
            </ol>}
            {problem && <div className="lesson-fix">
              <TileArt ids={problem.tiles}/><strong>{t(explainMeld(problem.tiles))}</strong>
              {missing.length>0 && <><p>{t("Needs one of")}</p>
                <TileArt ids={missing}/>
                {missing.some(id=>human.rack.includes(id)) && <p>{t("Look for the matching tile on your rack.")}</p>}</>}
            </div>}
            <p>{t(guidance.message)} {t(guidance.endHelp)}</p>
            {myTurn && <details className="worked-example">
              <summary>{t("See and hear an example")}</summary>
              <TileArt ids={example==="repair"?[0,2]:example==="opening"?[9,35]:[0,1,2]}/>
              <strong>↓</strong>
              <TileArt ids={example==="repair"?[0,1,2]:example==="opening"?[9,35,61]:[0,1,2,3]}/>
              <p>{exampleText}</p>
              <ReadAloud text={exampleText}/>
            </details>}
            {myTurn && <button className="secondary" onClick={e=>setPracticeRequest({source:s,opener:e.currentTarget})}>
              {t("Try on a practice copy")}</button>}
          </div>
        </details>
        {idle && <span role="status">{t("Take your time. Tap for help.")}</span>}
        {myTurn && activeSelected.length>0 && destinations.length===1 &&
          <button className="secondary" onClick={()=>move(destinations[0])}>
            {destinations[0]==="new"?t("New group or run"):t("Add to meld")+" "+(s.table.findIndex(m=>m.id===destinations[0])+1)}
          </button>}
      </div>}
      {floating && <div className="tile-actions" ref={actionBubble} role="group" aria-label={t("Selected tiles")}>
        {destinations.length===1 && <button className="secondary" onClick={()=>move(destinations[0])}>
          <span aria-hidden="true">＋ </span>{destinations[0]==="new"?t("Place selected"):t("Add to meld")+" "+(s.table.findIndex(m=>m.id===destinations[0])+1)}
        </button>}
        <button className="text-button" onClick={clearSelection}><span aria-hidden="true">× </span>{t("Clear")} ({activeSelected.length})</button>
      </div>}
      <div className="player-dock">
        <section
          id={positionCopy ? "copy-player-rack" : "player-rack"}
          data-placed-destination={placement?.group === null || undefined}
          hidden={tucked || (tableView === "wide" && rackHidden)}
          data-rows={rows>1 && displayRack.length>1 ? rows : undefined}
          className={`rack ${expanded ? "expanded-rack" : ""}`}
          aria-label={t("Your rack")}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => drop(e, "rack")}
        >
          <div className="rack-heading">
            <div>
              <strong>
                {t("Your rack")}
              </strong>
              <span>
                {human.rack.length}
                {t(" tiles")}{" "}
                {t(human.melded ? "· opened" : "· not opened yet")}
              </span>
            </div>
            <div className="sort">
              <button onClick={() => {setTwoRows(false);setExpanded((x) => !x)}}>
                {t(expanded ? "Compact rack" : "Expand rack")}
              </button>
              {tabletop && board.wide && !guided && <button disabled={!myTurn || layout.locked}
                onClick={()=>{const groups=rackGroups(displayRack);saveOrder("manual",groups.ids);changeLayout({gaps:groups.gaps});}}>
                {t("Group tiles")}</button>}
              <span>{t("Sort")}</span>
              <button
                disabled={!myTurn || (tabletop && layout.locked)}
                onClick={() => {
                  if (coaching) saveOrder("color");
                  act({ type: "sortRack", by: "color" });
                }}
              >
                {t("Colour")}
              </button>
              <button
                disabled={!myTurn || (tabletop && layout.locked)}
                onClick={() => {
                  if (coaching) saveOrder("number");
                  act({ type: "sortRack", by: "number" });
                }}
              >
                {t("Number")}
              </button>
            </div>
          </div>
          <div
            style={tabletop && board.wide && rows>1 && displayRack.length>1 ? {gridTemplateColumns:`repeat(${Math.ceil(displayRack.length/rows)}, max-content)`} : undefined}
            className="rack-tiles"
            ref={rackRef}
            role="group"
            tabIndex={myTurn ? undefined : 0}
            aria-label={t(
              myTurn
                ? "Your tiles. Use left and right arrows to navigate."
                : "Your tiles. You can scroll while an opponent plays.",
            )}
          >
            {displayRack.map((id) => (
              <Tile
                pinned={pins.includes(id)}
                gap={tabletop && board.wide && (layout.gaps.includes(id) || (pins.length>0 && displayRack[pins.length]===id))}
                key={id}
                id={id}
                tabIndex={
                  human.rack.includes(focused ?? -1)
                    ? focused === id
                      ? 0
                      : -1
                    : displayRack[0] === id
                      ? 0
                      : -1
                }
                onFocus={setFocused}
                selected={activeSelected.includes(id)}
                rejected={
                  blockedMove?.state === s &&
                  activeSelected.includes(id) &&
                  blockedMove.ids.includes(id)
                }
                glow={suggested.includes(id) || !!hint?.used.includes(id)}
                onSelect={myTurn ? select : undefined}
                draggable={myTurn}
                onDrag={dragTile}
              />
            ))}
          </div>
        </section>
        {activeSelected.length > 0 && (
          <div className="selection-actions">
            <button
              className="secondary"
              onClick={() => move("new")}
              disabled={!myTurn}
            >
              {t("Place selected")}
            </button>
            <button className="text-button" onClick={clearSelection}>
              {t("Deselect all")}
            </button>
          </div>
        )}
        <div className="action-bar">
          <div className="turn-tools">
            <button
              className="text-button"
              data-recovery={guided && !!s.history?.length || undefined}
              ref={undoAction}
              aria-label={t("Undo move")}
              disabled={!myTurn || !s.history?.length}
              onClick={() => act({ type: "undo" })}
            >
              {t("Undo")}
            </button>
            {tabletop && board.wide && canRedo && <button className="text-button" aria-label={t("Redo move")}
              disabled={!myTurn} onClick={redoMove}>{t("Redo")}</button>}
            {coaching && (
              <button
                className="text-button"
                ref={hintButton}
                aria-label={t(
                  planning ? "Finding a move…" : "Show a possible move",
                )}
                disabled={!myTurn || planning}
                onClick={askHint}
              >
                {t(planning ? "Thinking…" : "Hint")}
              </button>
            )}
            <button
              className="text-button"
              data-recovery={guided && dirty && !check.valid || undefined}
              ref={resetAction}
              aria-label={t("Reset turn")}
              data-coach-target={coachTarget === "reset" || undefined}
              disabled={!myTurn}
              onClick={() => act({ type: "resetTurn" })}
            >
              {t("Reset")}
            </button>
            {activeSelected.length > 0 && (
              <button
                className="text-button mobile-clear"
                aria-label={t("Deselect all")}
                onClick={clearSelection}
              >
                {t("Clear")}
              </button>
            )}
            {positionCopy ? (
              <button
                className="text-button"
                aria-label={t("Return selected tiles to rack")}
                disabled={!activeSelected.length}
                onClick={() => move("rack")}
              >
                {t("Return to rack")}
              </button>
            ) : (
              <details className="more-actions" onToggle={event=>{if(event.currentTarget.open) prepareMenu(true);}}>
                <summary>{t("More")}</summary>
                {(menuReady || crowded) && <div>
                  {tabletop && board.wide && <nav className="menu-jump" aria-label={t("Table shortcuts")}>
                    {["Help with this turn","Find and arrange tiles","Game details"].map((title,i)=>
                      <button className="text-button" key={title} onClick={e=>{
                        const section=e.currentTarget.closest("details")?.querySelectorAll<HTMLElement>(".more-section")[i];
                        section?.querySelector<HTMLElement>("h3")?.focus({preventScroll:true});
                        section?.querySelector("h3")?.scrollIntoView({block:"start"});
                      }}><span aria-hidden="true">{["?","▦","⚙"][i]}</span> {t(["Help","Tiles","Game"][i])}</button>)}
                  </nav>}
                  {tabletop && board.wide && <details className="preset-list">
                    <summary>{t("Playing style")}</summary>
                    {(["easy","classic","expert"] as const).map((mode,i)=>
                      <button key={mode} onClick={()=>setPreset(mode)}>
                        <strong>{t(["Easy interface","Classic interface","Expert interface"][i])}</strong>
                        <span>{t(["Large numbers, guidance and draw confirmation","Standard layout and optional help","Focus view and compact spacing"][i])}</span>
                      </button>)}
                  </details>}
                  {onBreak && (
                    <>
                      <button
                        className="text-button"
                        disabled={breaking}
                        onClick={async () => {
                          const controller = new AbortController();
                          breakRequest.current = controller;
                          setBreaking(true);
                          try {
                            await onBreak(controller.signal);
                          } finally {
                            if (!controller.signal.aborted) setBreaking(false);
                          }
                        }}
                      >
                        {t(breaking ? "Saving…" : "Take a break")}
                      </button>
                      <p>
                        {t(
                          s.turnSeconds
                            ? "Timed game: the turn deadline still applies."
                            : "No timer. Resume whenever you like.",
                        )}
                      </p>
                    </>
                  )}
                  <section
                    className="more-section"
                    aria-label={t("Help with this turn")}
                  >
                    <h3 tabIndex={-1}>{t("Help with this turn")}</h3>
                    {coaching && (
                      <button
                        ref={practiceOpener}
                        className="text-button"
                        disabled={!myTurn}
                        aria-haspopup="dialog"
                        onClick={() => setPracticeRequest({ source: s, opener: practiceOpener.current })}
                      >
                        {t("Practise this position")}
                      </button>
                    )}
                    {coaching && (
                      <details className="current-turn-help">
                        <summary>{t("What can I do now?")}</summary>
                        <p>{t(guidance.message)}</p>
                        <p>{t(guidance.endHelp)}</p>
                        {s.log.length > 0 && (
                          <p>
                            <strong>{t("Last completed turn:")}</strong>{" "}
                            {t(s.log.at(-1)!)}
                          </p>
                        )}
                        {s.lastPlaced.length > 0 && (
                          <p>
                            {t(
                              "Marked tiles show the latest play on the table.",
                            )}
                          </p>
                        )}
                      </details>
                    )}
                    {coaching && myTurn && <MoveReview game={s} />}
                    {coaching && (
                      <Suspense fallback={null}>
                        <RecentTurns game={s} epoch={replayEpoch} />
                      </Suspense>
                    )}
                    {coaching && (
                      <MoveHelp
                        game={s}
                        data={helpData}
                        disabled={!myTurn}
                        onPractice={(opener) => {
                          if (!myTurn || !helpData?.ids.length) return;
                          setPracticeRequest({
                            source: s,
                            opener,
                            guidance: { reason: helpData.reason, next: helpData.next },
                          });
                        }}
                        onFind={(target) => {
                          if (typeof target === "number") {
                            findTile(target, 1, helpData?.ids.length ?? 1, "help");
                            return;
                          }
                          const menu = feedbackRoot.current?.querySelector<HTMLDetailsElement>(".more-actions");
                          if (menu) menu.open = false;
                          requestAnimationFrame(() => {
                            const control = target === "undo" ? undoAction.current : resetAction.current;
                            if (!control?.isConnected || control.disabled) return;
                            control.focus({ preventScroll: true });
                            control.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "auto" });
                          });
                        }}
                      />
                    )}
                    <details className="turn-actions-help">
                      <summary>{t("Reset, Draw and Pass explained")}</summary>
                      <p>
                        {t(
                          "Reset puts this turn back as it was. You keep your turn and draw no penalty tiles.",
                        )}
                      </p>
                      <p>
                        {t(
                          "Draw restores unfinished edits, adds one tile to your rack and ends your turn.",
                        )}
                      </p>
                      <p>
                        {t(
                          "Pass is available when the pool is empty. It restores unfinished edits and ends your turn without adding a tile.",
                        )}
                      </p>
                    </details>

                    {tabletop && <details className="meet-seats">
                      <summary>{t("Meet the players")}</summary>
                      {s.players.filter(x=>x.bot).map((x,i)=><p key={i}>
                        <strong>{x.name}</strong> · {t(x.bot!)} · {x.rack.length}{t(" tiles")}
                        {x===p && " · "+t("Taking a turn")}<br/>
                        {t(["Atlas","电脑小兰"].includes(x.name)?"May favour higher points when plays are equal.":
                          ["Cleo","电脑老陈"].includes(x.name)?"May extend more sets when plays are equal.":
                          ["Juniper","电脑阿明"].includes(x.name)?"May save a joker when plays are equal.":"")}
                      </p>)}
                      {closing && <p>{t("Three tiles or fewer")} · {closing}</p>}
                    </details>}
                    {tabletop && board.wide && (!guided || (immersive && tableView==="wide")) && <details className="help-step">
                      <summary>{t("Help me")}</summary>
                      <Companion text={companionText} voice={voice} muted={muted} example={exampleText}/>
                    </details>}
                    {coaching && !guided && (
                      <ReadAloud
                        reminder
                        text={`${t(guidance.message)} ${t(guidance.endHelp)}`}
                      />
                    )}
                  </section>
                  <section
                    className="more-section"
                    aria-label={t("Find and arrange tiles")}
                  >
                    <h3 tabIndex={-1}>{t("Find and arrange tiles")}</h3>
                    {coaching && !embedded && !positionCopy && (
                      <button className="text-button board-choice" aria-pressed={boardStyle}
                        onClick={() => {
                          setBoardStyle(!boardStyle);
                          try { localStorage.setItem("runset.boardStyle", boardStyle ? "classic" : "tabletop"); }
                          catch { /* Session preference remains usable. */ }
                        }}>{t(boardStyle ? "Switch to Classic view" : "Switch to Tabletop mode")}</button>
                    )}
                    {coaching && (
                      <details className="tile-markings">
                        <summary>{t("Tile markings")}</summary>
                        <p>{t("✓ Check mark: selected. Tap the tile again to deselect.")}</p>
                        <p>{t("● Dot: played in the latest completed turn. A check mark replaces the dot while selected.")}</p>
                        <p>{t("Dashed destination: this selection can complete a valid turn here.")}</p>
                        <p>{t("Highlighted tile: part of the hint, not a move already played.")}</p>
                      </details>
                    )}
                    {tabletop && board.wide && <button className="text-button board-choice" disabled={!myTurn}
                      aria-pressed={showPlan} onClick={e=>{
                        foldRack(false); setRackHidden(false); setShowPlan(!showPlan);
                        const menu=e.currentTarget.closest("details"); if(menu) menu.open=false;
                      }}>{t("Planning area")}</button>}
                    {tabletop && board.wide && <button className="text-button board-choice"
                      aria-pressed={simpleTable} onClick={()=>{
                        setSimpleTable(!simpleTable);setAssistance(false);
                        try {localStorage.removeItem("runset.assist");}catch{/* Session only. */}
                        try { localStorage.setItem("runset.simpleTable",String(!simpleTable)); }
                        catch { /* Keep this session usable. */ }
                      }}>
                      {t("Simple tabletop")}
                    </button>}
                    {tabletop && board.wide && <details className="board-guide">
                      <summary>{t("How to use the tabletop")}</summary>
                      <p>{t("Tap a tile, then tap + under a meld or choose New group or run.")}</p>
                      <p>{t("Tap the magnifying glass to see larger numbers. Use Board zoom to enlarge all melds.")}</p>
                      <p>{t("In Free layout, tap the ⠿ grip, then tap an empty space. Swipe to scroll. Hold a tile briefly before dragging it. Auto arrange puts the melds back in rows.")}</p>
                      <p>{t("Double-tap empty felt to fit the board or restore zoom. Slide two fingers to pan.")}</p>
                      <p>{t("In Free layout, press Escape to cancel a drag, sweep or pending meld move.")}</p>
                      <p>{t("Double-tap to magnify a tile. Undo reverses one move. Reset restores the turn without a penalty.")}</p>
                      <p>{t("Drop beside a matching tile to start a pair. Leave a gap to keep tiles apart. A green border shows a complete meld.")}</p>
                      <p>{t("Moving a whole meld only changes its position. End turn confirms your play.")}</p>
                      <p>{t("Simple tabletop shows the next step above your rack. Choose Listen to reminder for spoken guidance. Turn Simple tabletop off to enter Free layout.")}</p>
                    </details>}
                    {tabletop && board.wide && <>
                      <label className="board-choice board-zoom">{t("Rack rows")}
                        <select value={layout.rows} onChange={e=>{changeLayout({rows:Number(e.target.value)});setExpanded(false);}}>
                          <option value={0}>{t("Automatic rows")}</option>
                          {[1,2,3].map(n=><option key={n}>{n}</option>)}
                        </select>
                      </label>
                      <button className="text-button board-choice" aria-pressed={layout.locked}
                        onClick={()=>{if(!layout.locked) saveOrder("manual",displayRack);changeLayout({locked:!layout.locked});}}>{t("Lock rack order")}</button>
                      <button className="text-button board-choice" disabled={layout.locked || !myTurn} onClick={()=>{
                        const groups=rackGroups(displayRack);
                        saveOrder("manual",groups.ids); changeLayout({gaps:groups.gaps});
                      }}>{t("Group runs and sets")}</button>
                      <button className="text-button board-choice" disabled={layout.locked || !myTurn} onClick={()=>{
                        const groups=rackGroups(displayRack,true);
                        saveOrder("manual",groups.ids); changeLayout({gaps:groups.gaps});
                      }}>{t("Group sets first")}</button>
                      <button className="text-button board-choice" aria-pressed={autoGroup} disabled={layout.locked} onClick={()=>{
                        try{localStorage.setItem(autoKey,autoGroup?"no":"yes");localStorage.removeItem(autoKey+".rack");}catch{return;}
                        setAutoGroup(!autoGroup);
                      }}>{t("Group after drawing")}</button>
                      <button className="text-button board-choice" disabled={!myTurn || layout.locked ||
                        (!pins.length && (!activeSelected.length || !activeSelected.every(id=>displayRack.includes(id))))}
                        onClick={()=>changeLayout({pins:pins.length?[]:displayRack.filter(id=>activeSelected.includes(id))})}>
                        {t(pins.length?"Unpin rack tiles":"Pin selected at front")}
                      </button>
                      <button className="text-button board-choice" disabled={layout.locked || activeSelected.length!==1 || !displayRack.includes(activeSelected[0])}
                        onClick={()=>{
                          const id=activeSelected[0];
                          changeLayout({gaps:layout.gaps.includes(id)?layout.gaps.filter(x=>x!==id):[...layout.gaps,id]});
                        }}>{t("Toggle gap before selected tile")}</button>
                    </>}
                    {tabletop && <button className="text-button board-choice" aria-pressed={twoRows}
                      onClick={()=>{setTwoRows(!twoRows); setExpanded(false)}}>{t("Two-row rack")}</button>}
                    {tabletop && board.wide && <>
                      <label className="board-choice board-zoom">{t("Assistance level")}
                        <select value={assistance?"extra":simpleTable?"simple":"standard"} onChange={e=>{
                          const mode=e.currentTarget.value;
                          setAssistance(mode==="extra");setSimpleTable(mode!=="standard");
                          try {localStorage.setItem("runset.assist",String(mode==="extra"));localStorage.setItem("runset.simpleTable",String(mode!=="standard"));}catch{/* Session only. */}
                        }}>
                          <option value="standard">{t("Standard")}</option>
                          <option value="simple">{t("Simple tabletop")}</option>
                          <option value="extra">{t("Extra guidance")}</option>
                        </select>
                      </label>
                      <button className="text-button board-choice" aria-pressed={confirmDraw} onClick={()=>{
                        setConfirmDraw(!confirmDraw);
                        try{localStorage.setItem("runset.confirmDraw",String(!confirmDraw));}catch{/* Session only. */}
                      }}>{t("Confirm before drawing")}</button>
                      {assisted && confirmDraw && <p>{t("You will also preview hints before placing them.")}</p>}
                    </>}
                    {tabletop && board.wide && <button className="text-button board-choice" disabled={!!s.deadline}
                      aria-pressed={pauseBots} onClick={()=>{
                        setPauseBots(!pauseBots);
                        try{localStorage.setItem("runset.pauseBots",String(!pauseBots));}catch{/* optional */}
                      }}>{t("Pause 3 seconds between opponents")}</button>}
                    {tabletop && <button className="text-button board-choice" aria-pressed={lowPower}
                      onClick={()=>{setLowPower(!lowPower);try{localStorage.setItem("runset.lowPower",String(!lowPower));}catch{/* optional */}}}>{t("Low power mode")}</button>}
                    {tabletop && typeof navigator.vibrate==="function" && <button className="text-button board-choice" aria-pressed={haptic}
                      onClick={()=>{setHaptic(!haptic);try{localStorage.setItem("runset.haptic",String(!haptic));}catch{/* optional */}}}>{t("Placement vibration")}</button>}
                    {tabletop && <label className="board-choice board-zoom">{t("Tile numbers")}
                      <select value={digits} onChange={e=>{
                        setDigits(e.currentTarget.value);
                        try {localStorage.setItem("runset.numerals",e.currentTarget.value);}
                        catch { /* Use for this visit. */ }
                      }}>
                        <option value="auto">{t("Standard")}</option>
                        <option value="large">{t("Larger numbers")}</option>
                        <option value="largest">{t("Largest numbers")}</option>
                      </select>
                    </label>}
                    {tabletop && <label className="board-choice board-zoom">{t("Table theme")}
                      <select value={felt} onChange={e=>{
                        setFelt(e.currentTarget.value);
                        try { localStorage.setItem("runset.felt",e.currentTarget.value); }
                        catch { /* Keep the selected finish for this visit. */ }
                      }}>{themes.map(theme=><option key={theme} value={theme}>{t(theme)}</option>)}</select>
                    </label>}
                    {tabletop && board.wide && <button className="board-choice text-button" aria-pressed={fitAll}
                      onClick={e=>{
                        setFitAll(!fitAll);
                        const menu=e.currentTarget.closest("details"); if(menu) menu.open=false;
                        tableRef.current?.scrollTo({top:0});
                      }}>{t("Fit entire table")}</button>}
                    {tabletop && <label className="board-choice board-zoom">{t("Board zoom")}
                      <select value={displayedZoom} onChange={e=>chooseZoom(e.currentTarget.value)}>
                        <option value="fit">{t("Fit more melds")}</option>
                        <option value="100">100%</option><option value="125">125%</option><option value="150">150%</option>
                      </select>
                    </label>}
                    {coaching && (
                      <TableArrangement
                        value={tableOrder}
                        onChange={order=>{if(board.active) board.toggle(); setTableOrder(order)}}
                      />
                    )}
                    <div
                      className={
                        coaching ? "rack-order-options" : "focused-rack-options"
                      }
                      role="group"
                      aria-label={t("Sort")}
                    >
                      <button
                        className="text-button"
                        disabled={!myTurn || (tabletop && layout.locked)}
                        onClick={() => {
                          if (coaching) saveOrder("color");
                          act({ type: "sortRack", by: "color" });
                        }}
                      >
                        {t("Colour")}
                      </button>
                      <button
                        className="text-button"
                        disabled={!myTurn || (tabletop && layout.locked)}
                        onClick={() => {
                          if (coaching) saveOrder("number");
                          act({ type: "sortRack", by: "number" });
                        }}
                      >
                        {t("Number")}
                      </button>
                    </div>
                    {coaching && (
                      <BoardFinder
                        key={`${s.seed}|${s.turn}|${s.current}`}
                        game={s}
                        selected={activeSelected}
                        disabled={!myTurn}
                        onFind={findTile}
                      />
                    )}
                    {coaching && (
                      <RackOrganizer
                        key={[
                          s.seed,
                          s.turn,
                          s.current,
                          [...human.rack].sort((a, b) => a - b).join(","),
                        ].join("|")}
                        ids={displayRack}
                        disabled={!myTurn}
                        onKeep={(ids) => saveOrder("manual", ids)}
                      />
                    )}
                    {orderNotice && <p>{t(orderNotice)}</p>}
                    <button
                      className="text-button"
                      disabled={!myTurn || !activeSelected.length}
                      onClick={() => move("rack")}
                    >
                      {t("Return selected tiles to rack")}
                    </button>
                    {coaching && (
                      <TableOverview
                        onDismiss={()=>{
                          if(!overviewShortcut.current) return;
                          overviewShortcut.current=false;
                          const menu=feedbackRoot.current?.querySelector<HTMLDetailsElement>(".more-actions");
                          if(menu) menu.open=false;
                          feedbackRoot.current?.querySelector<HTMLButtonElement>(".mini-overview")?.focus();
                        }}
                        game={s}
                        disabled={!myTurn}
                        onFind={(id) => findTile(id, 1, 1, "overview")}
                      />
                    )}
                  </section>
                  <section
                    className="more-section"
                    aria-label={t("Game details")}
                  >
                    <h3 tabIndex={-1}>{t("Game details")}</h3>
                    {tabletop && board.wide && <TableProfile name={human.name}
                      current={{felt,digits,zoom,rows:layout.rows,lowPower,simple:simpleTable,extra:assistance,focus:immersive && tableView==="wide",confirm:confirmDraw}}
                      restore={restoreProfile}/>}
                    {s.match && (
                      <details className="compact-match-scores">
                        <summary>{t("Match scores")}</summary>
                        <p>
                          {t(s.match.classicRounds ? "Game " : "Round ")}
                          {s.match.round} · {s.match.classicRounds ? t("Classic series") : <>{t("First to")} {s.match.target}</>}
                        </p>
                        {s.players.map((player, i) => (
                          <p key={i}>
                            {player.name}: <strong>{s.match!.totals[i]}</strong>
                          </p>
                        ))}
                      </details>
                    )}
                    {coaching && <OpponentGuide game={s} />}{" "}
                    <details className="move-history">
                      <summary>{t("Move history")}</summary>
                      {s.log.map((line, i) => (
                        <p key={i}>{t(line)}</p>
                      ))}
                    </details>
                  </section>
                </div>}
              </details>
            )}
            {coaching ? (
              <MeldInspector
                ids={activeSelected}
                source={s.table}
                onLocate={(id,index,total)=>findTile(id,index,total,"selected")}
                selection
                disabled={!myTurn || !activeSelected.length}
              />
            ) : (
              <span className="selection-count" role="status">
                {t(
                  activeSelected.length
                    ? `${activeSelected.length} selected`
                    : "Select tiles",
                )}
              </span>
            )}
          </div>
          <div className="primary-actions" data-waiting={!myTurn || undefined}>
            {lessonAction ? (
              <button
                ref={lessonButton}
                className="primary"
                aria-describedby={
                  coachTarget ? "practice-instructions" : undefined
                }
                onClick={lessonAction.onClick}
              >
                {t(lessonAction.label)}
              </button>
            ) : (
              <>
                {!positionCopy && (
                  <button
                    className="secondary"
                    disabled={!myTurn}
                    aria-label={tabletop && myTurn && s.pool.length ? t("Draw a tile")+" ↓" : undefined}
                    data-pile={tabletop && myTurn && s.pool.length ? s.pool.length : undefined}
                    data-coach-target={coachTarget === "draw" || undefined}
                    onClick={() => tabletop && board.wide && confirmDraw && s.pool.length ? askDraw() : act({ type: "draw" })}
                  >
                    {myTurn ? (
                      <>{t(s.pool.length ? "Draw a tile" : "Pass")} ↓</>
                    ) : (
                      t("Opponent turn")
                    )}
                  </button>
                )}
                <button
                  className={`primary ${!check.valid && dirty ? "danger" : ""}`}
                  disabled={!myTurn || (!check.played.length && !dirty)}
                  data-coach-target={coachTarget === "end" || undefined}
                  aria-describedby={coaching ? "end-turn-help" : undefined}
                  onClick={() => act({ type: "endTurn" })}
                >
                  {t(
                    !myTurn
                      ? "Please wait"
                      : positionCopy
                        ? "Check this turn"
                        : check.valid || !dirty
                          ? "End turn →"
                          : practiceEndCheck
                            ? "Check this turn"
                            : "+3 tiles · End turn",
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
      {preview && hint?.table && myTurn && (
        <HintPreview
          game={s}
          hint={hint}
          onClose={() => setPreview(false)}
          onPlace={() => {
            setPreview(false);
            clearSelection();
            dispatch({ type: "applyPlan", table: hint.table! });
          }}
        />
      )}
      <span className="board-find-announcement" role="status">
        {findNotice
          ? `${t(findNotice.kind === "overview" ? "Table overview" : findNotice.kind === "help" ? "Move help tiles" : findNotice.kind === "selected" ? "Selected tiles" : "Latest placements")} · ${t(`Tile ${findNotice.index} of ${findNotice.total}`)}`
          : ""}
      </span>
      <span className="rack-order-announcement" role="status">
        {t(orderNotice)}
      </span>
      <span className="placement-announcement" role="status">
        {t(placementMessage)}
      </span>
      {practiceRequest && (
        <Suspense fallback={<p role="status">{t("Loading practice copy…")}</p>}>
          <PositionPractice
            source={practiceRequest.source}
            opener={practiceRequest.opener}
            guidance={practiceRequest.guidance}
            onClose={() => setPracticeRequest(null)}
          />
        </Suspense>
      )}
      {s.notice && (
        <p className="game-notice" role="status" tabIndex={0}>
          {t(narrate ? narrateMove(s) : s.notice)}
        </p>
      )}
    </Workspace>
  );
}

/** Keep a completed touch bound to its meld if WebKit focus scrolls the board. */
function MeldTarget({
  onActivate,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & {
  onActivate: () => void;
}) {
  const touch = useTouchClick(onActivate);
  return <button {...props} {...touch} />;
}

function LatestChanges({frame}:{frame:PublicTurn}){
  const [stage,setStage]=useState<"before"|"after"|null>(null);
  const {t}=useI18n();
  const rearranged=frame.after.flatMap(m=>m.tiles.filter(id=>{
    const original=frame.before.find(g=>g.tiles.includes(id));
    return original && (original.tiles.some(x=>!m.tiles.includes(x)) ||
      m.tiles.some(x=>!original.tiles.includes(x) && !frame.added.includes(x)));
  }));
  return <>
    {frame.added.length>0 && <><strong>{t("Added tiles:")}</strong><TileArt ids={frame.added}/></>}
    {rearranged.length>0 && <><strong>{t("Regrouped tiles")}</strong><TileArt ids={rearranged}/></>}
    {!rearranged.length && !frame.added.length && t("Public table unchanged")}
    <div className="replay-steps">
      <button className="secondary" onClick={()=>setStage(stage==="before"?"after":"before")}>
        {t(stage==="before"?"Show result":"Replay move")}</button>
      {stage && <div aria-live="polite" key={stage}>
        <strong>{frame.actor} · {t(stage==="before"?"Before move":"After move")}</strong>
        {!frame[stage].length && <p>{t("Empty table")}</p>}
        {frame[stage].map(m=><TileArt key={m.id} ids={inspectMeld(m.tiles).ordered}/>)}
      </div>}
    </div>
  </>;
}
