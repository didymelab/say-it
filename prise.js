// Récupère le son brut du micro.
registerProcessor("prise", class extends AudioWorkletProcessor {
  process([entree]) {
    if (entree[0]) this.port.postMessage(entree[0].slice());
    return true;
  }
});
