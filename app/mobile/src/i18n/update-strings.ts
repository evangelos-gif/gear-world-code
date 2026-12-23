// «Νέα έκδοση έτοιμη» (owner 23/12/2026): the bar on Home when a downloaded Android update waits, in the 12 languages
// of the app. Never a price or a selling word (L107).
export const UPDATE_KEYS = ['updateReady', 'updateTap'] as const;

export type UpdateKey = (typeof UPDATE_KEYS)[number];

export const UPDATE_STRINGS: Record<string, Record<UpdateKey, string>> = {
  'en-GB': { updateReady: 'New version ready', updateTap: 'Tap to open it' },
  'el-GR': { updateReady: 'Νέα έκδοση έτοιμη', updateTap: 'Πατήστε για άνοιγμα' },
  'de-DE': { updateReady: 'Neue Version bereit', updateTap: 'Zum Öffnen tippen' },
  'fr-FR': { updateReady: 'Nouvelle version prête', updateTap: "Touchez pour l'ouvrir" },
  'it-IT': { updateReady: 'Nuova versione pronta', updateTap: 'Tocca per aprirla' },
  'es-ES': { updateReady: 'Nueva versión lista', updateTap: 'Toca para abrirla' },
  'pt-PT': { updateReady: 'Nova versão pronta', updateTap: 'Toque para a abrir' },
  'nl-NL': { updateReady: 'Nieuwe versie klaar', updateTap: 'Tik om te openen' },
  'sq-AL': { updateReady: 'Version i ri gati', updateTap: 'Prekni për ta hapur' },
  'ro-RO': { updateReady: 'Versiune nouă pregătită', updateTap: 'Atingeți pentru a o deschide' },
  'ru-RU': { updateReady: 'Новая версия готова', updateTap: 'Нажмите, чтобы открыть' },
  'pl-PL': { updateReady: 'Nowa wersja gotowa', updateTap: 'Dotknij, aby otworzyć' }
};
