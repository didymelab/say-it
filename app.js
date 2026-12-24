import { MOTS } from "./mots.js";
import { noter, preparer } from "./note.js";

const $ = (id) => document.getElementById(id);
const ESSAIS_MAX = 3;
const ORDRE = { arevoir: 0, presque: 1, bien: 2 };
const TEXTES = { bien: "Bien dit !", presque: "Presque.", arevoir: "À retravailler." };

let rang = 0, essais = 0, resultats = [], durees = [], occupe = false, prise = null, maVoix = null;

/* ---------- Programme d'écoute ---------- */
const ecoute = new Worker("ecoute.js", { type: "module" });
const attentes = new Map();
let numero = 0, pret;
ecoute.onmessage = ({ data }) => {
  if (data.type === "avance") {
    $("avance").style.transform = `scaleX(${data.part})`;
    $("etat").textContent = `Téléchargement : ${Math.round(data.part * 100)} %`;
  } else if (data.type === "reveil") $("etat").textContent = "Préparation, encore quelques secondes…";
  else if (data.type === "pret") pret.resolve();
  else if (data.type === "sortie") { attentes.get(data.id)?.resolve(data); attentes.delete(data.id); }
  else if (data.type === "erreur") (attentes.get(data.id) || pret).reject(new Error(data.detail));
};
ecoute.onerror = () => pret?.reject(new Error("programme"));
function analyser(son) {
  const id = ++numero;
  return new Promise((resolve, reject) => {
    attentes.set(id, { resolve, reject });
    ecoute.postMessage({ type: "analyser", id, son }, [son.buffer]);
  });
}

$("commencer").onclick = async () => {
  $("commencer").hidden = true;
  $("chargement").hidden = false;
  try {
    await new Promise((resolve, reject) => { pret = { resolve, reject }; ecoute.postMessage({ type: "charger" }); });
    ouvrir("exercice");
    montrer(0);
  } catch {
    $("chargement").hidden = true;
    $("commencer").hidden = false;
    $("commencer").textContent = "Réessayer";
    $("info").textContent = "Le chargement n’a pas abouti. Vérifie le Wi-Fi, puis réessaie.";
  }
};

function ouvrir(ecran) {
  for (const e of ["accueil", "exercice", "bilan"]) $(e).hidden = e !== ecran;
  scrollTo(0, 0);
}

/* ---------- Voix modèle ---------- */
const lecteur = new Audio();
lecteur.preload = "auto";
function jouer(source, vitesse = 1) {
  if (prise) return;
  if (navigator.audioSession) navigator.audioSession.type = "playback";
  lecteur.src = source;
  lecteur.preservesPitch = true;
  lecteur.defaultPlaybackRate = lecteur.playbackRate = vitesse;
  lecteur.play().catch(() => {});
}
const voix = () => `voix/${MOTS[rang].mot}.m4a`;
$("ecouter").onclick = () => jouer(voix());
$("lent").onclick = () => jouer(voix(), 0.6);
$("mavoix").onclick = () => maVoix && jouer(maVoix);

/* ---------- Un mot ---------- */
function montrer(n) {
  rang = n; essais = 0;
  const f = MOTS[n];
  $("mot").classList.toggle("long", f.mot.length > 7);
  $("mot").setAttribute("aria-label", f.mot);
  colorer();
  $("sens").textContent = f.sens;
  $("suivant").textContent = "Passer ce mot";
  annoncer("", "", f.conseil);
  $("mavoix").hidden = true;
  $("parler-texte").textContent = "Je répète";
  dessinerSuivi();
}
function colorer(sons = []) {
  $("mot").replaceChildren(...MOTS[rang].lettres.map(([texte, place]) => {
    const s = document.createElement("span");
    s.textContent = texte;
    const son = place === undefined ? null : sons.find((x) => x.place === place);
    if (son) s.className = son.couleur;
    return s;
  }));
}
function annoncer(couleur, titre, aide, nuance = "") {
  $("verdict").className = couleur;
  $("verdict").textContent = titre;
  $("aide").textContent = aide;
  $("nuance").textContent = nuance;
}
function dessinerSuivi() {
  $("suivi").setAttribute("aria-label", `Mot ${rang + 1} sur ${MOTS.length}`);
  $("suivi").replaceChildren(...MOTS.map((_, i) => {
    const t = document.createElement("i");
    t.className = resultats[i] || (i === rang ? "ici" : "");
    return t;
  }));
}
$("suivant").onclick = () => {
  if (occupe) return;
  if (rang + 1 < MOTS.length) montrer(rang + 1);
  else finir();
};

