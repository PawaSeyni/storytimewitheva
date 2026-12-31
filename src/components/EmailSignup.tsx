import { useEffect, useRef, useState } from 'react';
import { resolveSignupUtm, sessionStore } from '../lib/firstTouch';
import { useLanguage, useTranslation, type Language } from '../lib/language';
import { track } from '../lib/analytics';
import { publishedLearningPacks, packResources } from '../data/contentIndex';
import { packItemHref } from '../data/learningPacks';
import { LANGUAGES } from '../lib/locales';
import { Link } from './LocalizedLink';
import { useExperiment } from '../lib/experiments';
import { books as CATALOG } from '../data/books.data';
import { companionBooks, companionSlug, companionItems, type CompanionItemKey } from '../data/bookCompanions';
import { publishedClassroomUnits, unitPackSlug, unitPackItems, unitAgeRange } from '../data/classroomUnits';
import { activities as ACTIVITIES } from '../data/activities.data';
import { resources as RESOURCES } from '../data/resources';

// Three featured titles (catalog order) offered after signup; ids only, titles localized at render.
const CONTINUE_BOOKS = CATALOG.filter((b) => b.featured && b.status !== 'coming-soon').slice(0, 3);

// MailerLite embedded form action — group "storytimewitheva-signups", form
// "Bilingual Starter Kit — site signup". Custom fields `language` and
// `lead_magnet` are pre-registered on the MailerLite account, so they get
// attached to the subscriber on submit. Single opt-in is ON, so MailerLite
// adds the subscriber directly; the welcome automation fires when the user
// joins (subscriber_joins_group trigger).
// Server-side subscribe endpoint (Netlify Function: netlify/functions/subscribe.mjs).
// Replaces the old browser->MailerLite JSONP POST, which returned 503 and — under
// mode:'no-cors' — silently dropped every email while showing "success". The
// function calls MailerLite's API with the account token and returns a real result.
const SUBSCRIBE_ENDPOINT = '/.netlify/functions/subscribe';

// Lead-magnet registry. Pins/FB posts deep-link to the form with `?lm=<slug>`
// so the right freebie is both tagged on the subscriber AND delivered instantly
// on the success screen — closing the funnel leak where pins used to point
// straight at the ungated PDF and captured no email. Each magnet maps to its
// per-language PDF (single-file bilingual magnets repeat the same path).
type MagnetCopy = { title: string; blurb: string; bullets: string[]; cta: string };
/** One downloadable item inside a multi-resource magnet. */
type BundleItem = {
  label: Record<Language, string>;
  href: Record<Language, string>;
  /** A page on the site (an activity), not a file: opened, never downloaded. */
  page?: boolean;
};

type Magnet = {
  tag: string;
  copy: Record<Language, MagnetCopy>;
  /** Primary/fallback download. Also what a single-file magnet delivers. */
  pdf: Record<Language, string>;
  /** Multi-resource magnets deliver this list instead of the single `pdf`.
   *  Rendered as named links rather than a zip on purpose: most of this traffic
   *  is mobile, and a parent on a phone cannot easily open a zip. */
  bundle?: BundleItem[];
  /** Optional product shot. Drop a file in /public and reference it here; the
   *  section renders the preview only when one exists, so art can land later
   *  without another code change. */
  preview?: string;
  /** Per-language product shot (a book cover); wins over `preview`. */
  previewFor?: Record<Language, string>;
  /** Success-screen wording for this offer; defaults to the shared "your download is ready". */
  success?: Record<Language, { heading: string; detail: string }>;
};

/**
 * The five resources the "Bilingual Learning Bundle" pins and Facebook posts have
 * been promising (P-008, P-015, FB-009/020/023). Before 2026-08-10 that promise
 * resolved to the single 20-page starter kit, so four fifths of the offer was
 * never delivered. These are real files, all verified 200 on production, with the
 * language-specific edition served where one exists.
 */
const BUNDLE_ITEMS: BundleItem[] = [
  {
    label: {
      en: '20-page Trilingual Starter Kit',
      es: 'Kit trilingüe de 20 páginas',
      fr: 'Kit trilingue de 20 pages',
    },
    href: {
      en: '/bilingual-starter-kit.67152acba3fc.pdf',
      es: '/bilingual-starter-kit.67152acba3fc.pdf',
      fr: '/bilingual-starter-kit.67152acba3fc.pdf',
    },
  },
  {
    label: {
      en: '30 Bilingual Flashcards',
      es: '30 tarjetas bilingües',
      fr: '30 cartes bilingues',
    },
    href: {
      en: '/bilingual-flashcards.8d2eff72661a.pdf',
      es: '/bilingual-flashcards.8d2eff72661a.pdf',
      fr: '/bilingual-flashcards.8d2eff72661a.pdf',
    },
  },
  {
    label: {
      en: 'Bedtime Routine Chart',
      es: 'Tabla de rutina de dormir',
      fr: 'Tableau de la routine du soir',
    },
    href: {
      en: '/bedtime-routine.7cdc728eb026.pdf',
      es: '/bedtime-routine-es.9db70549b2cb.pdf',
      fr: '/bedtime-routine-fr.91d87fe35749.pdf',
    },
  },
  {
    label: {
      en: "Parent's Guide to Bilingual Reading",
      es: 'Guía para criar un lector bilingüe',
      fr: 'Guide pour élever un lecteur bilingue',
    },
    href: {
      en: '/parents-guide.12ba12f60096.pdf',
      es: '/parents-guide-es.5c21d77b24d2.pdf',
      fr: '/parents-guide-fr.16a27a138de4.pdf',
    },
  },
  {
    label: {
      en: '5 Follow-Up Activities After Reading',
      es: '5 actividades para después del cuento',
      fr: '5 activités pour après l\'histoire',
    },
    href: {
      en: '/follow-up-activities.43818dc842cc.pdf',
      es: '/follow-up-activities-es.a733da2b2546.pdf',
      fr: '/follow-up-activities-fr.e605cd5fa2d4.pdf',
    },
  },
];

const BUNDLE_COPY: Record<Language, MagnetCopy> = {
  en: {
    title: 'The FREE Bilingual Learning Bundle, all 5 resources',
    blurb: 'Everything we use at home, in one go: the starter kit, the flashcards, the bedtime chart, the parent\'s guide and the follow-up activities.',
    bullets: [
      '✓ 5 printables, not a sample of one',
      '✓ English, Spanish and French throughout',
      '✓ Yours to keep, print as often as you like',
    ],
    cta: 'Send me all 5',
  },
  es: {
    title: 'El Paquete Bilingüe GRATIS, los 5 recursos',
    blurb: 'Todo lo que usamos en casa, de una vez: el kit de inicio, las tarjetas, la tabla de rutina, la guía para padres y las actividades para después del cuento.',
    bullets: [
      '✓ 5 imprimibles, no una muestra',
      '✓ Inglés, español y francés en todo el paquete',
      '✓ Tuyo para siempre, imprímelo las veces que quieras',
    ],
    cta: 'Envíame los 5 recursos',
  },
  fr: {
    title: 'Le Pack Bilingue GRATUIT, les 5 ressources',
    blurb: 'Tout ce que nous utilisons à la maison, d\'un coup : le kit de démarrage, les cartes, le tableau du soir, le guide des parents et les activités d\'après lecture.',
    bullets: [
      '✓ 5 documents à imprimer, pas un échantillon',
      '✓ Anglais, espagnol et français dans tout le pack',
      '✓ À garder, à imprimer autant de fois que vous voulez',
    ],
    cta: 'Envoyez-moi les 5 ressources',
  },
};

