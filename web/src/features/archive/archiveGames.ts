export const archiveGames = {
  decifr: { label: "Decifr", shortLabel: "Decifr" },
  backword: { label: "Backword", shortLabel: "Backword" },
  midword: { label: "Midword", shortLabel: "Midword" },
  anagram: { label: "Anagram", shortLabel: "Anagram" },
  daily: { label: "Quick Crossword", shortLabel: "Quick" },
  weekly: { label: "Pro Crossword", shortLabel: "Pro" }
};

export type ArchiveGameType = keyof typeof archiveGames;
