import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import "./App.css";
import { deviceStatus, prepareOffline, runTriage } from "./triage";
import { resizeToJpeg } from "./image";
import { STRINGS } from "./i18n";
import type { Kind, Lang, PhotoData, Spread, TriageOutput } from "./types";

export default function App() {
  const [kind, setKind] = useState<Kind>("poultry");
  const [lang, setLang] = useState<Lang>("en");
  const [spread, setSpread] = useState<Spread>("few");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<PhotoData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [out, setOut] = useState<TriageOutput | null>(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [dev, setDev] = useState("checking");
  const [dl, setDl] = useState<number | null>(null);
  const [outLang, setOutLang] = useState<Lang>("en");
  const [outKind, setOutKind] = useState<Kind>("poultry");
  const fileRef = useRef<HTMLInputElement>(null);
const camRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    deviceStatus().then(setDev);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
  const input = e.target;
  const f = input.files?.[0];
  if (!f) return;
  setError("");
  setOut(null);
  try {
    setPhoto(await resizeToJpeg(f));
  } catch (err) {
    setPhoto(null);
    setError("Could not read that photo (" + (err instanceof Error ? err.message : "unknown error") + "). Try a JPEG or PNG.");
  } finally {
    input.value = "";
  }
}

  async function onCheck() {
    if (!photo) return;
    setBusy(true);
    setError("");
    setOut(null);
    try {
      const o = await runTriage({ photo, kind, lang, spread, note, online });
      setOutLang(lang);
      setOutKind(kind);
      setOut(o);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function onPrepare() {
    setError("");
    setDl(0);
    try {
      await prepareOffline((p) => setDl(p));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setDl(null);
      setDev(await deviceStatus());
    }
  }

  const t = STRINGS[outLang];

  return (
    <div className="wrap">
      <header>
        <h1>FarmDoc <span>Lite</span></h1>
        <p className="sub">Snap a sick crop or bird. Get first-aid triage steps.</p>
        <div className="status">
          <span className={"dot " + (online ? "on" : "off")} />
          {online ? "Online" : "Offline"} · On-device AI: <b>{dev}</b>
        </div>
      </header>

      <section className="card">
        <div className="seg">
          <button className={kind === "poultry" ? "active" : ""} onClick={() => setKind("poultry")}>Poultry</button>
          <button className={kind === "crop" ? "active" : ""} onClick={() => setKind("crop")}>Crop</button>
        </div>

       <input ref={fileRef} type="file" accept="image/*" onChange={onFile} hidden />
      <input ref={camRef} type="file" accept="image/*" capture="environment" onChange={onFile} hidden />
        <button className="photo" onClick={() => fileRef.current?.click()}>
          {photo ? <img src={photo.previewUrl} alt="Selected" /> : <span>Tap to take or choose a photo</span>}
        </button>

        <div className="pick">
        <button onClick={() => camRef.current?.click()}>Take photo</button>
         <button onClick={() => fileRef.current?.click()}>Choose from gallery</button>
        </div>

        <label>How many are affected?
          <select value={spread} onChange={(e) => setSpread(e.target.value as Spread)}>
            <option value="few">Only a few</option>
            <option value="some">Some</option>
            <option value="most">Most or all</option>
          </select>
        </label>

        <label>Short note (optional)
          <textarea
            rows={3}
            placeholder={kind === "poultry" ? "e.g. 3 weeks old, coughing, not eating" : "e.g. maize, spots started a week ago"}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>

        <label>Language
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
            <option value="en">English (works offline)</option>
            <option value="ha">Hausa (needs internet)</option>
            <option value="pcm">Pidgin (needs internet)</option>
          </select>
        </label>

        <button className="primary" onClick={onCheck} disabled={!photo || busy}>
          {busy ? "Checking..." : "Check"}
        </button>

       <button className="ghost" onClick={onPrepare} disabled={dl !== null || !online || dev === "unavailable"}>
  {dev === "unavailable"
    ? "On-device AI not supported on this device (using cloud)"
    : dl === null
      ? "Get offline model"
      : `Downloading ${Math.round(dl * 100)}%`}
</button>
      </section>

      {error && <div className="error">{error}</div>}

      {out && (
        <section className="card result">
          <div className="row">
            <span className={"chip u-" + out.result.urgency}>Urgency: {out.result.urgency}</span>
            <span className={"chip src-" + out.source}>
              {out.source === "ON_DEVICE" ? "Ran on-device" : "Ran in cloud"}
            </span>
          </div>

          {!out.result.photoClear && <div className="warn">The photo is not clear enough. Try a closer, brighter photo.</div>}
          {out.result.seen && <p className="seen">{out.result.seen}</p>}

          {out.needsProfessional && (
            <div className="banner">
              {outKind === "poultry" ? t.seeVetPoultry : t.seeExtensionCrop}
              {out.escalated && <small>{t.escalated}</small>}
            </div>
          )}

          <h3>Likely causes</h3>
          <ul className="causes">
            {out.result.causes.map((c, i) => (
              <li key={i}>
                <b>{c.name}</b> <em>({c.confidence} confidence)</em>
                {c.why && <div>{c.why}</div>}
              </li>
            ))}
          </ul>

          <h3>What to do today</h3>
          <ol>
            {out.result.todayActions.map((a, i) => <li key={i}>{a}</li>)}
          </ol>

          {out.result.seeProfessional && (
            <>
              <h3>When to get help</h3>
              <p>{out.result.seeProfessional}</p>
            </>
          )}

          <p className="disclaimer">{t.disclaimer}</p>
        </section>
      )}
    </div>
  );
}