/**
 * Learning packs (S7-008) are lead magnets GENERATED from src/data/learningPacks.ts:
 * one offer per published pack, delivering every printable in the pack as a named
 * link (the same bundle path the bilingual bundle uses). Links are the stable
 * /download/<slug>[?lang=] URLs, so a rebuilt PDF never rots a pack. Pack slugs are
 * deliberately NOT literal keys below: the registry parsers (prerender guard, tests)
 * read the literal block, and packs reach them through scripts/lib/catalog.mjs.
 */
const PACK_UI: Record<Language, { count: (n: number) => string; langsAll: string; langsSome: string; keep: string; cta: string }> = {
  en: { count: (n) => `✓ ${n} printables in one download`, langsAll: '✓ English, Spanish and French editions', langsSome: '✓ English, with Spanish and French editions where one exists', keep: '✓ Free, yours to keep, print as often as you like', cta: 'Send me the pack' },
  es: { count: (n) => `✓ ${n} imprimibles en una sola descarga`, langsAll: '✓ Ediciones en inglés, español y francés', langsSome: '✓ Inglés, con ediciones en español y francés cuando existen', keep: '✓ Gratis, para siempre, imprímelo las veces que quieras', cta: 'Envíame el paquete' },
  fr: { count: (n) => `✓ ${n} documents à imprimer en un seul téléchargement`, langsAll: '✓ Éditions en anglais, espagnol et français', langsSome: '✓ Anglais, avec des éditions en espagnol et français quand elles existent', keep: '✓ Gratuit, à garder, à imprimer autant de fois que vous voulez', cta: 'Envoyez-moi le pack' },
};
const PACK_MAGNETS: Record<string, Magnet> = Object.fromEntries(
  publishedLearningPacks.map((pack) => {
    const items = packResources(pack.id);
    const allLocalized = items.every((r) => r.localizedFile);
    const href = (lang: Language) => packItemHref(items[0], lang);
    const copy = Object.fromEntries(
      LANGUAGES.map((lang) => [lang, {
        title: pack.title[lang],
        blurb: pack.description[lang],
        bullets: [PACK_UI[lang].count(items.length), allLocalized ? PACK_UI[lang].langsAll : PACK_UI[lang].langsSome, PACK_UI[lang].keep],
        cta: PACK_UI[lang].cta,
      }]),
    ) as Record<Language, MagnetCopy>;
    const bundle: BundleItem[] = items.map((r) => ({
      label: r.title,
      href: { en: packItemHref(r, 'en'), es: packItemHref(r, 'es'), fr: packItemHref(r, 'fr') },
    }));
    return [pack.id, { tag: pack.id, copy, bundle, pdf: { en: href('en'), es: href('es'), fr: href('fr') } } satisfies Magnet];
  }),
);

/**
 * Book companions (activities audit 2026-11, §4C) are lead magnets GENERATED from
 * src/data/bookCompanions.ts: one offer per published book at /free/<book-id>-companion,
 * delivering that book's worksheet, Pixel's Story Quiz and story-word flashcards as named
 * links. They are activity pages, so they open rather than download. Copy is templated
 * from the catalog title and age range, so a new book gets a companion with no new copy.
 * Like packs, these slugs are deliberately NOT literal keys below.
 */
const COMPANION_UI: Record<Language, {
  title: (t: string) => string; blurb: (t: string, from: string, to: string) => string;
  bullets: [string, string, string]; cta: string; items: Record<CompanionItemKey, string>;
  successHeading: (t: string) => string; successDetail: string;
}> = {
  en: {
    title: (t) => `${t}: free activity kit`,
    blurb: (t, from, to) => `Everything for after you read “${t}” together: a story worksheet to print, a picture quiz read aloud for little ones, and flashcards with the story’s own words in three languages. For ages ${from} to ${to}.`,
    bullets: ['✓ A two-page story worksheet: questions, story words, drawing and a review', '✓ Pixel’s Story Quiz: pictures and a voice, for children who don’t read yet', '✓ Story-word flashcards in English, Spanish and French'],
    cta: 'Send me the kit',
    items: { worksheet: 'Story worksheet (print or save as PDF)', quiz: 'Pixel’s Story Quiz', flashcards: 'Story-word flashcards' },
    successHeading: (t) => `Your “${t}” activity kit is ready!`,
    successDetail: 'Tap an activity below to open it. You’re on the list, so new printables and reading tips are on the way.',
  },
  es: {
    title: (t) => `${t}: actividades gratis`,
    blurb: (t, from, to) => `Todo para después de leer «${t}» juntos: una ficha del cuento para imprimir, un quiz con dibujos y voz para los más pequeños y tarjetas con las palabras del cuento en tres idiomas. Para edades de ${from} a ${to} años.`,
    bullets: ['✓ Una ficha de dos páginas: preguntas, palabras del cuento, dibujo y opinión', '✓ El quiz de Pixel: dibujos y voz, para quienes aún no leen', '✓ Tarjetas con las palabras del cuento en español, inglés y francés'],
    cta: 'Envíenme las actividades',
    items: { worksheet: 'Ficha del cuento (imprimir o guardar en PDF)', quiz: 'El quiz de Pixel', flashcards: 'Tarjetas con las palabras del cuento' },
    successHeading: (t) => `¡Listo! Tus actividades de «${t}» te esperan.`,
    successDetail: 'Toca una actividad para abrirla. Ya estás en la lista, así que pronto recibirás más materiales y consejos de lectura.',
  },
  fr: {
    title: (t) => `${t} : le kit d’activités gratuit`,
    blurb: (t, from, to) => `Tout pour après la lecture de « ${t} » : une fiche de lecture à imprimer, un quiz en images et à voix haute pour les plus petits, et des cartes avec les mots de l’histoire en trois langues. Pour les ${from} à ${to} ans.`,
    bullets: ['✓ Une fiche de deux pages : questions, mots de l’histoire, dessin et avis', '✓ Le quiz de Pixel : des images et une voix, pour les enfants qui ne lisent pas encore', '✓ Des cartes avec les mots de l’histoire en français, anglais et espagnol'],
    cta: 'Envoyez-moi le kit',
    items: { worksheet: 'Fiche de lecture (imprimer ou enregistrer en PDF)', quiz: 'Le quiz de Pixel', flashcards: 'Cartes des mots de l’histoire' },
    successHeading: (t) => `C’est fait ! Votre kit d’activités « ${t} » est prêt.`,
    successDetail: 'Touchez une activité ci-dessous pour l’ouvrir. Votre inscription est confirmée : de nouveaux imprimables et conseils de lecture arrivent bientôt.',
  },
};
const COMPANION_MAGNETS: Record<string, Magnet> = Object.fromEntries(
  companionBooks.map((book) => {
    const slug = companionSlug(book.id);
    const [from, to] = book.ageRange.split('-');
    const titleIn = (lang: Language) => book.title[lang] ?? book.title.en;
    const copy = Object.fromEntries(
      LANGUAGES.map((lang) => {
        const ui = COMPANION_UI[lang];
        return [lang, { title: ui.title(titleIn(lang)), blurb: ui.blurb(titleIn(lang), from, to), bullets: [...ui.bullets], cta: ui.cta }];
      }),
    ) as Record<Language, MagnetCopy>;
    const perLang = Object.fromEntries(LANGUAGES.map((lang) => [lang, companionItems(book.id, lang)])) as Record<Language, ReturnType<typeof companionItems>>;
    const bundle: BundleItem[] = perLang.en.map((item, i) => ({
      label: Object.fromEntries(LANGUAGES.map((lang) => [lang, COMPANION_UI[lang].items[item.key]])) as Record<Language, string>,
      href: Object.fromEntries(LANGUAGES.map((lang) => [lang, perLang[lang][i].href])) as Record<Language, string>,
      page: true,
    }));
    const cover = (lang: Language) => book.editions[lang]?.cover ?? book.editions.en.cover ?? '';
    return [slug, {
      tag: slug,
      copy,
      bundle,
      pdf: { en: bundle[0].href.en, es: bundle[0].href.es, fr: bundle[0].href.fr },
      success: Object.fromEntries(LANGUAGES.map((lang) => [lang, { heading: COMPANION_UI[lang].successHeading(titleIn(lang)), detail: COMPANION_UI[lang].successDetail }])) as Record<Language, { heading: string; detail: string }>,
      ...(cover('en') ? { previewFor: { en: cover('en'), es: cover('es'), fr: cover('fr') } } : {}),
    } satisfies Magnet];
  }),
);

