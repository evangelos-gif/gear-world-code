// «Θύμισέ μου» / "Remind me" (owner 21/12/2026, chat 1 block ~15:20): the Greek name-day calendar of the app.
// Plain data and date maths, no React, so it is tested with plain Node. The dates are the Greek Orthodox ones (new
// calendar); the movable ones follow Orthodox Easter and are worked out for every year.

/** How the day of a name is found: a fixed day, a number of days from Orthodox Easter, or Saint George / Saint Mark. */
export type NameDayRule = { m: number; d: number } | { easter: number } | { rule: 'george' | 'mark' };

export type NameDay = {
  /** Latin letters, stable: what is stored on the phone. */
  id: string;
  /** The name as people say it, Greek. */
  el: string;
  /** The name in Latin letters (what non-Greek screens show next to the Greek). */
  lat: string;
  /** The full church name, when it differs (helps the search: «Γεώργιος» finds «Γιώργος»). */
  full?: string;
  when: NameDayRule;
  /** The page https://gearworld.gr/dora/<dora>/ of this name day, when there is one. */
  dora?: string;
};

// The pages https://gearworld.gr/dora/<slug>/ that exist (21/12/2026, sites/gwh/gr-lists.js; any other slug is 404).
export const DORA_PAGES: readonly string[] = ['vasilis', 'fotis', 'giannis', 'christos', 'stefanos'];

const f = (m: number, d: number) => ({ m, d });
const e = (easter: number) => ({ easter });