/* ---------- Micro ---------- */
$("parler").onclick = async () => {
  if (prise) return prise.arreter();
  if (occupe) return;
  occupe = true;
  bloquer(true);
  lecteur.pause();
  try {
    const son = await enregistrer();
    if (!son) annoncer("", "Je n’ai rien entendu.", "Rapproche-toi du téléphone et parle un peu plus fort.");
    else await juger(son.x, son.taux);
  } catch (e) {
    if (e.name === "NotAllowedError") annoncer("", "Le micro est bloqué.", "Autorise le micro pour cette page, puis réessaie.");
    else annoncer("", "Petit souci.", "L’analyse n’a pas marché. Réessaie.");
  }
  occupe = false;
  bloquer(false);
};
function bloquer(oui) {
  for (const id of ["ecouter", "lent", "suivant", "mavoix"]) $(id).disabled = oui;
  if (!oui) { $("parler").disabled = false; $("parler-texte").textContent = essais ? "Je recommence" : "Je répète"; $("niveau").style.transform = ""; }
}

async function enregistrer() {
  if (navigator.audioSession) navigator.audioSession.type = "play-and-record";
  $("parler-texte").textContent = "Un instant…";
  const ctx = new AudioContext();
  let flux;
  try {
    flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
    await ctx.resume();
    await ctx.audioWorklet.addModule("prise.js");
    const noeud = new AudioWorkletNode(ctx, "prise");
    const muet = new GainNode(ctx, { gain: 0 });
    ctx.createMediaStreamSource(flux).connect(noeud).connect(muet).connect(ctx.destination);
    const blocs = [];
    let total = 0, silence = 0, parle = 0, fond = 1, cumul = 0, compte = 0;
    const PAS = ctx.sampleRate / 50;
    $("parler-texte").textContent = "Parle maintenant";
    await new Promise((fin) => {
      const limite = setTimeout(fin, 6000);
      prise = { arreter: () => { clearTimeout(limite); fin(); } };
      noeud.port.onmessage = ({ data }) => {
        blocs.push(data); total += data.length;
        for (const v of data) cumul += v * v;
        compte += data.length;
        if (compte < PAS) return;
        const force = Math.sqrt(cumul / compte), duree = compte / ctx.sampleRate;
        cumul = compte = 0;
        fond = Math.min(fond, Math.max(force, 0.002));
        if (force > Math.max(0.01, fond * 4)) { parle += duree; silence = 0; } else silence += duree;
        $("niveau").style.transform = `scaleX(${Math.min(1, force * 6)})`;
        if (parle > 0.12 && silence > 0.8) prise?.arreter();
      };
    });
    noeud.port.onmessage = null;
    if (parle < 0.12) return null;
    const x = new Float32Array(total);
    let p = 0;
    for (const b of blocs) { x.set(b, p); p += b.length; }
    return { x, taux: ctx.sampleRate };
  } finally {
    prise = null;
    flux?.getTracks().forEach((t) => t.stop());
    ctx.close().catch(() => {});
  }
}

