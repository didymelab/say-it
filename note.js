// Note la prononciation : compare la probabilité du mot bien dit à celle des erreurs typiques.
const SONS = "AA AE AH AO AW AY B CH D DH EH ER EY F G HH IH IY JH K L M N NG OW OY P R S SH T TH UH UW V W Y Z ZH".split(" ");
const RANG = Object.fromEntries(SONS.map((s, i) => [s, i]));
const BLANC = 40;

const somme = (a, b) => {
  if (a === -Infinity) return b;
  if (b === -Infinity) return a;
  return a > b ? a + Math.log1p(Math.exp(b - a)) : b + Math.log1p(Math.exp(a - b));
};

// Probabilité (en log) qu'une suite de sons ait été dite, tous alignements confondus.
export function vraisemblance({ donnees, trames, largeur }, suite) {
  const pas = [BLANC];
  for (const s of suite) pas.push(RANG[s], BLANC);
  const n = pas.length;
  let a = new Float64Array(n).fill(-Infinity);
  a[0] = donnees[BLANC];
  a[1] = donnees[pas[1]];
  for (let t = 1; t < trames; t++) {
    const b = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let v = a[i];
      if (i > 0) v = somme(v, a[i - 1]);
      if (i > 1 && pas[i] !== BLANC && pas[i] !== pas[i - 2]) v = somme(v, a[i - 2]);
      b[i] = v + donnees[t * largeur + pas[i]];
    }
    a = b;
  }
  return somme(a[n - 1], a[n - 2]);
}

const SEUIL_ROUGE = -2;
const SEUIL_INCONNU = 3;

export function noter(sortie, fiche) {
  const variantes = fiche.variantes.map((v) => v.split(" "));
  const scores = variantes.map((v) => vraisemblance(sortie, v));
  const juste = Math.max(...scores);
  let meilleur = juste;

  const sons = fiche.sons.map((son) => {
    let rival = -Infinity, message = "";
    const essayer = (suite, texte) => {
      const v = vraisemblance(sortie, suite);
      if (v > rival) { rival = v; message = texte; }
    };
    if (son.entiers) for (const e of son.entiers) essayer(e.split(" "), son.message);
    else for (const [r, texte] of Object.entries(son.rivaux))
      for (const v of variantes) {
        const suite = [...v];
        suite.splice(son.place, 1, ...(r === "-" ? [] : [r]));
        essayer(suite, texte);
      }
    meilleur = Math.max(meilleur, rival);
    const marge = juste - rival;
    const couleur = marge >= (son.vert ?? 0) ? "bien" : marge < SEUIL_ROUGE && !son.doux ? "arevoir" : "presque";
    return { place: son.place, marge, couleur, message: message + son.aide };
  });

  // Le meilleur chemin libre : s'il est très loin du mot attendu, c'est un autre mot ou du bruit.
  let libre = 0;
  const { donnees, trames, largeur } = sortie;
  for (let t = 0; t < trames; t++) {
    let m = -Infinity;
    for (let k = 0; k <= BLANC; k++) m = Math.max(m, donnees[t * largeur + k]);
    libre += m;
  }
  const ecart = (libre - meilleur) / variantes[scores.indexOf(juste)].length;

  let nuance = null;
  if (fiche.nuance) {
    const d = vraisemblance(sortie, fiche.nuance.autre.split(" ")) - vraisemblance(sortie, fiche.nuance.attendu.split(" "));
    if (d > 3) nuance = fiche.nuance.texte;
  }
  return { reconnu: ecart <= (fiche.tolerance ?? SEUIL_INCONNU), ecart, sons, nuance };
}

// Coupe les silences et met le son à l'échelle attendue par le programme d'écoute (16 kHz).
export function preparer(x) {
  const F = 400, marge = 3200;
  let e = 0, max = 0;
  const energie = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    e += x[i] * x[i];
    if (i >= F) e -= x[i - F] * x[i - F];
    energie[i] = e;
    if (e > max) max = e;
  }
  let debut = 0, fin = x.length - 1;
  while (debut < fin && energie[debut] < max * 1e-3) debut++;
  while (fin > debut && energie[fin] < max * 1e-3) fin--;
  debut = Math.max(0, debut - F / 2 - marge);
  fin = Math.min(x.length, fin - F / 2 + marge);
  const y = new Float32Array(fin - debut + 2 * marge);
  y.set(x.subarray(debut, fin), marge);
  let m = 0, v = 0;
  for (const s of y) m += s;
  m /= y.length;
  for (const s of y) v += (s - m) ** 2;
  const ecartType = Math.sqrt(v / y.length) + 1e-7;
  for (let i = 0; i < y.length; i++) y[i] = (y[i] - m) / ecartType;
  return y;
}