/**
 * Classroom unit packs (activities audit 2026-11, §5c item 5) are lead magnets GENERATED from
 * src/data/classroomUnits.ts: one offer per published unit at /free/<unit-id>-pack, delivering
 * each unit book's worksheet and Pixel quiz, the unit's Studio activities (pages, opened) and
 * the classroom printables (files, downloaded). Copy is templated from the unit record, so a
 * new unit gets a pack with no new copy. Like packs, these slugs are NOT literal keys below.
 */
const UNIT_UI: Record<Language, {
  title: (t: string) => string; blurb: (t: string, from: string, to: string, books: number) => string;
  bullets: (books: number, activities: number) => string[]; cta: string;
  worksheet: (b: string) => string; quiz: (b: string) => string;
  successHeading: (t: string) => string; successDetail: string;
}> = {
  en: {
    title: (t) => `${t}: the printable classroom pack`,
    blurb: (t, from, to, n) => `Everything in the “${t}” unit, ready to open or print: the story worksheet and Pixel’s Story Quiz for each of the ${n} books, the Studio activities with their printouts, and the classroom printables. For ages ${from} to ${to}.`,
    bullets: (b, a) => [`✓ ${b} story worksheets and ${b} picture quizzes, one per book`, `✓ ${a} Studio activities, each with something to print`, '✓ The teacher guide and follow-up sheets, in English, Spanish and French'],
    cta: 'Send me the pack',
    worksheet: (b) => `Story worksheet: ${b}`, quiz: (b) => `Pixel’s Story Quiz: ${b}`,
    successHeading: (t) => `Your “${t}” classroom pack is ready!`,
    successDetail: 'Tap a link below to open it; the two printables at the end save as PDFs. You’re on the list, so new units and printables are on the way.',
  },
  es: {
    title: (t) => `${t}: el paquete imprimible para el aula`,
    blurb: (t, from, to, n) => `Todo lo de la unidad «${t}», listo para abrir o imprimir: la ficha del cuento y el quiz de Pixel de cada uno de los ${n} libros, las actividades del Estudio con sus hojas para imprimir y los imprimibles para el aula. Para edades de ${from} a ${to} años.`,
    bullets: (b, a) => [`✓ ${b} fichas del cuento y ${b} quiz con dibujos, uno por libro`, `✓ ${a} actividades del Estudio, cada una con algo para imprimir`, '✓ La guía para docentes y las fichas de actividades, en español, inglés y francés'],
    cta: 'Envíenme el paquete',
    worksheet: (b) => `Ficha del cuento: ${b}`, quiz: (b) => `El quiz de Pixel: ${b}`,
    successHeading: (t) => `¡Listo! Tu paquete para el aula «${t}» te espera.`,
    successDetail: 'Toca un enlace para abrirlo; los dos imprimibles del final se guardan como PDF. Ya estás en la lista, así que pronto recibirás más unidades y materiales.',
  },
  fr: {
    title: (t) => `${t} : le pack à imprimer pour la classe`,
    blurb: (t, from, to, n) => `Tout le contenu de l’unité « ${t} », prêt à ouvrir ou à imprimer : la fiche de lecture et le quiz de Pixel pour chacun des ${n} livres, les activités du Studio avec leurs impressions, et les fiches pour la classe. Pour les ${from} à ${to} ans.`,
    bullets: (b, a) => [`✓ ${b} fiches de lecture et ${b} quiz en images, un par livre`, `✓ ${a} activités du Studio, chacune avec quelque chose à imprimer`, '✓ Le guide pour enseignants et les fiches d’activités, en français, anglais et espagnol'],
    cta: 'Envoyez-moi le pack',
    worksheet: (b) => `Fiche de lecture : ${b}`, quiz: (b) => `Le quiz de Pixel : ${b}`,
    successHeading: (t) => `C’est fait ! Votre pack pour la classe « ${t} » est prêt.`,
    successDetail: 'Touchez un lien ci-dessous pour l’ouvrir ; les deux fiches à la fin s’enregistrent en PDF. Votre inscription est confirmée : de nouvelles unités et fiches arrivent bientôt.',
  },
};
const UNIT_MAGNETS: Record<string, Magnet> = Object.fromEntries(
  publishedClassroomUnits.map((unit) => {
    const slug = unitPackSlug(unit.id);
    const [from, to] = unitAgeRange(unit).split('-');
    const bookTitle = (id: string, lang: Language) => { const b = CATALOG.find((x) => x.id === id); return b ? b.title[lang] ?? b.title.en : id; };
    const copy = Object.fromEntries(
      LANGUAGES.map((lang) => {
        const ui = UNIT_UI[lang];
        const t = unit.title[lang];
        return [lang, { title: ui.title(t), blurb: ui.blurb(t, from, to, unit.bookIds.length), bullets: ui.bullets(unit.bookIds.length, unit.activityIds.length), cta: ui.cta }];
      }),
    ) as Record<Language, MagnetCopy>;
    const perLang = Object.fromEntries(LANGUAGES.map((lang) => [lang, unitPackItems(unit, lang)])) as Record<Language, ReturnType<typeof unitPackItems>>;
    const bundle: BundleItem[] = perLang.en.map((item, i) => ({
      label: Object.fromEntries(LANGUAGES.map((lang) => {
        const ui = UNIT_UI[lang];
        const label = item.kind === 'worksheet' ? ui.worksheet(bookTitle(item.bookId ?? '', lang))
          : item.kind === 'quiz' ? ui.quiz(bookTitle(item.bookId ?? '', lang))
          : item.kind === 'activity' ? ACTIVITIES.find((a) => a.slug === item.activityId)?.title[lang] ?? item.activityId ?? ''
          : RESOURCES.find((r) => r.id === item.resourceId)?.title[lang] ?? item.resourceId ?? '';
        return [lang, label];
      })) as Record<Language, string>,
      href: Object.fromEntries(LANGUAGES.map((lang) => [lang, perLang[lang][i].href])) as Record<Language, string>,
      page: item.page,
    }));
    const first = CATALOG.find((b) => b.id === unit.bookIds[0]);
    const cover = (lang: Language) => first?.editions[lang]?.cover ?? first?.editions.en.cover ?? '';
    return [slug, {
      tag: slug,
      copy,
      bundle,
      pdf: { en: bundle[0].href.en, es: bundle[0].href.es, fr: bundle[0].href.fr },
      success: Object.fromEntries(LANGUAGES.map((lang) => [lang, { heading: UNIT_UI[lang].successHeading(unit.title[lang]), detail: UNIT_UI[lang].successDetail }])) as Record<Language, { heading: string; detail: string }>,
      ...(cover('en') ? { previewFor: { en: cover('en'), es: cover('es'), fr: cover('fr') } } : {}),
    } satisfies Magnet];
  }),
);

