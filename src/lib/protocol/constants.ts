import type { InspectionKind } from "./types";

const LEGAL_ANNUAL =
  "Art. 62 ust. 1 pkt 1a, pkt 1b i pkt 2 i art. 62a ust. 1 – 4 ustawy z dnia 7 lipca 1994 roku – Prawo budowlane (Dz. U. z 2020 poz. 1333 z p. zm.)";
const LEGAL_SEMIANNUAL =
  "Art. 62 ust. 1 pkt 3 ustawy z dnia 7 lipca 1994 roku – Prawo budowlane (Dz. U. z 2020 poz. 1333 z p. zm.)";

/** Legal basis printed on the protocol; the wording per kind comes verbatim from the user. */
export function legalBasis(kind: InspectionKind): string {
  return kind === "półroczny" ? LEGAL_SEMIANNUAL : LEGAL_ANNUAL;
}

export const SCOPE_TITLE = "ZAKRES KONTROLI OBEJMUJE SPRAWDZENIE:";
const SCOPE_FIRST = "wykonania zaleceń z poprzednich kontroli okresowych,";
const SCOPE_SHORT_SECOND = "elementów budynku narażone na szkodliwe wpływy atmosferyczne i niszczące działania czynników występujących podczas użytkowania obiektu,";
const SCOPE_FULL_SECOND = "stanu technicznego elementów budynku narażone na szkodliwe wpływy atmosferyczne i niszczące działania czynników występujących podczas użytkowania obiektu,";
const SCOPE_FULL_THIRD = "stanu technicznego i przydatności do użytkowania obiektu budowlanego, estetyki oraz jego otoczenia.";

/** Scope points printed one below another; three points only for the combined inspection. */
export function scopeItems(kind: InspectionKind): string[] {
  return kind === "pięcioletni"
    ? [SCOPE_FIRST, SCOPE_FULL_SECOND, SCOPE_FULL_THIRD]
    : [SCOPE_FIRST, SCOPE_SHORT_SECOND];
}

/** Plain-text form retained for checks and places that need the complete scope. */
export function scopeText(kind: InspectionKind): string {
  return [SCOPE_TITLE, ...scopeItems(kind).map((item, index) => `${index + 1}) ${item}`)].join("\n");
}

export const RECOMMENDATIONS_STATEMENT =
  "Zalecane remonty: Wszystkie zalecenia do wykonania są zaleceniami sugerowanymi i nie są konieczne do wykonania ze względu na bezpieczeństwo obiektu, a jedynie ze względu na poprawę jego stanu technicznego i zatrzymanie procesu jego degradacji. Jedynie zalecenia (o ile występują) podkreślone i pogrubione wymagają pilnej interwencji właściciela obiektu.";

export const CRITERIA_TITLE = "Kryteria ogólne i kwalifikacja stanu zużycia technicznego";
export const CRITERIA_HEAD = ["Stan techniczny", "Zużycie [%]", "Kryterium"];
export const CRITERIA_ROWS: string[][] = [
  ["dobry", "0 - 15", "urządzenia nie wykazują zużycia i uszkodzeń"],
  ["zadowalający", "16 - 30", "urządzenia wykazują niewielkie zużycie eksploatacyjne"],
  [
    "średni",
    "31 - 50",
    "w urządzeniach występują uszkodzenia lub ubytki, nie zagrażające bezpieczeństwu ludzi lub mienia",
  ],
  ["zły", "51 - 70", "w urządzeniach występują znaczne uszkodzenia i ubytki"],
];

export const CONCLUSIONS_TITLE =
  "WNIOSKI KOŃCOWE W ZAKRESIE STANU TECHNICZNEGO ELEMENTÓW I STANU SPRAWNOŚCI TECHNICZNEJ I WARTOŚCI UŻYTKOWEJ:";

export const DEFAULT_CONCLUSIONS =
  [
    "obiekt znajduje się w należytym stanie technicznym, jednakże zapewnienie jego pełnej sprawności technicznej wymaga wykonania bieżących napraw i konserwacji,",
    "elementy otoczenia obiektu nie zagrażają życiu lub zdrowiu ludzi,",
    "zaleca się bieżącą konserwację i drobne prace naprawcze oraz użytkowanie zgodne z przeznaczeniem. Dbanie o czystość elementów odwodnienia dachu ( rury spustowe, rewizje),",
    "monitorować i usuwać nawisy śnieżne i lodowe z dachu w sezonie zimowym,",
    "należy na bieżąco wykonywać okresowe kontrole stanu technicznego budynku nakazane w art. 62 ust. 1 Ustawy z dnia 7 lipca 1994 „Prawo Budowlane” (Dz. U. Nr 89, poz 414 z późniejszymi zmianami). Protokoły z tych okresowych kontroli należy dołączyć do książki obiektu budowlanego,",
  ].join("\n");

