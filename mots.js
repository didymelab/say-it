// Les 10 mots de l'essai. Sons notés en ARPABET.
// variantes : façons acceptées de dire le mot. sons : ce qu'on vérifie.
//   place  : rang du son dans la première variante
//   rivaux : sons qu'une personne francophone met souvent à la place ("-" = son oublié)
// tolerance : écart admis avant de répondre « mot non reconnu » (3 par défaut)
//   vert   : marge exigée pour « bien dit » (0 par défaut)
//   doux   : mesure moins sûre, donc jamais de rouge
// nuance : différence britannique / américain, signalée sans jamais compter comme une faute.
const TH = "Pose le bout de la langue entre les dents, puis souffle doucement, sans la voix.";
const DH = "Pose le bout de la langue entre les dents et fais vibrer la voix.";

export const MOTS = [
  {
    mot: "think", sens: "penser",
    lettres: [["th", 0], ["i", 1], ["nk"]],
    variantes: ["TH IH NG K"],
    conseil: TH,
    sons: [
      { place: 0, rivaux: { S: "J’entends un « s », comme dans sink. ", F: "J’entends un « f ». ", T: "J’entends un « t ». ", Z: "J’entends un « z ». " }, aide: TH },
      { place: 1, rivaux: { IY: "Ton « i » est trop français. " }, aide: "Fais-le plus court et plus mou, presque vers « é »." },
    ],
  },
  {
    mot: "this", sens: "ce, ceci",
    lettres: [["th", 0], ["i", 1], ["s"]],
    variantes: ["DH IH S"],
    conseil: DH,
    sons: [
      { place: 0, rivaux: { Z: "J’entends un « z ». ", D: "J’entends un « d ». ", V: "J’entends un « v ». " }, aide: DH },
      { place: 1, rivaux: { IY: "Ton « i » est trop français. " }, aide: "Fais-le plus court et plus mou, presque vers « é »." },
    ],
  },
  {
    mot: "house", sens: "maison",
    lettres: [["h", 0], ["ou"], ["se"]],
    variantes: ["HH AW S"],
    conseil: "Commence par un souffle, comme pour faire de la buée sur une vitre.",
    sons: [
      { place: 0, rivaux: { "-": "Je n’entends pas le « h ». " }, aide: "Souffle comme pour faire de la buée sur une vitre, puis dis « aouss »." },
    ],
  },
  {
    mot: "ship", sens: "bateau",
    lettres: [["sh"], ["i", 1], ["p"]],
    variantes: ["SH IH P"],
    conseil: "Un « i » court et mou, presque entre « i » et « é ». Ne souris pas.",
    sons: [
      { place: 1, rivaux: { IY: "J’entends plutôt sheep, le mouton. " }, aide: "Raccourcis le « i » et relâche la bouche, presque vers « é »." },
    ],
  },
  {
    mot: "sheep", sens: "mouton",
    lettres: [["sh"], ["ee", 1], ["p"]],
    variantes: ["SH IY P"],
    conseil: "Un « i » long : étire les lèvres comme pour sourire et tiens le son.",
    sons: [
      { place: 1, rivaux: { IH: "J’entends plutôt ship, le bateau. " }, aide: "Souris et tiens le « i » plus longtemps." },
    ],
  },
  {
    mot: "full", sens: "plein",
    lettres: [["f"], ["u", 1], ["ll"]],
    variantes: ["F UH L"],
    conseil: "Un « ou » court et mou, les lèvres à peine arrondies.",
    sons: [
      { place: 1, doux: true, rivaux: { UW: "J’entends peut-être fool. " }, aide: "Raccourcis le « ou » et relâche les lèvres." },
    ],
  },
  {
    mot: "fool", sens: "idiot",
    lettres: [["f"], ["oo", 1], ["l"]],
    variantes: ["F UW L"],
    conseil: "Un « ou » long, les lèvres bien arrondies.",
    sons: [
      { place: 1, doux: true, rivaux: { UH: "J’entends peut-être full. " }, aide: "Arrondis les lèvres et tiens le « ou » plus longtemps." },
    ],
  },
  {
    mot: "car", sens: "voiture",
    lettres: [["c"], ["ar", 1]],
    variantes: ["K AA", "K AO", "K AA R"],
    conseil: "Un long « a » grave, bouche bien ouverte. Le « r » ne s’entend pas.",
    sons: [
      { place: 1, doux: true, rivaux: { AE: "Ton « a » est un peu trop français. ", AH: "Ton « a » est un peu court. " }, aide: "Ouvre grand la bouche, comme chez le médecin, et tiens le son." },
    ],
    nuance: { attendu: "K AA", autre: "K AA R", texte: "On entend le « r », comme aux États-Unis. Au Royaume-Uni, il disparaît." },
  },
  {
    mot: "bath", sens: "bain",
    lettres: [["b"], ["a"], ["th", 2]],
    variantes: ["B AA TH", "B AE TH", "B AO TH"],
    conseil: "Un long « a » grave, puis la langue entre les dents pour finir.",
    sons: [
      { place: 2, rivaux: { S: "J’entends un « s » à la fin. ", F: "J’entends un « f » à la fin. ", T: "J’entends un « t » à la fin. " }, aide: "Termine avec le bout de la langue entre les dents, en soufflant." },
    ],
    nuance: { attendu: "B AA TH", autre: "B AE TH", texte: "Ton « a » sonne américain. À Londres, il est long et grave." },
  },
  {
    mot: "comfortable", sens: "confortable", tolerance: 3.8,
    lettres: [["c"], ["o", 1], ["mfortable", "rythme"]],
    variantes: ["K AH M F T AH B AH L", "K AH M F T ER B AH L", "K AH M F AH T AH B AH L"],
    conseil: "Trois temps seulement : KUMF, te, beul. Appuie fort sur le premier.",
    sons: [
      { place: 1, vert: 3, rivaux: { AO: "Le début ressemble au « o » français. ", AA: "Le début ressemble au « o » français. ", OW: "Le début ressemble au « o » français. " }, aide: "Dis plutôt « keumf »." },
      {
        place: "rythme", vert: 4,
        entiers: ["K AO M F AO R T EY B AH L", "K AA M F AO R T AH B AH L", "K AH M F AO R T EY B AH L", "K AO N F AO R T AH B AH L", "K AH M F ER T EY B AH L",
          "K AO N F AO R T EY B AH L", "K AO N F AO R T AA B AH L", "K OW N F AO R T EY B AH L", "K AO N F AO R T EH B AH L", "K AO M F AO R T AE B AH L", "K AO M F AO R T AA B AH L"],
        message: "Tu prononces toutes les lettres. ", aide: "Garde trois temps : KUMF, te, beul.",
      },
    ],
  },
];