const LEAD_MAGNETS: Record<string, Magnet> = {
  ...PACK_MAGNETS,
  ...COMPANION_MAGNETS,
  ...UNIT_MAGNETS,
  'bedtime-routine': {
    tag: 'bedtime-routine',
    preview: '/previews/bedtime-routine.webp',
    copy: {
      en: {
        title: 'Your bedtime reading routine, FREE',
        blurb: 'One printable chart, five steps, in English and Spanish. Put it where they can see it and let the chart do the arguing.',
        bullets: [
          '✓ 5 picture steps, bath to lights out',
          '✓ Two languages side by side on one page',
          '✓ Print it tonight, no printer wizardry needed',
        ],
        cta: 'Send me the routine',
      },
      es: {
        title: 'Tu rutina de lectura antes de dormir, GRATIS',
        blurb: 'Una tabla imprimible, cinco pasos, en español e inglés. Cuélgala donde la vean y deja que la tabla discuta por ti.',
        bullets: [
          '✓ 5 pasos con dibujos, del baño a apagar la luz',
          '✓ Los dos idiomas juntos en una sola hoja',
          '✓ Imprímela esta misma noche',
        ],
        cta: 'Envíame la rutina gratis',
      },
      fr: {
        title: 'Votre routine du soir, GRATUITE',
        blurb: 'Un tableau à imprimer, cinq étapes, en français et en anglais. Affichez-le à leur hauteur et laissez le tableau négocier à votre place.',
        bullets: [
          '✓ 5 étapes illustrées, du bain à l\'extinction des lumières',
          '✓ Les deux langues côte à côte sur une seule page',
          '✓ À imprimer dès ce soir',
        ],
        cta: 'Envoyez-moi la routine',
      },
    },
    pdf: { en: '/bedtime-routine.7cdc728eb026.pdf', es: '/bedtime-routine-es.9db70549b2cb.pdf', fr: '/bedtime-routine-fr.91d87fe35749.pdf' },
  },
  // Every live asset pointing here promises the five-resource bundle (P-008,
  // P-015, FB-009/020/023). Those pins and posts are already published and
  // cannot be edited, so this slug delivers the bundle rather than the single
  // kit. `bilingual-bundle` below is the clearer alias for new links.
  'bilingual-starter-kit': {
    tag: 'bilingual-bundle',
    preview: '/previews/bilingual-bundle.webp',
    copy: BUNDLE_COPY,
    bundle: BUNDLE_ITEMS,
    pdf: { en: '/bilingual-starter-kit.67152acba3fc.pdf', es: '/bilingual-starter-kit.67152acba3fc.pdf', fr: '/bilingual-starter-kit.67152acba3fc.pdf' },
  },
  'bilingual-bundle': {
    tag: 'bilingual-bundle',
    preview: '/previews/bilingual-bundle.webp',
    copy: BUNDLE_COPY,
    bundle: BUNDLE_ITEMS,
    pdf: { en: '/bilingual-starter-kit.67152acba3fc.pdf', es: '/bilingual-starter-kit.67152acba3fc.pdf', fr: '/bilingual-starter-kit.67152acba3fc.pdf' },
  },
  'bilingual-flashcards': {
    tag: 'bilingual-flashcards',
    preview: '/previews/bilingual-flashcards.webp',
    copy: {
      en: {
        title: '30 bilingual flashcards, FREE to print',
        blurb: 'Animals, colours and numbers on print-and-cut cards. Ten minutes with scissors, months of use.',
        bullets: [
          '✓ 30 cards: animals, colours, numbers',
          '✓ English, Spanish and French on every card',
          '✓ Print, cut, done',
        ],
        cta: 'Send me the flashcards',
      },
      es: {
        title: '30 tarjetas bilingües, GRATIS para imprimir',
        blurb: 'Animales, colores y números en tarjetas para imprimir y recortar. Diez minutos con tijeras, meses de uso.',
        bullets: [
          '✓ 30 tarjetas: animales, colores, números',
          '✓ Inglés, español y francés en cada tarjeta',
          '✓ Imprimir, recortar, listo',
        ],
        cta: 'Envíame las tarjetas',
      },
      fr: {
        title: '30 cartes bilingues, GRATUITES à imprimer',
        blurb: 'Animaux, couleurs et chiffres sur des cartes à imprimer et découper. Dix minutes de ciseaux, des mois d\'usage.',
        bullets: [
          '✓ 30 cartes : animaux, couleurs, chiffres',
          '✓ Anglais, espagnol et français sur chaque carte',
          '✓ Imprimer, découper, terminé',
        ],
        cta: 'Envoyez-moi les cartes',
      },
    },
    pdf: { en: '/bilingual-flashcards.8d2eff72661a.pdf', es: '/bilingual-flashcards.8d2eff72661a.pdf', fr: '/bilingual-flashcards.8d2eff72661a.pdf' },
  },
  'parents-guide': {
    tag: 'parents-guide',
    preview: '/previews/parents-guide.webp',
    copy: {
      en: {
        title: "The parent's guide to raising a bilingual reader, FREE",
        blurb: 'Ten pages, no jargon, written by a grandmother of three bilingual grandchildren. You do not have to be fluent to do this.',
        bullets: [
          '✓ What actually works, and what wastes your evening',
          '✓ The one-word-per-page trick',
          '✓ How to handle the "wrong language" phase',
        ],
        cta: 'Send me the guide',
      },
      es: {
        title: 'La guía para criar un lector bilingüe, GRATIS',
        blurb: 'Diez páginas, sin jerga, escritas por una abuela de tres nietos bilingües. No hace falta hablar perfecto para lograrlo.',
        bullets: [
          '✓ Lo que de verdad funciona y lo que te hace perder la noche',
          '✓ El truco de una palabra por página',
          '✓ Qué hacer en la etapa del "idioma equivocado"',
        ],
        cta: 'Envíame la guía gratis',
      },
      fr: {
        title: 'Le guide pour élever un lecteur bilingue, GRATUIT',
        blurb: 'Dix pages, sans jargon, écrites par une grand-mère de trois petits-enfants bilingues. Pas besoin d\'être parfaitement bilingue.',
        bullets: [
          '✓ Ce qui marche vraiment, et ce qui gâche la soirée',
          '✓ L\'astuce d\'un mot par page',
          '✓ Que faire pendant la phase de la "mauvaise langue"',
        ],
        cta: 'Envoyez-moi le guide',
      },
    },
    pdf: { en: '/parents-guide.12ba12f60096.pdf', es: '/parents-guide-es.5c21d77b24d2.pdf', fr: '/parents-guide-fr.16a27a138de4.pdf' },
  },
  'follow-up-activities': {
    tag: 'follow-up-activities',
    preview: '/previews/follow-up-activities.webp',
    copy: {
      en: {
        title: '5 things to do when the story ends, FREE',
        blurb: 'The book is finished and they want more. Five short activities that stretch one story into a whole evening.',
        bullets: [
          '✓ 5 activities, no craft cupboard required',
          '✓ Works with any picture book you already own',
          '✓ Five minutes each, or as long as they last',
        ],
        cta: 'Send me the activities',
      },
      es: {
        title: '5 actividades para después del cuento, GRATIS',
        blurb: 'Se acabó el libro y quieren más. Cinco actividades cortas que estiran un cuento hasta llenar la tarde.',
        bullets: [
          '✓ 5 actividades, sin necesidad de manualidades complicadas',
          '✓ Sirven con cualquier libro que ya tengas',
          '✓ Cinco minutos cada una, o lo que aguanten',
        ],
        cta: 'Envíame las actividades',
      },
      fr: {
        title: '5 activités pour après l\'histoire, GRATUIT',
        blurb: 'Le livre est fini et ils en redemandent. Cinq activités courtes qui prolongent une histoire toute la soirée.',
        bullets: [
          '✓ 5 activités, sans placard à bricolage',
          '✓ Fonctionne avec n\'importe quel album que vous avez déjà',
          '✓ Cinq minutes chacune, ou tant que ça dure',
        ],
        cta: 'Envoyez-moi les activités',
      },
    },
    pdf: { en: '/follow-up-activities.43818dc842cc.pdf', es: '/follow-up-activities-es.a733da2b2546.pdf', fr: '/follow-up-activities-fr.e605cd5fa2d4.pdf' },
  },
  // The free-giveaway storybook: a full 32-page picture book, "Leo and the Wolf"
  // (a boy-who-cried-wolf tale about honesty + courage). All three editions are
  // real, professional translations — EN, ES, FR — so each language delivers its
  // own book.
  'leo-and-the-wolf': {
    tag: 'leo-and-the-wolf',
    preview: '/previews/leo-and-the-wolf.webp',
    copy: {
      en: {
        title: 'Leo and the Wolf, a free storybook',
        blurb: 'Leo is a shepherd for the very first time. One day he cries "Wolf!" just for fun, but when a real wolf appears, no one believes him. A picture book about honesty and courage for ages 4 to 8, yours to read together.',
        bullets: [
          '✓ A complete 32-page illustrated storybook',
          '✓ Ages 4 to 8, in English',
          '✓ Opens on any phone, tablet or computer (PDF)',
        ],
        cta: 'Send me the storybook',
      },
      es: {
        title: 'Leo y el Lobo, un cuento gratis',
        blurb: 'Leo es pastor por primera vez. Un día grita «¡Que viene el lobo!» solo para divertirse, pero cuando aparece un lobo de verdad, nadie le cree. Un libro ilustrado sobre la honestidad y el valor, para edades de 4 a 8 años, gratis para leer juntos.',
        bullets: [
          '✓ Un cuento ilustrado completo de 32 páginas',
          '✓ Para edades de 4 a 8 años, en español',
          '✓ Se abre en cualquier teléfono, tableta o computadora (PDF)',
        ],
        cta: 'Envíenme el cuento',
      },
      fr: {
        title: 'Leo et le Loup, une histoire gratuite',
        blurb: 'Leo est berger pour la première fois. Un jour, il crie « Au loup ! » juste pour rire, mais quand un vrai loup surgit, personne ne le croit. Un album sur la vérité et le courage, pour les 4 à 8 ans, gratuit à lire ensemble.',
        bullets: [
          '✓ Un album illustré complet de 32 pages',
          '✓ Pour les 4 à 8 ans, en français',
          '✓ S\'ouvre sur n\'importe quel téléphone, tablette ou ordinateur (PDF)',
        ],
        cta: 'Envoyez-moi l\'histoire',
      },
    },
    pdf: { en: '/leo-and-the-wolf.3d3ec12b8ca1.pdf', es: '/leo-and-the-wolf-es.d333637d89f1.pdf', fr: '/leo-and-the-wolf-fr.1f4898ed5b64.pdf' },
  },
};
const DEFAULT_MAGNET = 'bilingual-starter-kit';