// About 80 of the most common Greek names. GR · Manager checks the list; a missing name is one line here.
export const NAME_DAYS: readonly NameDay[] = [
  { id: 'vasilis', el: 'Βασίλης', lat: 'Vasilis', full: 'Βασίλειος', when: f(1, 1), dora: 'vasilis' },
  { id: 'vasiliki', el: 'Βασιλική', lat: 'Vasiliki', when: f(1, 1), dora: 'vasilis' },
  { id: 'fotis', el: 'Φώτης', lat: 'Fotis', full: 'Φώτιος', when: f(1, 6), dora: 'fotis' },
  { id: 'fanis', el: 'Φάνης', lat: 'Fanis', full: 'Θεοφάνης', when: f(1, 6) },
  { id: 'giannis', el: 'Γιάννης', lat: 'Giannis', full: 'Ιωάννης', when: f(1, 7), dora: 'giannis' },
  { id: 'ioanna', el: 'Ιωάννα', lat: 'Ioanna', when: f(1, 7), dora: 'giannis' },
  { id: 'antonis', el: 'Αντώνης', lat: 'Antonis', full: 'Αντώνιος', when: f(1, 17) },
  { id: 'antonia', el: 'Αντωνία', lat: 'Antonia', when: f(1, 17) },
  { id: 'thanasis', el: 'Θανάσης', lat: 'Thanasis', full: 'Αθανάσιος', when: f(1, 18) },
  { id: 'athanasia', el: 'Αθανασία', lat: 'Athanasia', when: f(1, 18) },
  { id: 'efthymis', el: 'Ευθύμης', lat: 'Efthymis', full: 'Ευθύμιος', when: f(1, 20) },
  { id: 'grigoris', el: 'Γρηγόρης', lat: 'Grigoris', full: 'Γρηγόριος', when: f(1, 25) },
  { id: 'charalampos', el: 'Χαράλαμπος', lat: 'Charalampos', when: f(2, 10) },
  { id: 'charalampia', el: 'Χαραλαμπία', lat: 'Charalampia', when: f(2, 10) },
  { id: 'vangelis', el: 'Βαγγέλης', lat: 'Vangelis', full: 'Ευάγγελος', when: f(3, 25) },
  { id: 'evangelia', el: 'Ευαγγελία', lat: 'Evangelia', when: f(3, 25) },
  { id: 'thodoris', el: 'Θοδωρής', lat: 'Thodoris', full: 'Θεόδωρος', when: e(-43) },
  { id: 'lazaros', el: 'Λάζαρος', lat: 'Lazaros', when: e(-8) },
  { id: 'anastasis', el: 'Αναστάσης', lat: 'Anastasis', full: 'Αναστάσιος', when: e(0) },
  { id: 'pigi', el: 'Πηγή', lat: 'Pigi', when: e(5) },
  { id: 'thomas', el: 'Θωμάς', lat: 'Thomas', when: e(7) },
  { id: 'foteini', el: 'Φωτεινή', lat: 'Foteini', when: e(28) },
  { id: 'giorgos', el: 'Γιώργος', lat: 'Giorgos', full: 'Γεώργιος', when: { rule: 'george' } },
  { id: 'georgia', el: 'Γεωργία', lat: 'Georgia', when: { rule: 'george' } },
  { id: 'markos', el: 'Μάρκος', lat: 'Markos', when: { rule: 'mark' } },
  { id: 'eirini', el: 'Ειρήνη', lat: 'Eirini', when: f(5, 5) },
  { id: 'kostas', el: 'Κώστας', lat: 'Kostas', full: 'Κωνσταντίνος', when: f(5, 21) },
  { id: 'konstantina', el: 'Κωνσταντίνα', lat: 'Konstantina', when: f(5, 21) },
  { id: 'eleni', el: 'Ελένη', lat: 'Eleni', when: f(5, 21) },
  { id: 'petros', el: 'Πέτρος', lat: 'Petros', when: f(6, 29) },
  { id: 'pavlos', el: 'Παύλος', lat: 'Pavlos', when: f(6, 29) },
  { id: 'apostolos', el: 'Απόστολος', lat: 'Apostolos', when: f(6, 30) },
  { id: 'kyriaki', el: 'Κυριακή', lat: 'Kyriaki', when: f(7, 7) },
  { id: 'marina', el: 'Μαρίνα', lat: 'Marina', when: f(7, 17) },
  { id: 'margarita', el: 'Μαργαρίτα', lat: 'Margarita', when: f(7, 17) },
  { id: 'ilias', el: 'Ηλίας', lat: 'Ilias', when: f(7, 20) },
  { id: 'christina', el: 'Χριστίνα', lat: 'Christina', when: f(7, 24) },
  { id: 'anna', el: 'Άννα', lat: 'Anna', when: f(7, 25) },
  { id: 'paraskevi', el: 'Παρασκευή', lat: 'Paraskevi', when: f(7, 26) },
  { id: 'pantelis', el: 'Παντελής', lat: 'Pantelis', full: 'Παντελεήμων', when: f(7, 27) },
  { id: 'sotiris', el: 'Σωτήρης', lat: 'Sotiris', full: 'Σωτήριος', when: f(8, 6) },
  { id: 'sotiria', el: 'Σωτηρία', lat: 'Sotiria', when: f(8, 6) },
  { id: 'maria', el: 'Μαρία', lat: 'Maria', when: f(8, 15) },
  { id: 'panagiotis', el: 'Παναγιώτης', lat: 'Panagiotis', when: f(8, 15) },
  { id: 'panagiota', el: 'Παναγιώτα', lat: 'Panagiota', when: f(8, 15) },
  { id: 'despoina', el: 'Δέσποινα', lat: 'Despoina', when: f(8, 15) },
  { id: 'alexandros', el: 'Αλέξανδρος', lat: 'Alexandros', when: f(8, 30) },
  { id: 'stavros', el: 'Σταύρος', lat: 'Stavros', when: f(9, 14) },
  { id: 'stavroula', el: 'Σταυρούλα', lat: 'Stavroula', when: f(9, 14) },
  { id: 'sofia', el: 'Σοφία', lat: 'Sofia', when: f(9, 17) },
  { id: 'elpida', el: 'Ελπίδα', lat: 'Elpida', when: f(9, 17) },
  { id: 'agapi', el: 'Αγάπη', lat: 'Agapi', when: f(9, 17) },
  { id: 'stathis', el: 'Στάθης', lat: 'Stathis', full: 'Ευστάθιος', when: f(9, 20) },
  { id: 'loukas', el: 'Λουκάς', lat: 'Loukas', when: f(10, 18) },
  { id: 'iakovos', el: 'Ιάκωβος', lat: 'Iakovos', when: f(10, 23) },
  { id: 'dimitris', el: 'Δημήτρης', lat: 'Dimitris', full: 'Δημήτριος', when: f(10, 26) },
  { id: 'dimitra', el: 'Δήμητρα', lat: 'Dimitra', when: f(10, 26) },
  { id: 'michalis', el: 'Μιχάλης', lat: 'Michalis', full: 'Μιχαήλ', when: f(11, 8) },
  { id: 'angelos', el: 'Άγγελος', lat: 'Angelos', when: f(11, 8) },
  { id: 'angeliki', el: 'Αγγελική', lat: 'Angeliki', when: f(11, 8) },
  { id: 'gavriil', el: 'Γαβριήλ', lat: 'Gavriil', when: f(11, 8) },
  { id: 'nektarios', el: 'Νεκτάριος', lat: 'Nektarios', when: f(11, 9) },
  { id: 'minas', el: 'Μηνάς', lat: 'Minas', when: f(11, 11) },
  { id: 'filippos', el: 'Φίλιππος', lat: 'Filippos', when: f(11, 14) },
  { id: 'matthaios', el: 'Ματθαίος', lat: 'Matthaios', when: f(11, 16) },
  { id: 'katerina', el: 'Κατερίνα', lat: 'Katerina', full: 'Αικατερίνη', when: f(11, 25) },
  { id: 'andreas', el: 'Ανδρέας', lat: 'Andreas', when: f(11, 30) },
  { id: 'varvara', el: 'Βαρβάρα', lat: 'Varvara', when: f(12, 4) },
  { id: 'savvas', el: 'Σάββας', lat: 'Savvas', when: f(12, 5) },
  { id: 'nikos', el: 'Νίκος', lat: 'Nikos', full: 'Νικόλαος', when: f(12, 6) },
  { id: 'nikoleta', el: 'Νικολέτα', lat: 'Nikoleta', when: f(12, 6) },
  { id: 'spyros', el: 'Σπύρος', lat: 'Spyros', full: 'Σπυρίδων', when: f(12, 12) },
  { id: 'spyridoula', el: 'Σπυριδούλα', lat: 'Spyridoula', when: f(12, 12) },
  { id: 'lefteris', el: 'Λευτέρης', lat: 'Lefteris', full: 'Ελευθέριος', when: f(12, 15) },
  { id: 'eleftheria', el: 'Ελευθερία', lat: 'Eleftheria', when: f(12, 15) },
  { id: 'anastasia', el: 'Αναστασία', lat: 'Anastasia', when: f(12, 22) },
  { id: 'evgenia', el: 'Ευγενία', lat: 'Evgenia', when: f(12, 24) },
  { id: 'christos', el: 'Χρήστος', lat: 'Christos', when: f(12, 25), dora: 'christos' },
  { id: 'manolis', el: 'Μανώλης', lat: 'Manolis', full: 'Εμμανουήλ', when: f(12, 26) },
  { id: 'stefanos', el: 'Στέφανος', lat: 'Stefanos', when: f(12, 27), dora: 'stefanos' },
  { id: 'stefania', el: 'Στεφανία', lat: 'Stefania', when: f(12, 27), dora: 'stefanos' }
];

