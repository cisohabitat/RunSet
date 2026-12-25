import {level} from "../lib/level";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n/I18n";
import { readingVoice, spokenText } from "../lib/speech";
import { narrationFor } from "../lib/narration";
import { RecordedGuide } from "./RecordedGuide";

/** A user gesture starts every utterance. Never enqueue automatic narration. */
function DeviceReadAloud({
  text,
  reminder = false, rate = 0.92,
}: {
  text: string;
  reminder?: boolean; rate?:number;
}) {
  const { locale, t } = useI18n();
  const [speaking, setSpeaking] = useState(false);
  const [played, setPlayed] = useState(false);
  const [notice, setNotice] = useState("");
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  const group = useRef<HTMLDivElement>(null);
  const listenButton = useRef<HTMLButtonElement>(null);
  const supported =
    !!window.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined";
  const stop = () => {
    if (current.current) {
      current.current = null;
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };
  useEffect(() => {
    setSpeaking(false);
    setPlayed(false);
    setNotice("");
    const cancel = () => {
      if (current.current) {
        current.current = null;
        window.speechSynthesis.cancel();
      }
    };
    const hide = () => {
      if (document.hidden) {
        cancel();
        setSpeaking(false);
      }
    };
    const leave = () => {
      cancel();
      setSpeaking(false);
    };
    const details = group.current?.closest("details");
    const close = () => {
      if (!details?.open) leave();
    };
    // Calling getVoices also asks browsers with a delayed voice list to load it.
    try {
      if (supported) window.speechSynthesis.getVoices();
    } catch {
      // A device speech failure must leave the lesson playable.
    }
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", leave);
    details?.addEventListener("toggle", close);
    return () => {
      cancel();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", leave);
      details?.removeEventListener("toggle", close);
    };
  }, [text, locale, supported]);
  const listen = () => {
    window.dispatchEvent(new Event("runset-listen"));
    let pace=rate;
    if(reminder) { try {const value=Number(localStorage.getItem("runset.speechRate")); if([0.75,0.92,1.05].includes(value)) pace=value;} catch {/* Use selected rate. */} }
    stop();
    if (!supported) return;
    try {
      const synthesis = window.speechSynthesis;
      const voices = synthesis.getVoices();
      const voice = readingVoice(voices, locale, !navigator.onLine);
      if (!voice) {
        setNotice(
          !voices.length
            ? "Voices are not ready. Try Listen again, or read the instructions."
            : !navigator.onLine && readingVoice(voices, locale, false)
              ? "This voice needs an internet connection. You can still read and play offline."
              : "No voice for this language is available. Add a Mandarin or English reading voice in your device settings, then try again.",
        );
        return;
      }
      const utterance = new SpeechSynthesisUtterance(spokenText(text));
      utterance.voice = voice;
      utterance.lang = voice.lang;
      // A light, welcoming delivery without rushing older learners.
      utterance.rate = pace;
      utterance.pitch = 1.06;
      utterance.volume=level("voice");
      current.current = utterance;
      utterance.onend = () => {
        if (current.current !== utterance) return;
        current.current = null;
        setSpeaking(false);
      };
      utterance.onerror = () => {
        if (current.current !== utterance) return;
        current.current = null;
        setSpeaking(false);
        setNotice(
          "Audio could not play. Try Listen again, or read the instructions.",
        );
      };
      setNotice("");
      setSpeaking(true);
      setPlayed(true);
      synthesis.cancel();
      synthesis.speak(utterance);
    } catch {
      stop();
      setNotice(
        "Audio could not play. Try Listen again, or read the instructions.",
      );
    }
  };
  return (
    <div
      ref={group}
      className="read-aloud"
      role="group"
      aria-label={t("Read aloud")}
    >
      {supported ? (
        <div className="read-aloud-actions">
          <button
            ref={listenButton}
            type="button"
            className="text-button"
            onClick={listen}
          >
            {t(
              played
                ? "Replay audio"
                : reminder
                  ? "Listen to reminder"
                  : "Listen",
            )}
          </button>
          {speaking && (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                stop();
                listenButton.current?.focus({ preventScroll: true });
              }}
            >
              {t("Stop audio")}
            </button>
          )}
        </div>
      ) : null}
      {reminder && <p className="audio-transcript">{text}</p>}
      <span className="audio-note" data-error={notice ? true : undefined} role="status">
        {t(
          !supported
            ? "Read aloud is unavailable in this browser. The instructions are still available as text."
            : notice ||
                (speaking
                  ? "Reading aloud…"
                  : "Optional device voice. Offline audio depends on installed voices."),
        )}
      </span>
    </div>
  );
}

function voicePreference() {
  try {
    return localStorage.getItem("runset.audioVoice") === "device"
      ? "device"
      : "recorded";
  } catch {
    return "recorded";
  }
}
export function ReadAloud({
  text,
  reminder = false, rate = 0.92,
}: {
  text: string;
  reminder?: boolean; rate?:number;
}) {
  const { locale, t } = useI18n();
  const [voice, setVoice] = useState(voicePreference);
  useEffect(() => {
    const update = () => setVoice(voicePreference());
    window.addEventListener("runset-audio-voice", update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener("runset-audio-voice", update);
      window.removeEventListener("storage", update);
    };
  }, []);
  const src = narrationFor(text, locale);
  return (
    <div className="narration-choice">
      {src && (
        <label className="voice-picker">
          {t("Reading voice")}{" "}
          <select
            aria-label={t("Reading voice")}
            value={voice}
            onChange={(e) => {
              const value = e.target.value;
              setVoice(value);
              try {
                localStorage.setItem("runset.audioVoice", value);
                window.dispatchEvent(new Event("runset-audio-voice"));
              } catch {
                /* Session choice remains available. */
              }
            }}
          >
            <option value="recorded">{t("Recorded guide")}</option>
            <option value="device">{t("Device voice")}</option>
          </select>
        </label>
      )}
      {src && voice !== "device" ? (
        <RecordedGuide
          key={`${locale}-${src}`}
          src={src}
          text={text}
          reminder={reminder}
        />
      ) : (
        <DeviceReadAloud rate={rate} text={text} reminder={reminder} />
      )}
    </div>
  );
}