function readParam(name: string): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get(name);
}

/**
 * Campaign attribution from the URL's `utm_*` params, mapped to short MailerLite
 * field names. Captured at mount so it survives the `?signup=ok` redirect round
 * trip. Stored on the subscriber so paid signups can be attributed to a source /
 * campaign / creative (the subscribe function drops these gracefully if the
 * matching MailerLite fields don't exist yet).
 */
// Field keys pass through unchanged (URL `utm_source` -> MailerLite field
// `utm_source`). "source" alone is reserved in MailerLite, so the utm_ prefix is
// kept end to end.
// This page's own utm_* tags when it has any; otherwise the tags saved when the visitor first
// arrived in this tab (src/lib/firstTouch.ts, captured in main.tsx). Before 2026-11-18 only the
// form page's URL was read, so a visitor who landed from a pin and signed up on another page
// was recorded with no source.
function readUtm(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  return resolveSignupUtm(window.location.search, sessionStore()) as Record<string, string>;
}

/**
 * Resolve the requested magnet. `focused` is true when the visitor arrived on a
 * `?lm=` deep link, i.e. they clicked a pin/ad for ONE specific freebie. In that
 * case the section becomes a single-offer landing block (its headline, blurb,
 * bullets and button all describe that freebie). Without `?lm=` it stays the
 * general newsletter pitch for people browsing the homepage.
 */