async function en16k(x, taux) {
  if (taux === 16000) return x;
  const hors = new OfflineAudioContext(1, Math.ceil((x.length * 16000) / taux), 16000);
  const tampon = hors.createBuffer(1, x.length, taux);
  tampon.copyToChannel(x, 0);
  const source = new AudioBufferSourceNode(hors, { buffer: tampon });
  source.connect(hors.destination);
  source.start();
  return (await hors.startRendering()).getChannelData(0);
}

function enWav(x) {
  let max = 1e-4;
  for (const v of x) max = Math.max(max, Math.abs(v));
  const d = new DataView(new ArrayBuffer(44 + x.length * 2));
  const ecrire = (p, t) => [...t].forEach((c, i) => d.setUint8(p + i, c.charCodeAt(0)));
  ecrire(0, "RIFF"); d.setUint32(4, 36 + x.length * 2, true); ecrire(8, "WAVEfmt ");
  d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, 16000, true); d.setUint32(28, 32000, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true);
  ecrire(36, "data"); d.setUint32(40, x.length * 2, true);
  x.forEach((v, i) => d.setInt16(44 + i * 2, (v / max) * 29000, true));
  return new Blob([d], { type: "audio/wav" });
}

/* ---------- Note ---------- */
export async function juger(x, taux) {
  $("parler").disabled = true;
  $("parler-texte").textContent = "J’écoute…";
  $("niveau").style.transform = "";
  const depart = performance.now();
  const son = await en16k(x, taux);
  const note = noter(await analyser(preparer(son)), MOTS[rang]);
  durees.push((performance.now() - depart) / 1000);
  if (maVoix) URL.revokeObjectURL(maVoix);
  maVoix = URL.createObjectURL(enWav(son));
  $("mavoix").hidden = false;

  if (!note.reconnu) {
    colorer();
    annoncer("", "Je n’ai pas reconnu le mot.", "Réécoute le modèle, puis dis seulement ce mot.");
    return note;
  }
  essais++;
  colorer(note.sons);
  const pire = note.sons.reduce((a, b) => (ORDRE[b.couleur] < ORDRE[a.couleur] || (b.couleur === a.couleur && b.marge < a.marge) ? b : a));
  const c = pire.couleur;
  const avant = resultats[rang];
  if (!avant || ORDRE[c] > ORDRE[avant]) resultats[rang] = c;
  dessinerSuivi();
  if (c === "bien") annoncer(c, TEXTES[c], note.nuance ? "" : "Tu peux passer au suivant.", note.nuance || "");
  else annoncer(c, TEXTES[c], pire.message, essais >= ESSAIS_MAX ? "Trois essais, c’est assez pour aujourd’hui. Passe au suivant." : "");
  $("suivant").textContent = rang + 1 < MOTS.length ? "Mot suivant" : "Voir le bilan";
  return note;
}

/* ---------- Bilan ---------- */
function finir() {
  const bons = resultats.filter((r) => r === "bien").length;
  $("bilan-titre").textContent = bons > 1 ? `${bons} mots bien dits sur ${MOTS.length}` : `${bons} mot bien dit sur ${MOTS.length}`;
  const noms = { bien: "Bien dit", presque: "Presque", arevoir: "À retravailler" };
  $("bilan-liste").replaceChildren(...MOTS.map((m, i) => {
    const li = document.createElement("li"), b = document.createElement("b"), s = document.createElement("span");
    b.lang = "en"; b.textContent = m.mot;
    s.textContent = noms[resultats[i]] || "Passé"; s.className = resultats[i] || "";
    li.append(b, s);
    return li;
  }));
  const moyenne = durees.reduce((a, b) => a + b, 0) / durees.length;
  $("mesures").textContent = durees.length ? `Pour l’essai : ${durees.length} analyses, ${moyenne.toFixed(1).replace(".", ",")} s en moyenne, ${Math.max(...durees).toFixed(1).replace(".", ",")} s au plus long.` : "";
  ouvrir("bilan");
}
$("refaire").onclick = () => { resultats = []; durees = []; ouvrir("exercice"); montrer(0); };
