// Programme d'écoute, dans un fil séparé pour que l'écran reste fluide.
import * as ort from "./moteur/ort.wasm.min.mjs";

const PARTIES = [..."abcdefghijklmn"].map((l) => `modele/partie-a${l}`);
const TAILLE = 121931851;
const RESERVE = "ecoute-v2";
let session;

async function charger() {
  const tout = new Uint8Array(TAILLE);
  const reserve = await caches.open(RESERVE).catch(() => null);
  let place = 0;
  for (const url of PARTIES) {
    let rep = await reserve?.match(url);
    const garde = !!rep;
    if (!rep) rep = await fetch(url);
    if (!rep.ok) throw new Error("telechargement");
    const debut = place;
    const lecteur = rep.body.getReader();
    for (;;) {
      const { done, value } = await lecteur.read();
      if (done) break;
      tout.set(value, place);
      place += value.length;
      postMessage({ type: "avance", part: place / TAILLE });
    }
    if (!garde && reserve) await reserve.put(url, new Response(tout.slice(debut, place))).catch(() => {});
  }
  if (place !== TAILLE) { await caches.delete(RESERVE).catch(() => {}); throw new Error("incomplet"); }
  postMessage({ type: "reveil" });
  const moteur = await fetch("moteur/moteur.wasm.gz.bin");
  if (!moteur.ok) throw new Error("moteur");
  ort.env.wasm.wasmBinary = await new Response(moteur.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  ort.env.wasm.wasmPaths = new URL("./moteur/", import.meta.url).href;
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(3, navigator.hardwareConcurrency || 1) : 1;
  session = await ort.InferenceSession.create(tout, { executionProviders: ["wasm"] });
  await analyser(new Float32Array(16000)); // tour de chauffe
}

async function analyser(son) {
  const { logprobs } = await session.run({ audio: new ort.Tensor("float32", son, [1, son.length]) });
  const r = { donnees: logprobs.data.slice(), trames: logprobs.dims[1], largeur: logprobs.dims[2] };
  logprobs.dispose();
  return r;
}

onmessage = async ({ data }) => {
  try {
    if (data.type === "charger") { await charger(); postMessage({ type: "pret", fils: ort.env.wasm.numThreads }); }
    else { const s = await analyser(data.son); postMessage({ type: "sortie", id: data.id, ...s }, [s.donnees.buffer]); }
  } catch (e) { postMessage({ type: "erreur", id: data.id, detail: String(e?.message || e) }); }
};