/**
 * True when the URL carries a `?lm=` we recognise, i.e. the visitor arrived from
 * a pin/ad for ONE specific freebie. Home uses this to hoist the offer above the
 * fold for that traffic (see src/pages/Home.tsx).
 */
export function hasLeadMagnetRequest(): boolean {
  return Boolean(LEAD_MAGNETS[(readParam('lm') || '').toLowerCase()]);
}

function resolveMagnet(slugOverride?: string): { magnet: Magnet; focused: boolean } {
  const slug = (slugOverride ?? readParam('lm') ?? '').toLowerCase();
  const match = LEAD_MAGNETS[slug];
  return { magnet: match ?? LEAD_MAGNETS[DEFAULT_MAGNET], focused: Boolean(match) };
}

/** True when `slug` is a lead magnet we have a dedicated offer for. Used by the
 *  /free/:magnet landing route to 404 unknown slugs. */
export function isKnownMagnet(slug: string | undefined): boolean {
  return Boolean(slug && LEAD_MAGNETS[slug.toLowerCase()]);
}

/** Resolved per-language offer copy for a magnet — used by the landing page for
 *  its <title>/description. Falls back to English. */
export function magnetCopy(slug: string, language: Language): MagnetCopy | null {
  const m = LEAD_MAGNETS[slug.toLowerCase()];
  return m ? m.copy[language] ?? m.copy.en : null;
}

const TRANSLATIONS = {
  en: {
    firstNamePlaceholder: 'First name (optional)',
    emailPlaceholder: 'Enter your email address',
    submitting: 'Sending…',
    successHeading: 'Success, your download is ready!',
    successDetail: 'Tap below to grab your freebie. You’re on the list, so new printables and reading tips are on the way.',
    download: '📥 Download your free PDF',
    errorMessage: 'Something went wrong. Please try again or email contact@storytimewitheva.com.',
    privacy: '🔒 We respect your privacy. No spam, ever.',
    audienceNote: 'For parents & guardians. Please sign up on your child’s behalf.',
  },
  es: {
    firstNamePlaceholder: 'Nombre (opcional)',
    emailPlaceholder: 'Escribe tu correo electrónico',
    submitting: 'Enviando…',
    successHeading: '¡Listo! Tu descarga está disponible.',
    successDetail: 'Toca abajo para obtener tu recurso gratis. Ya estás en la lista, así que pronto recibirás más materiales y consejos de lectura.',
    download: '📥 Descarga tu PDF gratis',
    errorMessage: 'Algo salió mal. Inténtalo de nuevo o escríbenos a contact@storytimewitheva.com.',
    privacy: '🔒 Respetamos tu privacidad. Nunca spam.',
    audienceNote: 'Para padres y tutores. Por favor, regístrate en nombre de tu peque.',
  },
  fr: {
    firstNamePlaceholder: 'Prénom (facultatif)',
    emailPlaceholder: 'Entrez votre adresse e-mail',
    submitting: 'Envoi…',
    successHeading: 'C’est fait ! Votre téléchargement est prêt.',
    successDetail: 'Cliquez ci-dessous pour récupérer votre ressource gratuite. Vous êtes inscrit, de nouveaux imprimables et conseils de lecture arrivent bientôt.',
    download: '📥 Téléchargez votre PDF gratuit',
    errorMessage: 'Une erreur est survenue. Réessayez ou écrivez à contact@storytimewitheva.com.',
    privacy: '🔒 Nous respectons votre vie privée. Jamais de spam.',
    audienceNote: 'Pour les parents et tuteurs. Merci de vous inscrire au nom de votre enfant.',
  },
};

/** Intrinsic sizes of the preview images, so the browser reserves the right box
 *  and the offer does not jump while the art loads (CLS). */
const PREVIEW_DIMS: Record<string, { w: number; h: number }> = {
  '/previews/bedtime-routine.webp': { w: 720, h: 639 },
  '/previews/bilingual-bundle.webp': { w: 720, h: 509 },
  '/previews/bilingual-flashcards.webp': { w: 720, h: 932 },
  '/previews/parents-guide.webp': { w: 720, h: 932 },
  '/previews/follow-up-activities.webp': { w: 720, h: 932 },
  '/previews/leo-and-the-wolf.webp': { w: 720, h: 720 },
};
/** Book covers (book companions) are square. */
const COVER_DIMS = { w: 700, h: 700 };

export type SignupPlacement = 'home' | 'landing' | 'books' | 'activities' | 'activity' | 'resources' | 'about' | 'classroom';

/** S5-006: one contextual line per placement, above the offer, in the site language. */
const CONTEXT_LINE: Record<SignupPlacement, Record<Language, string>> = {
  home: { en: '', es: '', fr: '' },
  landing: { en: '', es: '', fr: '' },
  books: { en: 'Found a story you like? The printables below go with every book in the collection.', es: '¿Encontraste una historia que te gusta? Los imprimibles de abajo acompañan a todos los libros de la colección.', fr: 'Vous avez trouvé une histoire qui vous plaît ? Les fiches ci-dessous accompagnent chaque livre de la collection.' },
  activities: { en: 'Liked the activities? The printable pack keeps the fun going away from the screen.', es: '¿Te gustaron las actividades? El paquete imprimible sigue la diversión lejos de la pantalla.', fr: 'Les activités vous ont plu ? Le pack à imprimer prolonge le plaisir loin de l’écran.' },
  activity: { en: 'Enjoyed this activity? The printable pack keeps the fun going away from the screen.', es: '¿Te gustó esta actividad? El paquete imprimible sigue la diversión lejos de la pantalla.', fr: 'Cette activité vous a plu ? Le pack à imprimer prolonge le plaisir loin de l’écran.' },
  resources: { en: 'Reading the guides? Take the printables that pair with them.', es: '¿Leyendo las guías? Llévate los imprimibles que las acompañan.', fr: 'Vous lisez les guides ? Emportez les fiches qui vont avec.' },
  classroom: { en: 'Teaching this unit? The pack gathers every worksheet, quiz and activity in it.', es: '¿Vas a dar esta unidad? El paquete reúne todas sus fichas, quiz y actividades.', fr: 'Vous enseignez cette unité ? Le pack rassemble toutes ses fiches, quiz et activités.' },
  about: { en: 'Want to read with Eva at home? Start with the free printables.', es: '¿Quieres leer con Eva en casa? Empieza con los imprimibles gratis.', fr: 'Envie de lire avec Eva à la maison ? Commencez par les fiches gratuites.' },
};

const CONTINUE_COPY: Record<Language, { heading: string; all: string }> = {
  en: { heading: 'Keep going: stories to read with your printables', all: 'Browse all books' },
  es: { heading: 'Sigue: historias para leer con tus imprimibles', all: 'Ver todos los libros' },
  fr: { heading: 'Et maintenant : des histoires à lire avec vos fiches', all: 'Voir tous les livres' },
};

/** `inline` is the compact card for use inside an article body: the offer and the form,
 *  without the full-width band, the bullets or the large product shot. */