export function nameDay(id: unknown): NameDay | null {
  return NAME_DAYS.find(n => n.id === id) ?? null;
}

/** A calendar day without a time: { y, m (1-12), d }. */
export type Day = { y: number; m: number; d: number };

const utc = (x: Day) => Date.UTC(x.y, x.m - 1, x.d);
const fromUtc = (ms: number): Day => {
  const t = new Date(ms);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};
export const addDays = (x: Day, n: number): Day => fromUtc(utc(x) + n * 86400000);
export const compareDays = (a: Day, b: Day): number => Math.sign(utc(a) - utc(b));
export const isoDay = (x: Day): string => `${x.y}-${String(x.m).padStart(2, '0')}-${String(x.d).padStart(2, '0')}`;

/** Orthodox Easter Sunday (Gregorian calendar), 1900-2099: Meeus' Julian algorithm plus 13 days. */
export function orthodoxEaster(year: number): Day {
  const a = year % 4, b = year % 7, c = year % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31);
  const day = ((d + e + 114) % 31) + 1;
  return addDays({ y: year, m: month, d: day }, 13);
}

/**
 * The day of a name in a year. Saint George (23 April): on Easter Monday when 23 April is on or before Easter Sunday.
 * Saint Mark (25 April): on Easter Tuesday when 25 April is on or before Easter Monday.
 */
export function nameDayIn(n: NameDay, year: number): Day {
  const w = n.when;
  if ('easter' in w) return addDays(orthodoxEaster(year), w.easter);
  if ('rule' in w) {
    const easter = orthodoxEaster(year);
    if (w.rule === 'george') {
      const day = { y: year, m: 4, d: 23 };
      return compareDays(day, easter) <= 0 ? addDays(easter, 1) : day;
    }
    const day = { y: year, m: 4, d: 25 };
    return compareDays(day, addDays(easter, 1)) <= 0 ? addDays(easter, 2) : day;
  }
  return { y: year, m: w.m, d: w.d };
}

export const movesWithEaster = (n: NameDay): boolean => !('m' in n.when);

/** Greek letters without accents, small, for the search: «Γιώργος» and «γιωργος» are the same. */
export function plain(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ').trim();
}

/** The names that start with what was typed (Greek, church name or Latin letters), at most `max`. */
export function findNames(typed: string, max = 6): NameDay[] {
  const q = plain(typed);
  if (!q) return [];
  const starts = (s: string | undefined) => !!s && plain(s).startsWith(q);
  return NAME_DAYS.filter(n => starts(n.el) || starts(n.full) || starts(n.lat)).slice(0, max);
}
