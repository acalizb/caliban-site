// How the writings are classified on /archivero.
// `items` are post slugs (the part after /p/ in the Substack URL). A slug can appear in more than one place.
// Posts not listed anywhere show up under "sin clasificar" so nothing disappears.
export const ARCHIVERO = [
  {
    es: "literatura",
    en: "literature",
    subtitle: "trastes y trozos",
    subtitle_en: "traces and scraps",
    sections: [
      { es: "prosa", en: "prose", items: ["carroza", "carriage", "camastros-contiguos"] },
      { es: "poesía", en: "poetry", items: ["in-the-moremarrow", "sintiendo-los-impulsos-del-tiempo"] },
    ],
  },
  {
    es: "filosofía y otros",
    en: "philosophy and others",
    sections: [
      { es: "traducciones", en: "translations", items: ["in-the-moremarrow", "paz-dialectic-solitude-translation"] },
      {
        es: "ensayos filos.",
        en: "philosophical essays",
        pending: [
          {
            title: "Cognition of the Whole",
            description: "Short notes on the limits Kant places on possible discursive cognition in teleology, aesthetics, and Nature. (And a quick remark on Goethe & Cassirer's responses.)",
            description_es: "Notas breves sobre los límites que Kant le impone a la posible cognición discursiva. (Y un comentario sobre las respuestas de Goethe & Cassirer)",
          },
        ],
      },
    ],
  },
  {
    es: "correspondencia",
    en: "correspondence",
    sections: [{ es: "c/ jose pablo pereda", en: "c/ jose pablo pereda", items: ["corr-1-intercambio-y-retorno"] }],
  },
];