export default function EmailSignup({ magnet: magnetSlug, placement = 'home', inline = false }: { magnet?: string; placement?: SignupPlacement; inline?: boolean } = {}) {
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  // A pre-hydration native submit posts to the function, which 303-redirects back with
  // ?signup=<result>; start in that state so those visitors see the success screen (or an
  // error) rather than a bare reload.
  const [status, setStatus] = useState<'idle' | 'submitting' | 'submitted' | 'error'>(() => {
    const r = (readParam('signup') || '').toLowerCase();
    return r === 'ok' ? 'submitted' : r === 'invalid' || r === 'error' ? 'error' : 'idle';
  });
  const { language, setLanguage } = useLanguage();
  const t = useTranslation(TRANSLATIONS);
  const [{ magnet, focused }] = useState(() => resolveMagnet(magnetSlug));
  const [utm] = useState(readUtm);
  const offer = magnet.copy[language] ?? magnet.copy.en;
  const preview = magnet.previewFor?.[language] ?? magnet.preview;
  const landing = placement === 'landing';
  // Landing page with a product shot: two columns from `lg` up (cover left, offer and form right).
  const split = landing && focused && Boolean(preview);
  const successRef = useRef<HTMLParagraphElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const hpRef = useRef<HTMLInputElement>(null); // honeypot; real users never fill it
  const firedView = useRef(false);
  const firedStart = useRef(false);
  // EXP-002 (draft until the baseline is approved): 'plain' hides the contextual line.
  const ctaExperiment = useExperiment('newsletter-contextual-cta-v1');
  const showContext = ctaExperiment.variant !== 'plain';

  // Funnel: fire "Form View" once the signup section scrolls into view, and
  // "Form Start" on the first interaction with the form. Aggregate, no PII.
  useEffect(() => {
    const el = sectionRef.current;
    // A browser without IntersectionObserver skips the impression (Form Start still records
    // Form View first, below) rather than throwing a ReferenceError on mount.
    if (!el || firedView.current || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      entries => {
        // Fire as soon as the section enters the viewport. A fractional threshold
        // would never trigger for a section taller than the viewport (mobile).
        if (entries[0].isIntersecting && !firedView.current) {
          firedView.current = true;
          track('Form View', { language, lead_magnet: magnet.tag, placement });
          ctaExperiment.expose(placement);
          io.disconnect();
        }
      },
      { threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, magnet.tag, placement]);

  const onFormStart = () => {
    if (firedStart.current) return;
    // Ordering guarantee: a form interaction implies the form was seen, so "Form View"
    // must precede "Form Start" even when the IntersectionObserver has not delivered
    // its first (asynchronous) callback yet. Without this, a keyboard user tabbing in,
    // browser autofill, or a fast tap on an above-the-fold form recorded Start before
    // View and broke the funnel's own ordering assumption. The observer's flag check
    // keeps "exactly once" intact.
    if (!firedView.current) {
      firedView.current = true;
      track('Form View', { language, lead_magnet: magnet.tag, placement });
    }
    firedStart.current = true;
    track('Form Start', { language, lead_magnet: magnet.tag, placement });
  };

  // Move focus to the success message so screen-reader users learn the signup
  // worked and the download link is available (the form they were on is gone).
  useEffect(() => {
    if (status === 'submitted') successRef.current?.focus();
  }, [status]);

  // Honor `?lang=` from language-targeted pins (e.g. an ES pin links with
  // &lang=es) so the whole page + delivered PDF render in the pin's language,
  // regardless of the visitor's browser locale.
  useEffect(() => {
    const lang = (readParam('lang') || '').toLowerCase();
    if (lang === 'en' || lang === 'es' || lang === 'fr') setLanguage(lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || status === 'submitting') return;

    setStatus('submitting');
    // No event at submit time (2026-09-18): Lead Created, fired only on backend success, is
    // the single lead conversion; Form Start already records the engagement.

    const trimmedName = firstName.trim();

    try {
      const res = await fetch(SUBSCRIBE_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name: trimmedName, language, lead_magnet: magnet.tag, company: hpRef.current?.value || '', ...utm }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setStatus('submitted');
        // Backend confirmed a MailerLite subscriber — the aggregate conversion
        // event. Fired only on real success, never on submit/view.
        track('Lead Created', { language, lead_magnet: magnet.tag, placement, ...ctaExperiment.conversionProps() });
        setEmail('');
        setFirstName('');
      } else {
        // Real failure now surfaces instead of a silent "success" on a lost email.
        console.error('Signup rejected:', res.status, data);
        setStatus('error');
      }
    } catch (err) {
      console.error('Signup request failed:', err);
      setStatus('error');
    }
  };

  return (
    <section ref={sectionRef} id="email-signup" data-signup-inline={inline || undefined} className={`scroll-mt-24 bg-linear-to-r from-purple-600 via-purple-700 to-pink-600 ${inline ? 'rounded-3xl px-5 py-7 sm:px-8' : landing ? `px-4 py-6 md:py-16 ${split ? 'lg:py-12' : ''}` : 'py-16 px-4'}`}>
      {/* On a /free/ landing page on a phone, the form has to be on the first screen (kit-page
          check 2026-12-16: it started 930 to 1,013 px down an 839 px screen). There, the gift
          icon is hidden, the title and cover shrink, and the bullets move below the form with
          CSS order. From 1024 px the cover sits beside the form (`split`): it is taken out of
          the flow so its height can't push the form down. Tablets and the other placements
          keep the single centred column. */}
      <div className={`max-w-2xl mx-auto text-center ${landing ? 'flex flex-col md:block' : ''} ${split ? 'lg:flex lg:relative lg:max-w-5xl lg:min-h-96 lg:pl-108 lg:text-left' : ''}`}>
        {!inline && showContext && CONTEXT_LINE[placement][language] && (
          <p className="text-purple-100 text-sm font-semibold mb-3" data-signup-context={placement}>{CONTEXT_LINE[placement][language]}</p>
        )}
        {!inline && <div className={`text-5xl mb-4 ${landing ? 'hidden md:block' : ''} ${split ? 'lg:hidden' : ''}`}>🎁</div>}
        {/* Headline/blurb/bullets/CTA all come from the resolved magnet's copy
            (`offer`). On a `?lm=` deep link that's the requested magnet; with no
            `?lm=` it's DEFAULT_MAGNET (the bundle) — so the organic homepage
            signup stays coherent with what it actually delivers, instead of
            pairing the bundle headline with a generic newsletter blurb. */}
        <h2 className={`font-bold text-white mb-3 ${inline ? 'text-2xl leading-tight' : landing ? 'text-2xl md:text-4xl' : 'text-3xl md:text-4xl'}`}>
          {offer.title}
        </h2>
        <p className={`text-purple-100 ${inline ? 'text-base mb-5' : landing ? 'text-base md:text-lg mb-4 md:mb-6' : 'text-lg mb-6'}`}>{offer.blurb}</p>

        {/* Product shot, so the visitor sees the thing the pin promised before
            being asked for an email. Only rendered when art exists. */}
        {!inline && focused && preview && (
          <img
            src={preview}
            alt=""
            width={magnet.previewFor ? COVER_DIMS.w : PREVIEW_DIMS[preview]?.w ?? 720}
            height={magnet.previewFor ? COVER_DIMS.h : PREVIEW_DIMS[preview]?.h ?? 639}
            loading="eager"
            decoding="async"
            className={`mx-auto rounded-2xl shadow-2xl ring-1 ring-white/20 ${landing ? 'mb-4 md:mb-6 w-36 md:w-80 [@media(max-height:700px)]:order-last [@media(max-height:700px)]:mt-6 md:[@media(max-height:700px)]:order-none md:[@media(max-height:700px)]:mt-0 lg:absolute lg:left-48 lg:-translate-x-1/2 lg:top-0 lg:mb-0 lg:w-auto lg:max-w-96 lg:max-h-96' : 'mb-6 w-64 md:w-80'}`}
          />
        )}

        {!inline && (
          <ul className={`text-left inline-block text-purple-100 text-sm space-y-2 ${landing ? 'order-last mt-6 mb-0 md:mt-0 md:mb-8 self-center' : 'mb-8'} ${split ? 'lg:mt-6 lg:mb-0 lg:self-start' : ''}`}>
            {offer.bullets.map((item, i) => (
              <li key={i} className="flex items-start gap-2">{item}</li>
            ))}
          </ul>
        )}

        {status === 'submitted' ? (
          <div className="bg-white/20 rounded-2xl p-6 text-white" role="status" aria-live="polite">
            <div className="text-4xl mb-2">🎉</div>
            <p ref={successRef} tabIndex={-1} className="font-bold text-xl outline-hidden">{magnet.success?.[language].heading ?? t.successHeading}</p>
            <p className="text-purple-100 text-sm mt-1 mb-4">{magnet.success?.[language].detail ?? t.successDetail}</p>
            {magnet.bundle ? (
              /* Multi-resource magnet: one named link per file. Deliberately not
                 a zip — most of this traffic is mobile and a parent on a phone
                 cannot easily open one. */
              <ul className="text-left space-y-2">
                {magnet.bundle.map((item, i) => (
                  <li key={i}>
                    <a
                      href={item.href[language]}
                      download={item.page ? undefined : true}
                      target="_blank"
                      rel="noopener"
                      onClick={() => track('Magnet Download', { language, lead_magnet: magnet.tag, asset: item.href[language], placement })}
                      className="flex items-center gap-3 px-4 py-3 bg-white/15 hover:bg-white/25 rounded-xl font-semibold transition-colors duration-200"
                    >
                      <span aria-hidden="true">{item.page ? '👉' : '📥'}</span>
                      <span>{item.label[language]}</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <a
                href={magnet.pdf[language]}
                download
                target="_blank"
                rel="noopener"
                onClick={() => track('Magnet Download', { language, lead_magnet: magnet.tag, asset: magnet.pdf[language], placement })}
                className="inline-block px-6 py-3 bg-orange-700 hover:bg-orange-800 text-white font-bold rounded-full shadow-md hover:shadow-lg transition-all duration-200"
              >
                {t.download}
              </a>
            )}
            {/* S5-007: the loop continues into reading. Stable ids, tracked as a continuation. */}
            <div className="mt-6 text-left" data-signup-continue>
              <p className="font-semibold text-sm mb-2">{CONTINUE_COPY[language].heading}</p>
              <ul className="flex flex-wrap gap-2">
                {CONTINUE_BOOKS.map((b) => (
                  <li key={b.id}>
                    <Link to={`/books/${b.id}`} onClick={() => track('Continue Journey', { placement: 'signup-success', destination: 'book', book: b.id })} className="inline-block px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-sm font-semibold">
                      {b.title[language]}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link to="/books" onClick={() => track('Continue Journey', { placement: 'signup-success', destination: 'books' })} className="inline-block px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-sm font-semibold">
                    {CONTINUE_COPY[language].all} →
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            onFocus={onFormStart}
            action={SUBSCRIBE_ENDPOINT}
            method="post"
            className={`flex flex-col gap-3 mx-auto ${inline ? 'max-w-lg' : 'max-w-md'} ${split ? 'lg:mx-0 lg:w-full lg:max-w-lg' : ''}`}
          >
            {/* Native-fallback fields: if the form is submitted before React
                hydrates (no onSubmit yet), the browser posts these directly to
                the function, which redirects back — so no email is ever lost to
                a pre-hydration GET. */}
            <input type="hidden" name="language" value={language} />
            <input type="hidden" name="lead_magnet" value={magnet.tag} />
            {/* Where the native fallback should return to: this exact localized
                landing path (baked per-route at prerender), so a pre-hydration
                submit on e.g. /fr/free/leo-and-the-wolf lands back on the French
                offer's success screen, not the English root. The function
                (safeReturn) constrains this to a same-site path. */}
            <input
              type="hidden"
              name="return_to"
              value={typeof window !== 'undefined' ? window.location.pathname : ''}
            />
            {/* Honeypot: off-screen, hidden from humans and assistive tech, but
                bots fill it. The subscribe function drops any submission that
                carries a `company` value. Not type=hidden on purpose — a visible
                text input off-screen is what naive bots actually fill. */}
            <input
              type="text"
              name="company"
              ref={hpRef}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="absolute left-[-9999px] top-0 h-px w-px opacity-0"
            />
            {Object.entries(utm).map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
            <input
              type="text"
              name="name"
              value={firstName}
              onChange={e => setFirstName(e.target.value)}
              placeholder={t.firstNamePlaceholder}
              aria-label={t.firstNamePlaceholder}
              autoComplete="given-name"
              disabled={status === 'submitting'}
              className="w-full px-5 py-3 rounded-full bg-white text-gray-800 placeholder-gray-400 focus:outline-hidden focus:ring-2 focus:ring-white shadow-md disabled:opacity-60"
            />
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                name="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder={t.emailPlaceholder}
                aria-label={t.emailPlaceholder}
                required
                autoComplete="email"
                disabled={status === 'submitting'}
                className="flex-1 px-5 py-3 rounded-full bg-white text-gray-800 placeholder-gray-400 focus:outline-hidden focus:ring-2 focus:ring-white shadow-md disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={status === 'submitting'}
                className="px-6 py-3 bg-orange-700 hover:bg-orange-800 text-white font-bold rounded-full shadow-md hover:shadow-lg transition-all duration-200 whitespace-nowrap disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {status === 'submitting' ? t.submitting : offer.cta}
              </button>
            </div>
          </form>
        )}

        {status === 'error' && (
          <p role="alert" className="mt-4 text-pink-100 text-sm bg-red-500/30 rounded-full inline-block px-4 py-2">
            {t.errorMessage}
          </p>
        )}

        <p className="text-purple-200 text-xs mt-4">{t.privacy}</p>
        <p className="text-purple-200 text-xs mt-1">{t.audienceNote}</p>
      </div>
    </section>
  );
}