export const OLD_DEFAULT_CONCLUSIONS = "Na podstawie przeprowadzonej kontroli stwierdza się, że obiekt budowlany znajduje się w stanie technicznym pozwalającym na jego dalsze, bezpieczne użytkowanie. Obiekt jest użytkowany zgodnie z przeznaczeniem i wymogami ustawy z dnia 7 lipca 1994 r. – Prawo budowlane. Stan techniczny elementów obiektu nie stwarza zagrożenia życia lub zdrowia ludzi, bezpieczeństwa mienia ani środowiska.";

export const DECLARATION =
  "Oświadczam, iż ustalenia zawarte w protokole są zgodne ze stanem faktycznym";

export const ENVIRONMENT_GROUP_TITLE = "Otoczenie, w tym urządzenia budowlane (techniczne) związane z budynkiem";

export const ELEMENT_GROUPS = [
  { title: "Elementy budynku", elements: ["Warstwa fakturowa", "Fundamenty", "Izolacje", "Ściany nośne", "Ściany działowe", "Słupy", "Stropy", "Podciągi / belki", "Wieńce", "Konstrukcja dachu", "Schody wewnętrzne", "Gzymsy", "Attyki", "Balkony", "Tarasy", "Loggie", "Schody zewnętrzne", "Balustrady", "Stolarka okienna", "Parapety", "Stolarka drzwiowa", "Kominy nad dachem", "Podjazd dla osób niepełnosprawnych"] },
  { title: "Urządzenia zamontowane do ścian i dachu", elements: ["Szyldy", "Tablice reklamowe", "Bilboardy", "Wysięgniki anten satelitarnych", "Mocowanie oświetlenia, klimatyzatorów, marki itp.", "Windy i platformy zewnętrzne"] },
  { title: "Pokrycie dachowe i elementy odwodnienia", elements: ["Pokrycie dachu", "Obróbki blacharskie", "Rynny", "Rury spustowe", "Płytki odbojowe"] },
  { title: ENVIRONMENT_GROUP_TITLE, elements: ["Dojazdy", "Dojścia", "Ogrodzenia", "Place", "Place postojowe", "Altany", "Oświetlenie terenu", "Zieleń"] },
];
export const DEFAULT_ELEMENTS = ELEMENT_GROUPS.flatMap((g) => g.elements);
export const TECH_FIELDS = [
  ["built_area", "Powierzchnia zabudowy [m2]"],
  ["usable_area", "Powierzchnia użytkowa [m2]"],
  ["volume", "Kubatura [m3]"],
  ["height", "Wysokość [m]"],
  ["floors_above", "Kondygnacje nadziemne"],
  ["floors_below", "Kondygnacje podziemne"],
] as const;

export const BUILDING_KINDS = [
  "Budynek mieszkalny wielorodzinny",
  "Budynek mieszkalny jednorodzinny",
  "Budynek użyteczności publicznej",
  "Budynek usługowo-handlowy",
  "Budynek biurowy",
  "Budynek produkcyjny / magazynowy",
  "Budynek gospodarczy / garaż",
];

export const BUILT_IN_PRESETS = [
  "Bez uwag.",
  "Zarysowania i spękania tynku – do naprawy i uzupełnienia.",
  "Zawilgocenie ścian w strefie przyziemia – wykonać izolację przeciwwilgociową.",
  "Ubytki tynku na elewacji – uzupełnić i pomalować.",
  "Zabrudzenia i zacieki na elewacji – oczyścić i odświeżyć powłokę malarską.",
  "Korozja obróbek blacharskich – oczyścić, zabezpieczyć antykorozyjnie lub wymienić.",
  "Nieszczelne rynny i rury spustowe – uszczelnić lub wymienić uszkodzone odcinki.",
  "Rynny zanieczyszczone – oczyścić.",
  "Uszkodzenia pokrycia dachowego – wykonać naprawę miejscową.",
  "Ślady przecieków na stropie ostatniej kondygnacji – ustalić przyczynę i usunąć nieszczelność.",
  "Elementy więźby dachowej wymagają impregnacji środkiem ochronnym.",
  "Spękania i ubytki czap kominowych – naprawić i zabezpieczyć.",
  "Wykruszone spoiny w murze kominów – uzupełnić.",
  "Nieszczelna stolarka okienna – wyregulować lub wymienić uszczelki.",
  "Uszkodzona stolarka drzwiowa – naprawić lub wymienić.",
  "Korozja balustrad – oczyścić i zabezpieczyć antykorozyjnie.",
  "Ubytki i spękania płyt balkonowych – wykonać naprawę i izolację.",
  "Nierówności i ubytki nawierzchni opaski wokół budynku – naprawić, zapewnić spadek od budynku.",
  "Uszkodzone stopnie schodów zewnętrznych – naprawić.",
];

export const KIND_GENITIVE: Record<string, string> = {
  roczny: "rocznej",
  półroczny: "półrocznej",
  pięcioletni: "rocznej i pięcioletniej",
};

export const LIMIT_BYTES = 5 * 1024 * 1024;
/** Photo budget: leaves room for text, fonts and file structure. */
export const PHOTO_BUDGET_BYTES = Math.round(4.6 * 1024 * 1024);
