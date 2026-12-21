// Eva Gallo Collection — the catalog data, as a BROWSER-FREE module.
//
// This file is the single source of truth for book content and must import
// nothing that pulls in React, the DOM, or any asset. The only import is a
// type-only `Language`, which is erased at build time. That is what lets build
// scripts (sitemap generation, prerender route discovery, validation, inventory)
// load the real catalog via scripts/lib/catalog.mjs instead of regex-parsing this
// source — see docs/architecture/ARCHITECTURE_ALIGNMENT.md §5 and Sprint 3 S3-004.
//
// Runtime hooks (localize/useBooks) live in ./books.ts, which re-exports this.

import type { Language } from '../lib/language';
import type { ThemeId } from './taxonomy';

export type LocalizedString = Record<Language, string>;

/** One read-aloud discussion prompt, in all three site languages.
 *
 *  Modeled as data (not prose in a page) so prompts can be reused by book pages,
 *  the Parent & Teacher Guide, and printables without being retyped, and so
 *  EN/FR/ES parity is enforced by CI rather than by hand.
 *
 *  `stage` marks WHEN to ask, which is what makes a prompt usable in a lesson:
 *  before reading (activate prior knowledge), during (predict/notice), after
 *  (reflect/connect). */
export interface DiscussionQuestion {
  stage: 'before' | 'during' | 'after';
  prompt: LocalizedString;
}

/** One language's Amazon edition and cover art. */
export interface Edition {
  /** ASIN of this language's own Amazon product, if it has one. Absent → the Buy
   *  CTA for this language falls back to the English edition. */
  asin?: string;
  /** Amazon marketplace for this edition. Defaults to the US storefront. */
  marketplace?: 'com' | 'es' | 'fr';
  /** Format of the linked edition, when explicitly identified. */
  format?: 'kindle' | 'paperback';
  /** Cover image for this language (self-hosted path or absolute URL). Absent →
   *  falls back to the English cover. */
  cover?: string;
}

export interface Book {
  id: string;
  ageRange: string;
  /** Stable theme IDs (taxonomy v1, owner-approved 2026-09-08). These power
   *  filtering, collections, search, recommendations and validation. The localized
   *  `theme` phrase below stays editorial display copy and is NEVER parsed to
   *  infer an ID. 1-3 per book; a theme is assigned only when central to the story. */
  themeIds: ThemeId[];
  /** Canonical FORWARD relationships (taxonomy v1 §6). Canonical IDs, never route
   *  slugs — identity is a content concern, routing is not. Editorial order within
   *  each array is meaningful and preserved.
   *
   *  Reverse relationships (which books link TO this one, which books use an
   *  activity) are DERIVED at build time in ./contentIndex.ts and are never
   *  persisted here — persisting them would guarantee drift.
   *
   *  `relatedBookIds` is EDITORIAL curation. It was NOT auto-derived: ranked
   *  candidates (shared themes x3 + same primary age band) were generated, then
   *  approved by the owner on 2026-09-08. That approval is what makes these pairs
   *  editorial rather than computed. Sprint 6 ranks "editorial relation" and
   *  "matched theme" as separate tiers, so a future regeneration must go back
   *  through sign-off rather than overwrite this field.
   *
   *  Owner decision 2026-09-08 (B-01): two swaps give `butterfly-effect` and
   *  `fig-trees-secret` an INCOMING link, so no book is reachable only from search and
   *  `/books` once "You might also like" renders. Both are like-for-like on shared theme,
   *  and each displaced the best-covered entry so the change costs the least discovery:
   *    sparrow-saved-forest:   crooked-little-apple-tree -> butterfly-effect  (kindness)
   *    emperors-true-treasure: little-boats-big-wish     -> fig-trees-secret  (gratitude)
   *  Chosen over raising RELATED_BOOKS_LIMIT, which would have needed 5 slots and 28
   *  mechanical cards site-wide to fix a gap affecting two books.
   *
   *  Owner decision, same date: `leo-and-the-wolf` (honesty) and `fig-trees-secret`
   *  (heritage) KEEP their singleton themes. They therefore carry two related books
   *  each instead of three. Age-band-only matches were rejected as filler across
   *  the whole catalog: every pair here shares at least one theme.
   *
   *  Purely theme-based relatedness stays available from contentIndex.booksByThemeId. */
  relatedBookIds?: string[];
  relatedActivityIds?: string[];
  /** References into the resource registry (src/data/resources.ts). IDs there are
   *  kind-prefixed and globally unique because the article anchor and the download
   *  slug `follow-up-activities` collide; a bare slug would resolve to the wrong one.
   *  Validated in tests/funnel/relationships.test.mjs.
   *
   *  RULE (2026-11, supersedes B-03 "shared strip"; tests/funnel/book-resources.test.mjs
   *  re-derives it and fails if a record drifts). Two or three ids per book, in this order:
   *    1. `download-parents-guide`: the one printable written per story (discussion
   *       prompts and read-aloud tips), so it goes with every book.
   *    2. One printable by reading age, taken from the learning pack whose age bands
   *       cover the book's PRIMARY band (taxonomy.derivePrimaryAgeBand): ages-3-5 and
   *       ages-6-7 books get the home routine chart (`download-bedtime-routine`, the
   *       home-reading pack's lead item); ages-8-9 books (every 5-9 title) get the
   *       classroom follow-up sheets (`download-follow-up-activities`).
   *    3. The parent guide whose `relatedThemeIds` share the MOST themes with the book,
   *       ties broken by the book's primary theme (themeIds[0]) and then registry order.
   *       No guide names honesty, kindness, gratitude or humility-listening, so a book
   *       with only those themes carries two ids rather than a guide that does not fit.
   *  B-03 (2026-09) left this empty because resources then carried no theme or age
   *  signal; S7-006 gave every guide `relatedThemeIds`, which is what the rule matches.
   *  `download-bilingual-flashcards` is reached through the bilingual guides, not here. */
  relatedResourceIds?: string[];
  /** Read-aloud discussion prompts. The MODEL and its validation ship now; the
   *  prompts themselves are editorial and are populated per book after sign-off,
   *  so an absent/empty array is a valid state, not a defect. */
  discussionQuestions?: DiscussionQuestion[];
  /** Per-language Amazon edition + cover — the single source of truth for covers
   *  and Buy links. `en` is always present; `es`/`fr` appear only where that
   *  language has its own cover and/or its own Amazon product. localize() resolves
   *  the right one per language and falls back to `en`. */
  editions: { en: Edition } & Partial<Record<Language, Edition>>;
  featured?: boolean;
  /** Publication state. Absent/'published' = live with a Buy CTA; 'coming-soon' shows a placeholder. */
  status?: 'published' | 'coming-soon';
  title: LocalizedString;
  subtitle?: LocalizedString;
  description: LocalizedString;
  /** Hand-written `<meta name="description">`, written for the adult buyer:
   *  format, theme and age band first, then the story's hook. Every book sets one
   *  (catalog metadata pass, 2026-10-12); unset → the subtitle (or, failing that,
   *  the description) is used. Keep every language under 160 characters. */
  seoDescription?: LocalizedString;
  theme: LocalizedString;
}

/** Every book's page is presented in all three site languages (EN/ES/FR) with
 *  read-aloud and translated copy, so the card always shows all three flags,
 *  independent of which Amazon editions exist. */
export const ALL_LANGUAGES = ['🇺🇸', '🇪🇸', '🇫🇷'];

export const books: Book[] = [
  // ---- 3 newer titles in production ----
  {
    id: 'colors-mixed-up',
    ageRange: '4-7',
    themeIds: ['curiosity', 'creativity'],
    relatedBookIds: ['little-mapmaker', 'heidis-journey-to-mastery', 'cloud-collector'],
    relatedActivityIds: ['color-mix-lab', 'bookmark-designer', 'build-a-scene', 'coloring'],
    relatedResourceIds: ['download-parents-guide', 'download-bedtime-routine', 'article-follow-up-activities'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "If you could paint the sky any color at all, which one would you choose?",
        es: "Si pudieras pintar el cielo del color que quisieras, ¿cuál elegirías?",
        fr: "Si tu pouvais peindre le ciel de la couleur de ton choix, laquelle choisirais-tu ?",
      } },
      { stage: "during", prompt: {
        en: "Hawel is looking for the Color Keeper. What do you think the Color Keeper looks like?",
        es: "Hawel busca a la Guardiana de los colores. ¿Cómo crees que es?",
        fr: "Hawel cherche la Gardienne des couleurs. À quoi ressemble-t-elle, à ton avis ?",
      } },
      { stage: "after", prompt: {
        en: "Red, yellow and blue can make every other color. Which two would you mix first?",
        es: "Con rojo, amarillo y azul se hacen todos los colores. ¿Cuáles mezclarías primero?",
        fr: "Le rouge, le jaune et le bleu font toutes les autres couleurs. Lesquelles mélangerais-tu en premier ?",
      } },
    ],
    editions: {
      en: { asin: '1997027038', cover: '/covers/colors-mixed-up-en.webp' },
      es: { asin: 'B0HHXNZ2YK', marketplace: 'es', cover: '/covers/colors-mixed-up-es.webp' },
      fr: { asin: 'B0HHYVZBHH', marketplace: 'fr', cover: '/covers/colors-mixed-up-fr.webp' },
    },
    featured: true,
    title: {
      en: 'The Day the Colors Got Mixed Up',
      es: 'El día que se mezclaron los colores',
      fr: 'Le jour où les couleurs se sont mélangées',
    },
    subtitle: {
      en: 'A Color Theory Adventure with Pixel and Hawel',
      es: 'Una aventura de la teoría del color con Pixel y Hawel',
      fr: 'Une aventure des couleurs avec Pixel et Hawel',
    },
    description: {
      en: "Hawel wakes to find every color in the world swapped, banana blue, toast purple, sky doing something it shouldn't. With Pixel the butterfly, she sets off to find the Color Keeper and learn how red, yellow, and blue make every other color. A gentle first lesson in color theory.",
      es: 'Hawel despierta y descubre que todos los colores del mundo se han cambiado: el plátano es azul, la tostada morada y el cielo está haciendo algo raro. Con Pixel la mariposa, sale a buscar a la Guardiana de los Colores y a aprender cómo el rojo, el amarillo y el azul forman todos los demás colores. Una primera lección suave sobre teoría del color.',
      fr: "Hawel se réveille et découvre que toutes les couleurs du monde ont été échangées — la banane est bleue, le pain grillé violet et le ciel fait quelque chose qu'il ne devrait pas. Avec Pixel le papillon, elle part chercher la Gardienne des Couleurs et apprendre comment le rouge, le jaune et le bleu composent toutes les autres couleurs. Une douce première leçon de théorie des couleurs.",
    },
    seoDescription: {
      en: "A picture book about colors and color mixing for ages 4–7. Every color in Hawel's world is swapped, so she sets off with Pixel to find the Color Keeper.",
      es: "Un álbum sobre los colores y cómo se mezclan, de 4 a 7 años. Todos los colores del mundo de Hawel se han cambiado, y sale con Pixel a buscar a la Guardiana.",
      fr: "Un album sur les couleurs et leurs mélanges, de 4 à 7 ans. Toutes les couleurs du monde de Hawel sont échangées : avec Pixel, elle part trouver leur gardienne.",
    },
    theme: {
      en: 'Color theory and curiosity',
      es: 'Teoría del color y curiosidad',
      fr: 'Théorie des couleurs et curiosité',
    },
  },
  {
    id: 'rainbow-symphony',
    ageRange: '3-6',
    themeIds: ['diversity', 'creativity'],
    relatedBookIds: ['mayas-shadow', 'colors-mixed-up', 'crooked-little-apple-tree'],
    relatedActivityIds: ['harmonia-orchestra', 'rhyme-singalong', 'coloring', 'bilingual-flashcards'],
    relatedResourceIds: ['download-parents-guide', 'download-bedtime-routine', 'article-bilingual-reading'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "Every color in Harmonia sings its own song. What sound do you think blue makes?",
        es: "Cada color de Harmonia canta su propia canción. ¿Qué sonido crees que hace el azul?",
        fr: "Chaque couleur d'Harmonia chante sa propre chanson. Quel son fait le bleu, à ton avis ?",
      } },
      { stage: "during", prompt: {
        en: "The colors are arguing about whose song is best. What could Pawa say to help them?",
        es: "Los colores discuten sobre quién canta mejor. ¿Qué podría decir Pawa para ayudarlos?",
        fr: "Les couleurs se disputent pour savoir qui chante le mieux. Que pourrait dire Pawa pour les aider ?",
      } },
      { stage: "after", prompt: {
        en: "The symphony only works when every voice joins in. Who would you want to sing with?",
        es: "La sinfonía solo funciona cuando todas las voces cantan juntas. ¿Con quién te gustaría cantar?",
        fr: "La symphonie ne fonctionne que si toutes les voix chantent ensemble. Avec qui aimerais-tu chanter ?",
      } },
    ],
    editions: {
      en: { asin: '1997027003', cover: '/covers/rainbow-symphony-en.webp' },
      es: { asin: 'B0HHVDPBLD', marketplace: 'es', cover: '/covers/rainbow-symphony-es.webp' },
      fr: { asin: 'B0HG5XPYTD', marketplace: 'fr', cover: '/covers/rainbow-symphony-fr.webp' },
    },
    featured: true,
    title: {
      en: 'The Rainbow Symphony',
      es: 'La sinfonía del arcoíris',
      fr: "La symphonie de l'arc-en-ciel",
    },
    subtitle: {
      en: 'A Picture Book About Voices Joining Together',
      es: 'Un álbum sobre voces que se unen',
      fr: 'Un album sur les voix qui se rejoignent',
    },
    description: {
      en: 'In the village of Harmonia, every color sings its own song. When the colors argue about whose song is best, the music breaks apart, and only Pawa, a small glowing light who loves them all, can remind them how the symphony really works.',
      es: 'En el pueblo de Harmonía, cada color canta su propia canción. Cuando los colores se pelean por quién canta mejor, la música se rompe — y solo Pawa, una pequeña luz brillante que los quiere a todos, puede recordarles cómo funciona la verdadera sinfonía.',
      fr: "Dans le village d'Harmonia, chaque couleur chante sa propre chanson. Quand les couleurs se disputent pour savoir quelle chanson est la meilleure, la musique se brise — et seule Pawa, une petite lumière qui les aime toutes, peut leur rappeler comment fonctionne vraiment la symphonie.",
    },
    seoDescription: {
      en: "A picture book about diversity and harmony for ages 3–6. When the colors of Harmonia argue over whose song is best, Pawa reminds them how music works.",
      es: "Un álbum sobre la diversidad y la armonía, de 3 a 6 años. Cuando los colores de Harmonia discuten por la mejor canción, Pawa les recuerda cómo suena la música.",
      fr: "Un album sur la diversité et l'harmonie, de 3 à 6 ans. Quand les couleurs d'Harmonia se disputent la plus belle chanson, Pawa leur rappelle la musique.",
    },
    theme: {
      en: 'Diversity and harmony',
      es: 'Diversidad y armonía',
      fr: 'Diversité et harmonie',
    },
  },
  {
    id: 'tower-touched-sky',
    ageRange: '5-9',
    themeIds: ['humility-listening'],
    relatedBookIds: ['emperors-true-treasure', 'russet-the-fox', 'cloud-collector'],
    relatedActivityIds: ['ask-first-architect', 'everyone-gets-heard', 'adventure-journal'],
    relatedResourceIds: ['download-parents-guide', 'download-follow-up-activities'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "Victor is about to build the tallest tower ever. What could go wrong if nobody asks questions?",
        es: "Victor va a construir la torre más alta jamás imaginada. ¿Qué puede pasar si nadie hace preguntas?",
        fr: "Victor va construire la plus haute tour jamais imaginée. Que peut-il arriver si personne ne pose de questions ?",
      } },
      { stage: "during", prompt: {
        en: "One young engineer keeps raising her hand and nobody sees her. Have you ever felt like that?",
        es: "Una joven ingeniera levanta la mano y nadie la ve. ¿Alguna vez te has sentido así?",
        fr: "Une jeune ingénieure lève la main et personne ne la voit. T'es-tu déjà senti comme elle ?",
      } },
      { stage: "after", prompt: {
        en: "Victor learns to design with questions instead of certainty. What question would you have asked him?",
        es: "Victor aprende a diseñar con preguntas en vez de certezas. ¿Qué pregunta le habrías hecho?",
        fr: "Victor apprend à concevoir avec des questions plutôt qu'avec des certitudes. Quelle question lui aurais-tu posée ?",
      } },
    ],
    editions: {
      en: { asin: '1996972995', cover: '/covers/tower-touched-sky-en.webp' },
      es: { asin: 'B0HHW37V6W', marketplace: 'es', format: 'kindle', cover: '/covers/tower-touched-sky-es.webp' },
      fr: { asin: 'B0HG3G7MNQ', marketplace: 'fr', format: 'paperback', cover: '/covers/tower-touched-sky-fr.webp' },
    },
    title: {
      en: 'The Tower That Touched the Sky',
      es: 'La torre que tocó el cielo',
      fr: 'La tour qui touchait le ciel',
    },
    subtitle: {
      en: 'A Story About Humility, Listening, and True Brilliance',
      es: 'Una historia sobre humildad, escucha y la verdadera brillantez',
      fr: "Une histoire d'humilité, d'écoute et de véritable brillance",
    },
    description: {
      en: 'Architect Victor Mercer designs the tallest tower ever conceived. Only one junior engineer raises her hand, and he never sees it. When the dust settles, Victor learns how to design with questions rather than certainty.',
      es: 'El arquitecto Victor Mercer diseña la torre más alta jamás concebida. Solo una joven ingeniera levanta una mano que él nunca ve. Cuando el polvo se asienta, Victor aprende a diseñar con preguntas en lugar de certezas.',
      fr: "L'architecte Victor Mercer conçoit la tour la plus haute jamais imaginée. Une seule jeune ingénieure lève une main qu'il ne voit jamais. Quand la poussière retombe, Victor apprend à concevoir avec des questions plutôt qu'avec des certitudes.",
    },
    seoDescription: {
      en: "A picture book about humility and listening for ages 5–9: an architect builds the tallest tower ever and ignores the one engineer with a question.",
      es: "Un álbum sobre la humildad y saber escuchar, de 5 a 9 años. Un arquitecto diseña la torre más alta e ignora a la única ingeniera del equipo que tiene una duda.",
      fr: "Un album sur l'humilité et l'écoute, de 5 à 9 ans. Un architecte conçoit la plus haute tour du monde et ignore la seule ingénieure qui pose une question.",
    },
    theme: {
      en: 'Humility and listening',
      es: 'Humildad y escucha',
      fr: 'Humilité et écoute',
    },
  },

  // ---- 8 titles live on Amazon ----
  {
    id: 'mayas-shadow',
    ageRange: '3-7',
    themeIds: ['wonder', 'creativity'],
    relatedBookIds: ['little-mapmaker', 'rainbow-symphony', 'little-boats-big-wish'],
    relatedActivityIds: ['shadow-theatre', 'shadow-science', 'coloring', 'build-a-scene'],
    relatedResourceIds: ['download-parents-guide', 'download-bedtime-routine', 'article-making-reading-magical'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "Look at your shadow. Where do you think it goes when you fall asleep?",
        es: "Mira tu sombra. ¿A dónde crees que va cuando te duermes?",
        fr: "Regarde ton ombre. Où va-t-elle quand tu t'endors, à ton avis ?",
      } },
      { stage: "during", prompt: {
        en: "Maya's shadow is out having an adventure. What would your shadow do all night?",
        es: "La sombra de Maya se va de aventura. ¿Qué haría la tuya toda la noche?",
        fr: "L'ombre de Maya part à l'aventure. Que ferait la tienne toute la nuit ?",
      } },
      { stage: "after", prompt: {
        en: "The shadow always comes home by morning. What do you love about coming home?",
        es: "La sombra siempre vuelve por la mañana. ¿Qué te gusta de volver a casa?",
        fr: "L'ombre rentre toujours au petit matin. Qu'est-ce que tu aimes quand tu rentres à la maison ?",
      } },
    ],
    editions: {
      en: { asin: '1996972812', cover: '/covers/mayas-shadow-en.webp' },
      es: { asin: '1996972804', marketplace: 'es', cover: '/covers/mayas-shadow-es.webp' },
      fr: { asin: '1996972820', marketplace: 'fr', cover: '/covers/mayas-shadow-fr.webp' },
    },
    featured: true,
    title: {
      en: "The Adventures of Maya's Shadow",
      es: 'Las aventuras de la sombra de Maya',
      fr: "Les aventures de l'ombre de Maya",
    },
    subtitle: {
      en: 'A Story of Nighttime Wonder and Quiet Magic',
      es: 'Una historia de asombro nocturno y magia tranquila',
      fr: "Une histoire d'émerveillement nocturne et de magie tranquille",
    },
    description: {
      en: 'Every night when Maya goes to bed, something magical happens. While Maya sleeps and dreams, her shadow wakes up and slips out the door for adventures of its own. The imprint flagship, quiet wonder, nighttime magic, and morning homecoming.',
      es: 'Cada noche, cuando Maya se va a la cama, ocurre algo mágico. Mientras Maya duerme y sueña, su sombra despierta y se escapa por la puerta hacia aventuras propias. El libro insignia de la colección: asombro tranquilo, magia nocturna y un regreso a casa al amanecer.',
      fr: "Chaque soir, quand Maya va se coucher, quelque chose de magique se produit. Pendant que Maya dort et rêve, son ombre se réveille et se glisse dehors pour vivre ses propres aventures. Le titre phare de la collection — émerveillement tranquille, magie nocturne et retour à la maison au petit matin.",
    },
    // Buyer-intent meta (pilot metadata audit, 2026-10-12). The visible subtitle
    // stays as printed on the cover.
    seoDescription: {
      en: 'A bedtime picture book about shadows for ages 3–7. While Maya sleeps, her shadow slips out for adventures of its own, and always comes home by morning.',
      es: 'Un cuento ilustrado para dormir sobre sombras, de 3 a 7 años. Mientras Maya duerme, su sombra sale de aventura y siempre vuelve al amanecer.',
      fr: "Un album du soir sur les ombres, de 3 à 7 ans. Pendant que Maya dort, son ombre part à l'aventure et rentre toujours au petit matin.",
    },
    theme: {
      en: 'Wonder and imagination',
      es: 'Asombro e imaginación',
      fr: 'Émerveillement et imagination',
    },
  },
  {
    id: 'sparrow-saved-forest',
    ageRange: '4-8',
    themeIds: ['kindness', 'courage'],
    relatedBookIds: ['diegos-brave-leap', 'butterfly-effect', 'true-beauty-meadowbrook'],
    relatedActivityIds: ['small-noticer', 'kindness-ripple', 'adventure-journal', 'bingo'],
    relatedResourceIds: ['download-parents-guide', 'download-bedtime-routine', 'article-reluctant-readers'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "The biggest animals do not notice the forest is in trouble. Who do you think will?",
        es: "Los animales más grandes no ven que el bosque está en peligro. ¿Quién crees que sí lo verá?",
        fr: "Les plus grands animaux ne voient pas que la forêt est en danger. Qui va s'en apercevoir, à ton avis ?",
      } },
      { stage: "during", prompt: {
        en: "The sparrow is the smallest one there. What can someone small do that someone big cannot?",
        es: "El gorrión es el más pequeño de todos. ¿Qué puede hacer alguien pequeño que los grandes no?",
        fr: "Le moineau est le plus petit de tous. Que peut faire un petit que les grands ne peuvent pas ?",
      } },
      { stage: "after", prompt: {
        en: "Name one small kind thing you could do tomorrow.",
        es: "Di una pequeña amabilidad que podrías hacer mañana.",
        fr: "Nomme une petite gentillesse que tu pourrais faire demain.",
      } },
    ],
    editions: {
      en: { asin: '1996972685', cover: '/covers/sparrow-saved-forest-en.webp' },
      es: { asin: '1996972693', marketplace: 'es', cover: '/covers/sparrow-saved-forest-es.webp' },
      fr: { asin: '1996972707', marketplace: 'fr', cover: '/covers/sparrow-saved-forest-fr.webp' },
    },
    title: {
      en: 'The Sparrow Who Saved the Forest',
      es: 'El gorrión que salvó el bosque',
      fr: 'Le moineau qui sauva la forêt',
    },
    subtitle: {
      en: 'A Story About Kindness to the Small',
      es: 'Una historia sobre la bondad hacia los más pequeños',
      fr: 'Une histoire sur la bonté envers les plus petits',
    },
    description: {
      en: "When the forest is in trouble, the biggest animals don't notice. The smallest sparrow does. A gentle picture book about how the tiniest acts of kindness can change everything.",
      es: 'Cuando el bosque está en peligro, los animales más grandes no se dan cuenta. El gorrión más pequeño sí. Un álbum tierno sobre cómo los actos de bondad más pequeños pueden cambiarlo todo.',
      fr: "Quand la forêt est en difficulté, les plus grands animaux ne s'en aperçoivent pas. Le plus petit moineau, lui, le voit. Un album tendre sur la façon dont les plus petits gestes de bonté peuvent tout changer.",
    },
    seoDescription: {
      en: "A picture book about kindness and courage for ages 4–8. When the forest is in trouble, the biggest animals don't notice. The smallest sparrow does.",
      es: "Un álbum sobre la bondad y la valentía, de 4 a 8 años. Cuando el bosque está en peligro, los animales grandes no se dan cuenta. El gorrión más pequeño, sí.",
      fr: "Un album sur la gentillesse et le courage, de 4 à 8 ans. Quand la forêt est en danger, les grands animaux ne voient rien. Le plus petit moineau, si.",
    },
    theme: {
      en: 'Kindness and courage',
      es: 'Bondad y valentía',
      fr: 'Bonté et courage',
    },
  },
  {
    id: 'diegos-brave-leap',
    ageRange: '4-8',
    themeIds: ['courage', 'emotions'],
    relatedBookIds: ['sparrow-saved-forest', 'leo-and-the-wolf', 'pawa-rainbow-cloud'],
    relatedActivityIds: ['first-day-brave-plan', 'brave-breathing', 'emotion-wheel', 'finish-the-story'],
    relatedResourceIds: ['download-parents-guide', 'download-bedtime-routine', 'article-reluctant-readers'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "Diego is standing at the edge of a cliff and everyone is watching. How do you think his tummy feels?",
        es: "Diego está al borde del acantilado y todos lo miran. ¿Cómo crees que siente la barriga?",
        fr: "Diego est au bord de la falaise et tout le monde le regarde. Comment se sent son ventre, à ton avis ?",
      } },
      { stage: "during", prompt: {
        en: "Being brave does not always feel brave on the inside. What helps you when you feel scared?",
        es: "Ser valiente no siempre se siente valiente por dentro. ¿Qué te ayuda cuando tienes miedo?",
        fr: "Être courageux ne se sent pas toujours courageux à l'intérieur. Qu'est-ce qui t'aide quand tu as peur ?",
      } },
      { stage: "after", prompt: {
        en: "Tell me about a time you did something even though you felt nervous.",
        es: "Cuéntame una vez que hiciste algo aunque estabas nervioso.",
        fr: "Raconte-moi une fois où tu as fait quelque chose même si tu avais le trac.",
      } },
    ],
    editions: {
      en: { asin: '1996972863', cover: '/covers/diegos-brave-leap-en.webp' },
      es: { asin: '1996972871', marketplace: 'es', cover: '/covers/diegos-brave-leap-es.webp' },
      fr: { asin: '199697288X', marketplace: 'fr', cover: '/covers/diegos-brave-leap-fr.webp' },
    },
    title: {
      en: "Diego's Brave Leap",
      es: 'El salto valiente de Diego',
      fr: 'Le saut courageux de Diego',
    },
    subtitle: {
      en: 'A Story About Courage and Chasing Your Dreams',
      es: 'Una historia sobre el valor y perseguir tus sueños',
      fr: 'Une histoire de courage et de poursuite des rêves',
    },
    description: {
      en: "On a sun-warmed cliff above the Mediterranean, Diego stands at the edge. Everyone is watching. The water is far below. A back-to-school picture book about the kind of bravery that doesn't feel brave from the inside.",
      es: 'En un acantilado iluminado por el sol sobre el Mediterráneo, Diego está al borde. Todos miran. El agua está muy abajo. Un álbum de regreso a clases sobre el tipo de valentía que no se siente valiente desde dentro.',
      fr: "Sur une falaise baignée de soleil au-dessus de la Méditerranée, Diego se tient au bord. Tout le monde regarde. L'eau est loin en dessous. Un album de rentrée sur le genre de courage qui ne se sent pas courageux de l'intérieur.",
    },
    seoDescription: {
      en: "A back-to-school picture book about courage for ages 4–8. Diego stands at the edge of a cliff above the sea, and everyone is watching.",
      es: "Un álbum de vuelta al cole sobre la valentía, de 4 a 8 años. Diego está al borde de un acantilado sobre el mar, y todos lo están mirando.",
      fr: "Un album de rentrée sur le courage, de 4 à 8 ans. Diego se tient au bord d'une falaise au-dessus de la mer, et tout le monde le regarde.",
    },
    theme: {
      en: 'Courage and self-trust',
      es: 'Valor y confianza en uno mismo',
      fr: 'Courage et confiance en soi',
    },
  },
  {
    id: 'butterfly-effect',
    ageRange: '5-9',
    themeIds: ['kindness'],
    relatedBookIds: ['sparrow-saved-forest', 'crooked-little-apple-tree', 'true-beauty-meadowbrook'],
    relatedActivityIds: ['kindness-chain', 'kindness-ripple', 'emotion-wheel', 'adventure-journal'],
    relatedResourceIds: ['download-parents-guide', 'download-follow-up-activities'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "What do you think one small kind thing could turn into?",
        es: "¿En qué crees que puede convertirse una pequeña amabilidad?",
        fr: "En quoi une petite gentillesse pourrait-elle se transformer, à ton avis ?",
      } },
      { stage: "during", prompt: {
        en: "The kindness keeps passing from one person to the next. Can you spot where it goes now?",
        es: "La amabilidad pasa de una persona a otra. ¿Puedes ver a dónde va ahora?",
        fr: "La gentillesse passe d'une personne à l'autre. Peux-tu voir où elle va maintenant ?",
      } },
      { stage: "after", prompt: {
        en: "Someone was kind to you once and you still remember it. Who was it?",
        es: "Alguien fue amable contigo y todavía lo recuerdas. ¿Quién fue?",
        fr: "Quelqu'un a été gentil avec toi et tu t'en souviens encore. Qui était-ce ?",
      } },
    ],
    editions: {
      en: { asin: '1996972774', cover: '/covers/butterfly-effect-en.webp' },
      es: { asin: '1996972782', marketplace: 'es', cover: '/covers/butterfly-effect-es.webp' },
      fr: { asin: '1996972790', marketplace: 'fr', cover: '/covers/butterfly-effect-fr.webp' },
    },
    title: {
      en: 'The Butterfly Effect',
      es: 'El efecto mariposa',
      fr: "L'effet papillon",
    },
    subtitle: {
      en: 'A Story About Kindness and What It Grows',
      es: 'Una historia sobre la bondad y lo que hace florecer',
      fr: 'Une histoire sur la bonté et ce qu\'elle fait germer',
    },
    description: {
      en: 'One small kind thing turns into another, and another, and another, until a whole community is changed. A picture book about how kindness travels in ways we don\'t always see.',
      es: 'Un pequeño gesto amable se convierte en otro, y otro, y otro, hasta que una comunidad entera cambia. Un álbum sobre cómo la bondad viaja por caminos que no siempre vemos.',
      fr: "Un petit geste de bonté en entraîne un autre, puis un autre, jusqu'à transformer toute une communauté. Un album sur la façon dont la bonté voyage par des chemins que l'on ne voit pas toujours.",
    },
    // Buyer-intent meta (pilot metadata audit, 2026-10-12). The visible subtitle
    // stays as printed on the cover.
    seoDescription: {
      en: 'A picture book about how kindness spreads, for ages 5–9. One small kind act leads to another, and another, until a whole community is changed.',
      es: 'Un álbum sobre cómo se propaga la bondad, de 5 a 9 años. Un pequeño gesto amable lleva a otro, y a otro, hasta cambiar a toda una comunidad.',
      fr: "Un album sur la bonté qui se propage, de 5 à 9 ans. Un petit geste gentil en entraîne un autre, puis un autre, jusqu'à changer toute une communauté.",
    },
    theme: {
      en: 'Kindness and ripple effects',
      es: 'Bondad y efectos en cadena',
      fr: 'Bonté et effets en chaîne',
    },
  },
  {
    id: 'emperors-true-treasure',
    ageRange: '5-9',
    themeIds: ['gratitude', 'humility-listening'],
    relatedBookIds: ['tower-touched-sky', 'russet-the-fox', 'fig-trees-secret'],
    relatedActivityIds: ['true-treasure-chest', 'coins-you-cant-spend', 'adventure-journal'],
    relatedResourceIds: ['download-parents-guide', 'download-follow-up-activities'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "The emperor has a palace full of gold and still feels empty. What do you think is missing?",
        es: "El emperador tiene un palacio lleno de oro y aun así se siente vacío. ¿Qué crees que le falta?",
        fr: "L'empereur a un palais rempli d'or et se sent quand même vide. Que lui manque-t-il, à ton avis ?",
      } },
      { stage: "during", prompt: {
        en: "The villagers have almost nothing and seem happy. What do they have that he does not?",
        es: "Los aldeanos casi no tienen nada y parecen felices. ¿Qué tienen ellos que él no tiene?",
        fr: "Les villageois n'ont presque rien et semblent heureux. Qu'ont-ils que lui n'a pas ?",
      } },
      { stage: "after", prompt: {
        en: "Name three things you have that no money could buy.",
        es: "Nombra tres cosas que tienes y que el dinero no podría comprar.",
        fr: "Nomme trois choses que tu as et qu'aucun argent ne pourrait acheter.",
      } },
    ],
    editions: {
      en: { asin: '199697274X', cover: '/covers/emperors-true-treasure-en.webp' },
      es: { asin: '1996972758', marketplace: 'es', cover: '/covers/emperors-true-treasure-es.webp' },
      fr: { cover: '/covers/emperors-true-treasure-fr.webp' },
    },
    title: {
      en: "The Emperor's True Treasure",
      es: 'El verdadero tesoro del emperador',
      fr: "Le vrai trésor de l'empereur",
    },
    subtitle: {
      en: 'A Quiet Lesson in Gratitude',
      es: 'Una lección tranquila de gratitud',
      fr: 'Une leçon tranquille sur la gratitude',
    },
    description: {
      en: 'An emperor with a palace full of gold cannot understand why he feels so empty. The villagers, who have almost nothing, seem to have everything that matters. A picture book about where richness actually lives.',
      es: 'Un emperador con un palacio lleno de oro no entiende por qué se siente tan vacío. Los aldeanos, que casi no tienen nada, parecen tener todo lo que importa. Un álbum sobre dónde vive de verdad la riqueza.',
      fr: "Un empereur dont le palais regorge d'or ne comprend pas pourquoi il se sent si vide. Les villageois, qui n'ont presque rien, semblent avoir tout ce qui compte. Un album sur l'endroit où vit vraiment la richesse.",
    },
    seoDescription: {
      en: "A picture book about gratitude for ages 5–9. An emperor with a palace full of gold feels empty, while villagers with almost nothing have what matters.",
      es: "Un álbum sobre la gratitud, de 5 a 9 años. Un emperador con un palacio lleno de oro se siente vacío, mientras los aldeanos tienen lo que de verdad importa.",
      fr: "Un album sur la gratitude, de 5 à 9 ans. Un empereur au palais rempli d'or se sent vide, tandis que les villageois ont ce qui compte vraiment.",
    },
    theme: {
      en: 'Gratitude and perspective',
      es: 'Gratitud y perspectiva',
      fr: 'Gratitude et perspective',
    },
  },
  {
    id: 'crooked-little-apple-tree',
    ageRange: '4-8',
    themeIds: ['self-worth', 'diversity', 'kindness'],
    relatedBookIds: ['true-beauty-meadowbrook', 'sparrow-saved-forest', 'rainbow-symphony'],
    relatedActivityIds: ['one-of-a-kind-tree', 'emotion-wheel', 'coloring', 'bilingual-flashcards'],
    relatedResourceIds: ['download-parents-guide', 'download-bedtime-routine', 'article-reluctant-readers'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "The orchard only wants straight, perfect trees. What do you think of that rule?",
        es: "El huerto solo quiere árboles rectos y perfectos. ¿Qué te parece esa regla?",
        fr: "Le verger ne veut que des arbres bien droits et parfaits. Que penses-tu de cette règle ?",
      } },
      { stage: "during", prompt: {
        en: "People have walked past this tree for years. What might they have missed?",
        es: "La gente pasa junto a este árbol desde hace años. ¿Qué se habrán perdido?",
        fr: "Les gens passent devant cet arbre depuis des années. Qu'ont-ils pu manquer ?",
      } },
      { stage: "after", prompt: {
        en: "What is something about you that is not like anybody else?",
        es: "¿Qué hay en ti que no se parece a nadie más?",
        fr: "Qu'est-ce qui, chez toi, ne ressemble à personne d'autre ?",
      } },
    ],
    editions: {
      en: { asin: '1996972715', cover: '/covers/crooked-little-apple-tree-en.webp' },
      es: { asin: '1996972723', marketplace: 'es', cover: '/covers/crooked-little-apple-tree-es.webp' },
      fr: { asin: '1996972731', marketplace: 'fr', cover: '/covers/crooked-little-apple-tree-fr.webp' },
    },
    title: {
      en: 'The Crooked Little Apple Tree',
      es: 'El pequeño manzano torcido',
      fr: 'Le petit pommier tordu',
    },
    subtitle: {
      en: 'A Story About Worth, Beauty, and Second Chances',
      es: 'Una historia sobre valor, belleza y segundas oportunidades',
      fr: 'Une histoire sur la valeur, la beauté et les secondes chances',
    },
    description: {
      en: 'The orchard wants only straight, perfect trees. The crooked little apple tree at the edge has been overlooked for years. Until the year someone really looks. A tender story about how worth is seen.',
      es: 'En el huerto solo quieren árboles rectos y perfectos. Al pequeño manzano torcido del borde llevan años sin verlo. Hasta el año en que alguien lo mira de verdad. Una historia tierna sobre cómo se reconoce el valor.',
      fr: "Le verger ne veut que des arbres droits et parfaits. Le petit pommier tordu au bord est resté invisible pendant des années. Jusqu'à l'année où quelqu'un le regarde vraiment. Une histoire tendre sur la manière dont la valeur se voit.",
    },
    // Buyer-intent meta (pilot metadata audit, 2026-10-12). The visible subtitle
    // stays as printed on the cover.
    seoDescription: {
      en: 'A picture book about self-worth and being different, for ages 4–8. The crooked little apple tree was overlooked for years, until someone really looked.',
      es: 'Un álbum sobre la autoestima y ser diferente, de 4 a 8 años. Nadie miraba al pequeño manzano torcido, hasta que alguien lo miró de verdad.',
      fr: "Un album sur l'estime de soi et la différence, de 4 à 8 ans. Personne ne regardait le petit pommier tordu, jusqu'au jour où quelqu'un l'a vraiment vu.",
    },
    theme: {
      en: 'Worth and being seen',
      es: 'Valor propio y ser visto',
      fr: "Valeur et le fait d'être vu",
    },
  },
  {
    id: 'true-beauty-meadowbrook',
    ageRange: '4-8',
    themeIds: ['self-worth', 'kindness', 'diversity'],
    relatedBookIds: ['crooked-little-apple-tree', 'sparrow-saved-forest', 'rainbow-symphony'],
    relatedActivityIds: ['kindness-mirror', 'emotion-wheel', 'adventure-journal', 'bilingual-flashcards'],
    relatedResourceIds: ['download-parents-guide', 'download-bedtime-routine', 'article-reluctant-readers'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "In this town everyone competes to look the most beautiful. Does that sound fun to you?",
        es: "En este pueblo todos compiten por ser el más bello. ¿Te parece divertido?",
        fr: "Dans cette ville, tout le monde rivalise de beauté. Cela te semble-t-il amusant ?",
      } },
      { stage: "during", prompt: {
        en: "The quiet girl is doing something different from everyone else. What have you noticed her doing?",
        es: "La niña callada hace algo distinto a los demás. ¿Qué has notado que hace?",
        fr: "La petite fille discrète fait autrement que les autres. Qu'as-tu remarqué qu'elle fait ?",
      } },
      { stage: "after", prompt: {
        en: "Who do you know who shines because of how kind they are?",
        es: "¿A quién conoces que brilla por lo amable que es?",
        fr: "Qui connais-tu qui brille par sa gentillesse ?",
      } },
    ],
    editions: {
      en: { asin: '1996972650', cover: '/covers/true-beauty-meadowbrook-en.webp' },
      es: { asin: '1996972669', marketplace: 'es', cover: '/covers/true-beauty-meadowbrook-es.webp' },
      fr: { asin: '1996972677', marketplace: 'fr', cover: '/covers/true-beauty-meadowbrook-fr.webp' },
    },
    title: {
      en: 'The True Beauty of Meadowbrook',
      es: 'La verdadera belleza de Meadowbrook',
      fr: 'La vraie beauté de Meadowbrook',
    },
    subtitle: {
      en: 'A Tale of Kindness That Shines Brighter',
      es: 'Un cuento sobre la bondad que brilla más fuerte',
      fr: 'Un conte sur la bonté qui brille plus fort',
    },
    description: {
      en: 'In a town where everyone competes to look the most beautiful, a quiet girl figures out a different way to shine. A picture book about kindness as the kind of beauty that lasts.',
      es: 'En un pueblo donde todos compiten por ser los más bellos, una niña tranquila descubre otra forma de brillar. Un álbum sobre la bondad como esa belleza que perdura.',
      fr: 'Dans une ville où chacun rivalise pour être le plus beau, une fille discrète découvre une autre façon de briller. Un album sur la bonté comme cette beauté qui dure.',
    },
    seoDescription: {
      en: "A picture book about kindness and inner beauty for ages 4–8. In a town where everyone competes to look beautiful, a quiet girl finds another way to shine.",
      es: "Un álbum sobre la bondad y la belleza interior, de 4 a 8 años. En un pueblo donde todos compiten por ser bellos, una niña callada brilla de otra manera.",
      fr: "Un album sur la gentillesse et la beauté intérieure, de 4 à 8 ans. Dans une ville où chacun veut être le plus beau, une fille discrète brille autrement.",
    },
    theme: {
      en: 'Inner beauty and kindness',
      es: 'Belleza interior y bondad',
      fr: 'Beauté intérieure et bonté',
    },
  },
  {
    id: 'sanding-block',
    ageRange: '5-9',
    themeIds: ['patience-mastery'],
    relatedBookIds: ['heidis-journey-to-mastery', 'miras-thousand-cubes', 'russet-the-fox'],
    relatedActivityIds: ['rough-to-smooth', 'patient-maker-passport', 'bookmark-designer', 'craft-corner'],
    relatedResourceIds: ['download-parents-guide', 'download-follow-up-activities', 'article-age-appropriate-reading'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "The boy wants to be a great woodworker today, right now. Do you think that can happen?",
        es: "El niño quiere ser un gran carpintero hoy mismo. ¿Crees que se puede?",
        fr: "Le garçon veut être un grand menuisier aujourd'hui, tout de suite. Penses-tu que c'est possible ?",
      } },
      { stage: "during", prompt: {
        en: "His grandfather hands him a sanding block instead of a real tool. Why do you think he did that?",
        es: "Su abuelo le da un bloque de lijar en vez de una herramienta de verdad. ¿Por qué crees que lo hizo?",
        fr: "Son grand-père lui tend un bloc à poncer au lieu d'un vrai outil. Pourquoi, à ton avis ?",
      } },
      { stage: "after", prompt: {
        en: "What is something you are slowly getting better at?",
        es: "¿En qué estás mejorando poco a poco?",
        fr: "Qu'est-ce que tu apprends petit à petit à mieux faire ?",
      } },
    ],
    editions: {
      en: { asin: '1996972898', cover: '/covers/sanding-block-en.webp' },
      es: { asin: '1996972901', marketplace: 'es', cover: '/covers/sanding-block-es.webp' },
      fr: { asin: '199697291X', marketplace: 'fr', cover: '/covers/sanding-block-fr.webp' },
    },
    title: {
      en: 'The Sanding Block',
      es: 'El bloque de lijar',
      fr: 'Le bloc à poncer',
    },
    subtitle: {
      en: "A Woodworker's Lesson in Patience",
      es: 'Una lección de paciencia de un carpintero',
      fr: "La leçon de patience d'un menuisier",
    },
    description: {
      en: 'A young boy wants to be a great woodworker today, right now. His grandfather hands him a sanding block. A picture book about the slow craft of becoming good at something, told in a sunlit workshop with shavings on the floor.',
      es: 'Un niño quiere ser un gran carpintero hoy, ya. Su abuelo le entrega un bloque de lijar. Un álbum sobre el oficio lento de llegar a ser bueno en algo, narrado en un taller iluminado por el sol con virutas en el suelo.',
      fr: "Un jeune garçon veut être un grand menuisier aujourd'hui, tout de suite. Son grand-père lui tend un bloc à poncer. Un album sur l'art patient de devenir bon en quelque chose, raconté dans un atelier ensoleillé aux copeaux de bois éparpillés au sol.",
    },
    seoDescription: {
      en: "A picture book about patience and learning a craft for ages 5–9. A boy wants to be a great woodworker now; his grandfather hands him a sanding block.",
      es: "Un álbum sobre la paciencia y aprender un oficio, de 5 a 9 años. Un niño quiere ser carpintero ya, y su abuelo le da un taco de lijar.",
      fr: "Un album sur la patience et l'apprentissage, de 5 à 9 ans. Un garçon veut devenir menuisier tout de suite ; son grand-père lui tend une cale à poncer.",
    },
    theme: {
      en: 'Patience and craft',
      es: 'Paciencia y oficio',
      fr: 'Patience et savoir-faire',
    },
  },

  // ---- 7 newer titles, added 2026-05-29 ----
  {
    id: 'leo-and-the-wolf',
    ageRange: '4-8',
    themeIds: ['honesty', 'courage'],
    relatedBookIds: ['sparrow-saved-forest', 'diegos-brave-leap'],
    relatedActivityIds: ['trust-meter', 'leo-and-the-wolf-worksheet', 'finish-the-story', 'character-workshop'],
    relatedResourceIds: ['download-parents-guide', 'download-bedtime-routine', 'article-reluctant-readers'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "Leo has a real job looking after the sheep. What do you think that job needs most?",
        es: "Leo tiene un trabajo de verdad: cuidar las ovejas. ¿Qué crees que necesita más ese trabajo?",
        fr: "Léo a un vrai métier : garder les moutons. De quoi ce métier a-t-il le plus besoin ?",
      } },
      { stage: "during", prompt: {
        en: "The villagers came running twice and found nothing. Do you think they will come a third time?",
        es: "Los aldeanos vinieron corriendo dos veces y no había nada. ¿Crees que vendrán una tercera vez?",
        fr: "Les villageois sont accourus deux fois pour rien. Penses-tu qu'ils viendront une troisième fois ?",
      } },
      { stage: "after", prompt: {
        en: "Trust breaks quickly and rebuilds slowly. How could Leo start earning it back?",
        es: "La confianza se rompe rápido y se reconstruye despacio. ¿Cómo podría Leo recuperarla?",
        fr: "La confiance se casse vite et se reconstruit lentement. Comment Léo pourrait-il la regagner ?",
      } },
    ],
    editions: {
      en: { asin: '1997027054', cover: '/covers/leo-and-the-wolf-en.webp' },
      es: { asin: 'B0H6N6ZBRL', marketplace: 'es', cover: '/covers/leo-and-the-wolf-es.webp' },
      fr: { asin: 'B0HFCPRBVL', marketplace: 'fr', cover: '/covers/leo-and-the-wolf-fr.webp' },
    },
    title: {
      en: 'Leo and the Wolf',
      es: 'Leo y el lobo',
      fr: 'Léo et le loup',
    },
    subtitle: {
      en: 'A Timeless Illustrated Fable About Honesty, Trust, and Second Chances – The Boy Who Cried Wolf Retold for Kids Ages 4–8',
      es: 'Una fábula ilustrada atemporal sobre la honestidad, la confianza y las segundas oportunidades – El niño que gritó lobo, contado de nuevo para niños de 4 a 8 años',
      fr: 'Une fable illustrée intemporelle sur l’honnêteté, la confiance et les secondes chances – Le garçon qui criait au loup, raconté pour les enfants de 4 à 8 ans',
    },
    description: {
      en: 'Leo loves his first real job as a shepherd. Then the hours get long and a small mischief slips into his face. "WOLF! WOLF!" he shouts. The villagers come running and find nothing. He does it again. They stop coming. And then one evening, yellow eyes appear at the edge of the forest. Real teeth. A real wolf. A retelling of the timeless fable about trust, honesty, and the long road back.',
      es: 'Leo adora su primer trabajo de verdad como pastor. Pero las horas se hacen largas y una pequeña travesura le cruza la cara. «¡LOBO! ¡LOBO!», grita. Los aldeanos vienen corriendo y no encuentran nada. Vuelve a gritar. Dejan de venir. Y una tarde, unos ojos amarillos aparecen al borde del bosque. Dientes reales. Un lobo real. Una nueva versión de la fábula eterna sobre la confianza, la honestidad y el largo camino de vuelta.',
      fr: 'Léo adore son premier vrai métier de berger. Mais les heures s’allongent et une petite malice lui traverse le visage. « LOUP ! LOUP ! », crie-t-il. Les villageois accourent et ne trouvent rien. Il recommence. Ils ne viennent plus. Et un soir, des yeux jaunes apparaissent à la lisière de la forêt. De vraies dents. Un vrai loup. Une nouvelle version de la fable intemporelle sur la confiance, l’honnêteté et le long chemin du retour.',
    },
    seoDescription: {
      en: "The Boy Who Cried Wolf retold as a picture book about honesty and trust for ages 4–8. Leo cries wolf twice. Then a real wolf appears.",
      es: "El pastorcito mentiroso contado de nuevo: un álbum sobre la honestidad y la confianza, de 4 a 8 años. Leo grita «¡lobo!» dos veces. Luego llega uno de verdad.",
      fr: "Le garçon qui criait au loup revisité : un album sur l'honnêteté et la confiance, de 4 à 8 ans. Léo crie au loup deux fois. Puis un vrai loup arrive.",
    },
    theme: {
      en: 'Honesty and trust',
      es: 'Honestidad y confianza',
      fr: 'Honnêteté et confiance',
    },
  },
  {
    id: 'russet-the-fox',
    ageRange: '4-8',
    themeIds: ['humility-listening', 'patience-mastery'],
    relatedBookIds: ['cloud-collector', 'tower-touched-sky', 'emperors-true-treasure'],
    relatedActivityIds: ['listen-like-a-fox', 'finish-the-story', 'adventure-journal', 'bookmark-designer'],
    relatedResourceIds: ['download-parents-guide', 'download-bedtime-routine', 'article-age-appropriate-reading'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "Russet is sure he is the cleverest fox of all. What could go wrong for him?",
        es: "Russet está seguro de ser el zorro más listo de todos. ¿Qué podría salirle mal?",
        fr: "Russet est sûr d'être le renard le plus malin de tous. Que pourrait-il lui arriver ?",
      } },
      { stage: "during", prompt: {
        en: "His mother warns him and he barely listens. What is she trying to tell him?",
        es: "Su madre le advierte y él apenas la escucha. ¿Qué intenta decirle?",
        fr: "Sa mère le prévient et il écoute à peine. Que cherche-t-elle à lui dire ?",
      } },
      { stage: "after", prompt: {
        en: "Who gives you good advice? What is the last thing they told you?",
        es: "¿Quién te da buenos consejos? ¿Cuál fue el último?",
        fr: "Qui te donne de bons conseils ? Quel est le dernier qu'on t'a donné ?",
      } },
    ],
    editions: {
      en: { asin: '1997027046', cover: '/covers/russet-the-fox-en.webp' },
      es: { asin: 'B0H67H9F2W', marketplace: 'es', cover: '/covers/russet-the-fox-es.webp' },
      fr: { asin: 'B0HFCJ1TPG', marketplace: 'fr', cover: '/covers/russet-the-fox-fr.webp' },
    },
    title: {
      en: 'Russet the Fox Learns a Lesson',
      es: 'Russet el zorro aprende una lección',
      fr: 'Russet le renard apprend une leçon',
    },
    subtitle: {
      en: 'A Gentle Illustrated Fable About Listening, Humility, and Patience – A Clever Fox Story of Growing Up, for Kids Ages 4–8',
      es: 'Una fábula ilustrada tierna sobre escuchar, la humildad y la paciencia – La historia de un zorro astuto que crece, para niños de 4 a 8 años',
      fr: 'Une douce fable illustrée sur l’écoute, l’humilité et la patience – L’histoire d’un renard malin qui grandit, pour les enfants de 4 à 8 ans',
    },
    description: {
      en: 'Russet is sure he is the cleverest fox in the den. Faster than his siblings. Smarter than the farmer. Too quick to ever get caught. So when his mother warns him about the dogs and the wire fence, he barely listens. Then comes the night the wire wraps around his leg. A picture book fable about humility, listening, and the quiet wisdom of taking your time.',
      es: 'Russet está seguro de ser el zorro más listo de la madriguera. Más rápido que sus hermanos. Más astuto que el granjero. Demasiado veloz para que lo atrapen. Así que cuando su madre le advierte sobre los perros y la alambrada, apenas escucha. Y llega la noche en que el alambre le rodea la pata. Una fábula ilustrada sobre la humildad, escuchar y la sabiduría tranquila de tomarse su tiempo.',
      fr: 'Russet est convaincu d’être le renard le plus malin du terrier. Plus rapide que ses frères. Plus rusé que le fermier. Trop vif pour se faire attraper. Alors quand sa mère le met en garde contre les chiens et la clôture en fil de fer, il écoute à peine. Puis vient la nuit où le fil s’enroule autour de sa patte. Une fable illustrée sur l’humilité, l’écoute et la sagesse tranquille de prendre son temps.',
    },
    seoDescription: {
      en: "A fable about listening and humility for ages 4–8. Russet is sure he is the cleverest fox in the den, so he barely listens to his mother's warning.",
      es: "Una fábula sobre escuchar y la humildad, de 4 a 8 años. Russet cree ser el zorro más listo de la madriguera, así que apenas escucha a su madre.",
      fr: "Une fable sur l'écoute et l'humilité, de 4 à 8 ans. Russet se croit le renard le plus malin du terrier, alors il écoute à peine sa mère.",
    },
    theme: {
      en: 'Listening and humility',
      es: 'Escuchar y humildad',
      fr: 'Écoute et humilité',
    },
  },
  {
    id: 'little-boats-big-wish',
    ageRange: '3-7',
    themeIds: ['gratitude', 'wonder'],
    relatedBookIds: ['mayas-shadow', 'pawa-rainbow-cloud', 'emperors-true-treasure'],
    relatedActivityIds: ['puddle-voyage', 'rhyme-singalong', 'coloring'],
    relatedResourceIds: ['download-parents-guide', 'download-bedtime-routine', 'article-making-reading-magical'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "The little boat dreams of the big open ocean. Where would you sail first?",
        es: "El barquito sueña con el mar abierto. ¿A dónde navegarías primero?",
        fr: "Le petit bateau rêve du grand océan. Où voguerais-tu en premier ?",
      } },
      { stage: "during", prompt: {
        en: "The boat is only in a puddle. Is he having a good time anyway?",
        es: "El barco solo está en un charco. ¿Se está divirtiendo igual?",
        fr: "Le bateau n'est que dans une flaque. S'amuse-t-il quand même ?",
      } },
      { stage: "after", prompt: {
        en: "What small thing near you is more wonderful than it looks?",
        es: "¿Qué cosa pequeña cerca de ti es más maravillosa de lo que parece?",
        fr: "Quelle petite chose près de toi est plus merveilleuse qu'elle en a l'air ?",
      } },
    ],
    editions: {
      en: { asin: '1997027070', cover: '/covers/little-boats-big-wish-en.webp' },
    },
    title: {
      en: "A Little Boat's Big Wish",
      es: 'El gran deseo de un pequeño barco',
      fr: 'Le grand rêve d’un petit bateau',
    },
    subtitle: {
      en: "A Calming Illustrated Bedtime Storybook About Contentment, Gratitude, and Wonder – A Little Toy Boat's Big Adventure for Kids Ages 3–7",
      es: 'Un cuento ilustrado y calmante para dormir sobre el contentamiento, la gratitud y el asombro – La gran aventura de un barquito de juguete, para niños de 3 a 7 años',
      fr: 'Une histoire illustrée et apaisante pour le soir sur la satisfaction, la gratitude et l’émerveillement – La grande aventure d’un petit bateau-jouet, pour les enfants de 3 à 7 ans',
    },
    description: {
      en: 'A small yellow wooden boat sits on a shelf above the bathroom sink, watching the moon and dreaming of vast open ocean. Then one morning a boy carries him out to a sparkling puddle, and the adventure begins. A frog, a turtle, a goldfish, a duckling, each tiny water teaches the boat that the ocean was never the point. A gentle bedtime book about contentment and the wonder hidden in small worlds.',
      es: 'Un pequeño barco amarillo de madera está en un estante sobre el lavabo, mirando la luna y soñando con el vasto océano abierto. Hasta que una mañana un niño lo lleva a un charco brillante, y empieza la aventura. Una rana, una tortuga, un pez dorado, un patito — cada pequeño charco enseña al barco que el océano nunca fue lo importante. Un cuento tierno para la hora de dormir sobre el contentamiento y el asombro escondido en los mundos pequeños.',
      fr: 'Un petit bateau jaune en bois posé sur une étagère au-dessus du lavabo regarde la lune et rêve de vastes océans. Puis un matin, un enfant l’emporte vers une flaque scintillante, et l’aventure commence. Une grenouille, une tortue, un poisson rouge, un caneton — chaque petite étendue d’eau enseigne au bateau que l’océan n’était pas l’essentiel. Un doux livre du soir sur la satisfaction et l’émerveillement caché dans les petits mondes.',
    },
    seoDescription: {
      en: "A calming bedtime picture book about contentment for ages 3–7. A little toy boat dreams of the ocean, and finds wonder in a puddle instead.",
      es: "Un cuento tranquilo para dormir sobre estar contento, de 3 a 7 años. Un barquito de juguete sueña con el océano y encuentra la maravilla en un charco.",
      fr: "Un album du soir apaisant sur le contentement, de 3 à 7 ans. Un petit bateau jouet rêve de l'océan et trouve l'émerveillement dans une flaque.",
    },
    theme: {
      en: 'Contentment and wonder in small worlds',
      es: 'Contentamiento y asombro en los mundos pequeños',
      fr: 'Satisfaction et émerveillement dans les petits mondes',
    },
  },
  {
    id: 'heidis-journey-to-mastery',
    ageRange: '5-9',
    themeIds: ['patience-mastery', 'curiosity', 'creativity'],
    relatedBookIds: ['miras-thousand-cubes', 'colors-mixed-up', 'little-mapmaker'],
    relatedActivityIds: ['patient-maker-passport', 'inventor-blueprint', 'craft-corner', 'build-a-scene'],
    relatedResourceIds: ['download-parents-guide', 'download-follow-up-activities', 'article-age-appropriate-reading'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "Heidi dreams of building solar cars and robots. What would you invent first?",
        es: "Heidi sueña con coches solares y robots. ¿Qué inventarías tú primero?",
        fr: "Heidi rêve de voitures solaires et de robots. Qu'inventerais-tu en premier ?",
      } },
      { stage: "during", prompt: {
        en: "Her grandfather hands her a broom instead of tools. Does that seem fair to you?",
        es: "Su abuelo le da una escoba en vez de herramientas. ¿Te parece justo?",
        fr: "Son grand-père lui tend un balai au lieu d'outils. Cela te semble-t-il juste ?",
      } },
      { stage: "after", prompt: {
        en: "Sweep, sort, watch, ask. Which of those would be hardest for you?",
        es: "Barrer, ordenar, observar, preguntar. ¿Cuál te costaría más?",
        fr: "Balayer, trier, observer, demander. Lequel serait le plus difficile pour toi ?",
      } },
    ],
    editions: {
      en: { asin: '1997027062', cover: '/covers/heidis-journey-to-mastery-en.webp' },
      es: { asin: '199702733X', marketplace: 'es', cover: '/covers/heidis-journey-to-mastery-es.webp' },
      fr: { asin: '1997027275', marketplace: 'fr', cover: '/covers/heidis-journey-to-mastery-fr.webp' },
    },
    title: {
      en: "Heidi's Journey to Mastery",
      es: 'El camino de Heidi hacia la maestría',
      fr: 'Le chemin de Heidi vers la maîtrise',
    },
    subtitle: {
      en: "An Inspiring Illustrated STEM Storybook About Perseverance, Patience, and Learning by Doing – A Young Inventor's Growth Mindset Story for Kids Ages 5–9",
      es: 'Un álbum ilustrado STEM inspirador sobre la perseverancia, la paciencia y aprender haciendo – La historia de una joven inventora y su mentalidad de crecimiento, para niños de 5 a 9 años',
      fr: 'Un album illustré STEM inspirant sur la persévérance, la patience et l’apprentissage par la pratique – L’histoire d’une jeune inventrice et de son état d’esprit de croissance, pour les enfants de 5 à 9 ans',
    },
    description: {
      en: "Seven-year-old Heidi dreams of inventions. Solar cars. Wind-turbine bridges. A small robot to clean the lake outside her grandfather Anders's workshop in Granholm. So when she finally crosses the threshold expecting gears and tools, she is surprised when he hands her a broom. Month after month, she sweeps. Then she sorts parts. Then she watches. Then she asks. A picture book about the slow patient road from dreaming to making.",
      es: 'Heidi tiene siete años y sueña con inventos. Coches solares. Puentes con turbinas de viento. Un pequeño robot para limpiar el lago frente al taller de su abuelo Anders en Granholm. Por eso, cuando por fin cruza el umbral esperando engranajes y herramientas, se sorprende al recibir una escoba. Mes tras mes, barre. Luego clasifica piezas. Luego observa. Luego pregunta. Un álbum sobre el camino lento y paciente que va del soñar al hacer.',
      fr: 'Heidi a sept ans et rêve d’inventions. De voitures solaires. De ponts à éoliennes. D’un petit robot pour nettoyer le lac devant l’atelier de son grand-père Anders à Granholm. Alors quand elle franchit enfin le seuil en s’attendant à des engrenages et à des outils, elle est surprise qu’il lui tende un balai. Mois après mois, elle balaie. Puis elle trie les pièces. Puis elle observe. Puis elle pose des questions. Un album sur la lente route patiente qui mène du rêve à la fabrication.',
    },
    seoDescription: {
      en: "A STEM picture book about perseverance and growth mindset for ages 5–9. Heidi dreams of inventions, but her grandfather first hands her a broom.",
      es: "Un álbum STEM sobre la perseverancia y la mentalidad de crecimiento, de 5 a 9 años. Heidi sueña con inventos, pero su abuelo primero le da una escoba.",
      fr: "Un album STEM sur la persévérance et l'état d'esprit de croissance, de 5 à 9 ans. Heidi rêve d'inventions, mais son grand-père lui tend d'abord un balai.",
    },
    theme: {
      en: 'Patience and apprenticeship',
      es: 'Paciencia y aprendizaje',
      fr: 'Patience et apprentissage',
    },
  },
  {
    id: 'cloud-collector',
    ageRange: '4-8',
    themeIds: ['curiosity', 'wonder', 'humility-listening'],
    relatedBookIds: ['little-mapmaker', 'colors-mixed-up', 'russet-the-fox'],
    relatedActivityIds: ['cloud-detective-journal', 'rhyme-singalong', 'story-map'],
    relatedResourceIds: ['download-parents-guide', 'download-bedtime-routine', 'article-age-appropriate-reading'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "Luna wants to catch one cloud of every kind in a jar. Do you think she can?",
        es: "Luna quiere atrapar una nube de cada tipo en un frasco. ¿Crees que podrá?",
        fr: "Luna veut attraper un nuage de chaque sorte dans un bocal. Penses-tu qu'elle y arrivera ?",
      } },
      { stage: "during", prompt: {
        en: "Look out of the window. What shape is the sky making right now?",
        es: "Mira por la ventana. ¿Qué forma tiene el cielo ahora mismo?",
        fr: "Regarde par la fenêtre. Quelle forme fait le ciel en ce moment ?",
      } },
      { stage: "after", prompt: {
        en: "Some things are too beautiful to keep. What would you rather just watch?",
        es: "Algunas cosas son demasiado bellas para guardarlas. ¿Qué preferirías solo mirar?",
        fr: "Certaines choses sont trop belles pour être gardées. Que préférerais-tu simplement regarder ?",
      } },
    ],
    editions: {
      en: { asin: '1996972979', cover: '/covers/cloud-collector-en.webp' },
      es: { asin: 'B0HHY3VBL5', marketplace: 'es', cover: '/covers/cloud-collector-es.webp' },
      fr: { asin: '1996972987', marketplace: 'fr', cover: '/covers/cloud-collector-fr.webp' },
    },
    title: {
      en: 'The Cloud Collector',
      es: 'La coleccionista de nubes',
      fr: 'La collectionneuse de nuages',
    },
    subtitle: {
      en: 'An Enchanting Illustrated STEM Storybook About Clouds, Weather, and Letting Go – Discovering the Wonders of the Sky for Curious Kids Ages 4–8',
      es: 'Un cuento ilustrado STEM encantador sobre las nubes, el clima y soltar – Descubriendo las maravillas del cielo, para niños curiosos de 4 a 8 años',
      fr: 'Un album illustré STEM enchanteur sur les nuages, la météo et le lâcher-prise – À la découverte des merveilles du ciel, pour les enfants curieux de 4 à 8 ans',
    },
    description: {
      en: 'Luna loves the sky. The way clouds change shape, drift across the horizon, dance with the wind. When Grandpa Chen gives her a butterfly net and a glass jar, she sets out into the meadow with one big plan: collect one cloud of every kind. She meets cumulus clouds that float just out of reach, wispy cirrus painted high across the sky, and slowly learns that some things are too beautiful to keep. A picture book about wonder, attention, and the gift of letting beautiful things stay where they are.',
      es: 'A Luna le encanta el cielo. Cómo las nubes cambian de forma, recorren el horizonte, bailan con el viento. Cuando su abuelo Chen le regala una red de mariposas y un frasco de cristal, sale al prado con un gran plan: coleccionar una nube de cada tipo. Conoce nubes cúmulo que flotan justo fuera de su alcance, finos cirros pintados en lo alto, y poco a poco aprende que algunas cosas son demasiado hermosas para guardarlas. Un álbum sobre el asombro, la atención y el regalo de dejar que las cosas bellas se queden donde están.',
      fr: 'Luna adore le ciel. La façon dont les nuages changent de forme, dérivent à l’horizon, dansent avec le vent. Quand grand-père Chen lui offre un filet à papillons et un bocal en verre, elle part dans la prairie avec un grand projet : collectionner un nuage de chaque sorte. Elle rencontre des cumulus qui flottent juste hors de portée, des cirrus filants peints très haut, et apprend peu à peu que certaines choses sont trop belles pour qu’on les garde. Un album sur l’émerveillement, l’attention et le cadeau de laisser les belles choses là où elles sont.',
    },
    seoDescription: {
      en: "A STEM picture book about clouds and weather for ages 4–8. Luna sets out with a net and a jar to collect one cloud of every kind.",
      es: "Un álbum STEM sobre las nubes y el tiempo, de 4 a 8 años. Luna sale con una red y un frasco para atrapar una nube de cada tipo.",
      fr: "Un album STEM sur les nuages et la météo, de 4 à 8 ans. Luna part avec un filet et un bocal pour attraper un nuage de chaque sorte.",
    },
    theme: {
      en: 'Wonder and letting go',
      es: 'Asombro y soltar',
      fr: 'Émerveillement et lâcher-prise',
    },
  },
  {
    id: 'little-mapmaker',
    ageRange: '4-8',
    themeIds: ['creativity', 'curiosity', 'wonder'],
    relatedBookIds: ['colors-mixed-up', 'cloud-collector', 'mayas-shadow'],
    relatedActivityIds: ['map-my-world', 'story-map', 'coloring'],
    relatedResourceIds: ['download-parents-guide', 'download-bedtime-routine', 'article-making-reading-magical'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "Maya draws maps of her bedroom and her backyard. What would you put on a map of your home?",
        es: "Maya dibuja mapas de su cuarto y del jardín. ¿Qué pondrías en el mapa de tu casa?",
        fr: "Maya dessine des cartes de sa chambre et du jardin. Que mettrais-tu sur la carte de chez toi ?",
      } },
      { stage: "during", prompt: {
        en: "She drew a castle in the tall grass and it was really there. What would you draw next?",
        es: "Dibujó un castillo entre la hierba alta y allí estaba de verdad. ¿Qué dibujarías después?",
        fr: "Elle a dessiné un château dans les hautes herbes et il était vraiment là. Que dessinerais-tu ensuite ?",
      } },
      { stage: "after", prompt: {
        en: "Let's make a map together. Where should it start?",
        es: "Hagamos un mapa juntos. ¿Por dónde empieza?",
        fr: "Faisons une carte ensemble. Par où commence-t-elle ?",
      } },
    ],
    editions: {
      en: { asin: '1997027011', cover: '/covers/little-mapmaker-en.webp' },
      es: { asin: '1997027399', marketplace: 'es', cover: '/covers/little-mapmaker-es.webp' },
      fr: { asin: 'B0HG3Z4SF8', marketplace: 'fr', cover: '/covers/little-mapmaker-fr.webp' },
    },
    title: {
      en: 'The Little Mapmaker',
      es: 'La pequeña cartógrafa',
      fr: 'La petite cartographe',
    },
    subtitle: {
      en: 'An Enchanting Illustrated Storybook About Imagination, Creativity, and Maps – A Magical Drawing Adventure for Curious Kids Ages 4–8',
      es: 'Un cuento ilustrado encantador sobre la imaginación, la creatividad y los mapas – Una aventura mágica de dibujo para niños curiosos de 4 a 8 años',
      fr: 'Un album illustré enchanteur sur l’imagination, la créativité et les cartes – Une aventure magique de dessin pour les enfants curieux de 4 à 8 ans',
    },
    description: {
      en: 'Maya is five, and she draws maps. Maps of her bedroom. Maps of the kitchen. Maps of the backyard with the tire swing. Her dog Pepper sits beside her with a red bandana while she works. Then one day Maya draws a castle deep in the tall grass, and when she walks out to find it, it is exactly where she put it. Soon a river runs through a crack in the sidewalk because she sketched fish in it. A picture book about how imagination, attention, and a pencil are enough to make a world.',
      es: 'Maya tiene cinco años, y dibuja mapas. Mapas de su habitación. Mapas de la cocina. Mapas del jardín con el columpio de neumático. Su perro Pepper se sienta a su lado con un pañuelo rojo mientras trabaja. Hasta que un día Maya dibuja un castillo entre la hierba alta, y cuando sale a buscarlo, está justo donde lo puso. Pronto un río corre por una grieta de la acera porque dibujó peces en ella. Un álbum sobre cómo la imaginación, la atención y un lápiz bastan para crear un mundo.',
      fr: 'Maya a cinq ans, et elle dessine des cartes. Des cartes de sa chambre. Des cartes de la cuisine. Des cartes du jardin avec la balançoire en pneu. Son chien Pepper s’assoit près d’elle avec un bandana rouge pendant qu’elle travaille. Puis un jour Maya dessine un château au fond des hautes herbes, et quand elle sort pour le chercher, il est exactement là où elle l’a posé. Bientôt une rivière coule dans une fissure du trottoir parce qu’elle y a esquissé des poissons. Un album sur la façon dont l’imagination, l’attention et un crayon suffisent à faire un monde.',
    },
    seoDescription: {
      en: "A picture book about imagination and creativity for ages 4–8. Five-year-old Maya draws maps, and one day the castle she drew is exactly where she put it.",
      es: "Un álbum sobre la imaginación y la creatividad, de 4 a 8 años. Maya, de cinco años, dibuja mapas, y un día el castillo que dibujó aparece donde lo puso.",
      fr: "Un album sur l'imagination et la créativité, de 4 à 8 ans. Maya, cinq ans, dessine des cartes, et un jour le château dessiné est là où elle l'a mis.",
    },
    theme: {
      en: 'Imagination and making',
      es: 'Imaginación y crear',
      fr: 'Imagination et création',
    },
  },
  {
    id: 'pawa-rainbow-cloud',
    ageRange: '3-7',
    themeIds: ['emotions', 'self-worth', 'wonder'],
    relatedBookIds: ['mayas-shadow', 'little-boats-big-wish', 'diegos-brave-leap'],
    relatedActivityIds: ['feelings-weather-report', 'coloring', 'emotion-wheel', 'rhyme-singalong'],
    relatedResourceIds: ['download-parents-guide', 'download-bedtime-routine', 'article-perfect-reading-environment'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "Cirro is a little cloud who feels heavy and sad. What do you think might help him?",
        es: "Cirro es una nubecita que se siente pesada y triste. ¿Qué crees que podría ayudarlo?",
        fr: "Cirro est un petit nuage qui se sent lourd et triste. Qu'est-ce qui pourrait l'aider, à ton avis ?",
      } },
      { stage: "during", prompt: {
        en: "Cirro thinks his tears only make a mess. Do you think that is true?",
        es: "Cirro cree que sus lágrimas solo hacen desorden. ¿Crees que es cierto?",
        fr: "Cirro croit que ses larmes ne font que du désordre. Est-ce vrai, à ton avis ?",
      } },
      { stage: "after", prompt: {
        en: "Rain and sunshine together make a rainbow. What helps you after a really big feeling?",
        es: "La lluvia y el sol juntos hacen un arcoíris. ¿Qué te ayuda después de una emoción muy grande?",
        fr: "La pluie et le soleil ensemble font un arc-en-ciel. Qu'est-ce qui t'aide après une très grosse émotion ?",
      } },
    ],
    editions: {
      en: { asin: '1996972936', cover: '/covers/pawa-rainbow-cloud-en.webp' },
      es: { asin: '1996972944', marketplace: 'es', cover: '/covers/pawa-rainbow-cloud-es.webp' },
      fr: { asin: '1996972952', marketplace: 'fr', cover: '/covers/pawa-rainbow-cloud-fr.webp' },
    },
    title: {
      en: 'Pawa and the Little Rainbow Cloud',
      es: 'Pawa y la pequeña nube arcoíris',
      fr: 'Pawa et le petit nuage arc-en-ciel',
    },
    subtitle: {
      en: 'A Gentle Illustrated Storybook About Big Feelings, Self-Worth, and Rainbows – How Rain and Sunshine Make Something Beautiful, for Kids Ages 3–7',
      es: 'Un cuento ilustrado tierno sobre las emociones grandes, la propia valía y los arcoíris – Cómo la lluvia y el sol crean algo hermoso, para niños de 3 a 7 años',
      fr: 'Un album illustré tout en douceur sur les grandes émotions, l’estime de soi et les arcs-en-ciel – Comment la pluie et le soleil créent quelque chose de beau, pour les enfants de 3 à 7 ans',
    },
    description: {
      en: 'Cirro is a little gray cloud who feels heavy and sad after a storm. He believes his tears only make the world messy and wet. But Pawa the wise Sun knows a quiet secret: when rain meets light, something extraordinary happens. Through Cirro\'s gentle transformation, young readers discover that the feelings that seem like too much are often the very things that make beauty possible.',
      es: 'Cirro es una pequeña nube gris que se siente pesada y triste después de una tormenta. Cree que sus lágrimas solo ensucian y mojan el mundo. Pero Pawa, el sabio Sol, conoce un secreto tranquilo: cuando la lluvia se encuentra con la luz, ocurre algo extraordinario. A través de la suave transformación de Cirro, los lectores pequeños descubren que los sentimientos que parecen demasiado son a menudo precisamente los que hacen posible la belleza.',
      fr: 'Cirro est un petit nuage gris qui se sent lourd et triste après l’orage. Il croit que ses larmes ne font que mouiller et salir le monde. Mais Pawa, le sage Soleil, connaît un secret tranquille : quand la pluie rencontre la lumière, quelque chose d’extraordinaire arrive. À travers la douce transformation de Cirro, les jeunes lecteurs découvrent que les sentiments qui semblent trop grands sont souvent ceux qui rendent la beauté possible.',
    },
    seoDescription: {
      en: "A picture book about big feelings and self-worth for ages 3–7. A sad little gray cloud learns from the Sun that when rain meets light, rainbows appear.",
      es: "Un álbum sobre las emociones y la autoestima, de 3 a 7 años. Una nubecita gris y triste aprende del Sol que cuando la lluvia encuentra la luz, nace el arcoíris.",
      fr: "Un album sur les grandes émotions et l'estime de soi, de 3 à 7 ans. Un petit nuage gris apprend du Soleil que la pluie et la lumière font l'arc-en-ciel.",
    },
    theme: {
      en: 'Self-worth and transformation',
      es: 'Valor propio y transformación',
      fr: 'Estime de soi et transformation',
    },
  },
  {
    id: 'miras-thousand-cubes',
    ageRange: '5-9',
    themeIds: ['patience-mastery', 'creativity'],
    relatedBookIds: ['heidis-journey-to-mastery', 'sanding-block', 'colors-mixed-up'],
    relatedActivityIds: ['patient-maker-passport', 'thousand-cubes-challenge', 'craft-corner', 'build-a-scene'],
    relatedResourceIds: ['download-parents-guide', 'download-follow-up-activities', 'article-age-appropriate-reading'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "Mira wants to carve eagles. Her first task is a thousand plain cubes. How would you feel?",
        es: "Mira quiere esculpir águilas. Su primera tarea: mil cubos simples. ¿Cómo te sentirías?",
        fr: "Mira veut sculpter des aigles. Sa première tâche : mille cubes tout simples. Que ressentirais-tu ?",
      } },
      { stage: "during", prompt: {
        en: "Her hands ache and she is frustrated. What do you think the cubes are teaching her?",
        es: "Le duelen las manos y está frustrada. ¿Qué crees que le enseñan los cubos?",
        fr: "Ses mains lui font mal et elle s'énerve. Que lui apprennent les cubes, à ton avis ?",
      } },
      { stage: "after", prompt: {
        en: "What are your thousand cubes, the thing you have to practise over and over?",
        es: "¿Cuáles son tus mil cubos, eso que tienes que practicar una y otra vez?",
        fr: "Quels sont tes mille cubes à toi, la chose que tu dois répéter encore et encore ?",
      } },
    ],
    editions: {
      en: { asin: '1996972839', cover: '/covers/miras-thousand-cubes-en.webp' },
      es: { asin: '1996972847', marketplace: 'es', cover: '/covers/miras-thousand-cubes-es.webp' },
      fr: { asin: 'B0HFV1LKM4', marketplace: 'fr', cover: '/covers/miras-thousand-cubes-fr.webp' },
    },
    title: {
      en: "Mira's Thousand Cubes",
      es: 'Los mil cubos de Mira',
      fr: 'Les mille cubes de Mira',
    },
    subtitle: {
      en: 'A Story About Patience, Practice, and Mastery',
      es: 'Una historia sobre la paciencia, la práctica y la maestría',
      fr: 'Une histoire sur la patience, la pratique et la maîtrise',
    },
    description: {
      en: "In a mountain village of stone carvers, young Mira dreams of sculpting eagles and dancing figures. When Master Hiroshi takes her on as his apprentice, her first task is to carve a thousand identical cubes, not eagles, not dancers. Through aching hands and frustration, she finds the lesson hidden in repetition: the quiet art of doing the small thing well, and how great things take time.",
      es: 'En un pueblo de montaña de talladores de piedra, la joven Mira sueña con esculpir águilas y figuras danzantes. Cuando el maestro Hiroshi la acepta como aprendiz, su primera tarea es tallar mil cubos idénticos: ni águilas ni bailarines. Entre manos doloridas y frustración, descubre la lección escondida en la repetición: el arte tranquilo de hacer bien lo pequeño y cómo las grandes cosas llevan tiempo.',
      fr: "Dans un village de montagne réputé pour ses sculpteurs, la jeune Mira rêve de tailler des aigles et des danseurs dans la pierre. Quand Maître Hiroshi la prend enfin comme apprentie, sa première tâche est de sculpter mille cubes identiques — ni aigles, ni danseurs. À travers les mains endolories et la frustration, Mira découvre la leçon cachée dans la répétition : l'art tranquille de bien faire les petites choses, et comment les grandes choses prennent du temps.",
    },
    seoDescription: {
      en: "A picture book about patience and practice for ages 5–9. Mira dreams of carving eagles, but her master's first task is a thousand identical cubes.",
      es: "Un álbum sobre la paciencia y la práctica, de 5 a 9 años. Mira sueña con tallar águilas, pero su maestro primero le pide mil cubos idénticos.",
      fr: "Un album sur la patience et la pratique, de 5 à 9 ans. Mira rêve de sculpter des aigles, mais son maître lui demande d'abord mille cubes identiques.",
    },
    theme: {
      en: 'Patience and mastery',
      es: 'Paciencia y maestría',
      fr: 'Patience et maîtrise',
    },
  },
  {
    id: 'fig-trees-secret',
    ageRange: '4-8',
    themeIds: ['heritage', 'gratitude'],
    relatedBookIds: ['emperors-true-treasure', 'little-boats-big-wish'],
    relatedActivityIds: ['story-quilt', 'tree-timeline', 'adventure-journal', 'bingo'],
    relatedResourceIds: ['download-parents-guide', 'download-bedtime-routine', 'article-bilingual-reading'],
    discussionQuestions: [
      { stage: "before", prompt: {
        en: "Sofia wants to cut down an old fig tree. What do you think that tree has seen?",
        es: "Sofía quiere talar una higuera vieja. ¿Qué crees que ha visto ese árbol?",
        fr: "Sofia veut abattre un vieux figuier. Qu'a pu voir cet arbre, à ton avis ?",
      } },
      { stage: "during", prompt: {
        en: "Mr. Costas remembers harvests and recipes from long ago. Who tells the old stories in your family?",
        es: "El señor Costas recuerda cosechas y recetas de hace mucho. ¿Quién cuenta las historias antiguas en tu familia?",
        fr: "M. Costas se souvient des récoltes et des recettes d'autrefois. Qui raconte les vieilles histoires dans ta famille ?",
      } },
      { stage: "after", prompt: {
        en: "Some of what we inherit is made of stories. Which story would you keep?",
        es: "Parte de lo que heredamos está hecho de historias. ¿Qué historia guardarías tú?",
        fr: "Une partie de ce dont on hérite est faite d'histoires. Quelle histoire garderais-tu ?",
      } },
    ],
    editions: {
      en: { asin: '199702702X', cover: '/covers/fig-trees-secret-en.webp' },
      es: { asin: 'B0HHVVK17N', marketplace: 'es', cover: '/covers/fig-trees-secret-es.webp' },
      fr: { asin: 'B0HG3GF4ML', marketplace: 'fr', cover: '/covers/fig-trees-secret-fr.webp' },
    },
    title: {
      en: "The Fig Tree's Secret",
      es: 'El secreto de la higuera',
      fr: 'Le secret du figuier',
    },
    subtitle: {
      en: 'A Mediterranean Tale of Heritage, Memory, and Family',
      es: 'Un cuento mediterráneo de herencia, memoria y familia',
      fr: "Un conte méditerranéen d'héritage, de mémoire et de famille",
    },
    description: {
      en: "When Sofia inherits her grandmother's Mediterranean cottage, the gnarled old fig tree in the garden is first on her list to cut down. Then old Mr. Costas comes running through the gate and begins to tell her what the tree has watched: three hundred years of harvests, festivals, and recipes her grandmother kept by hand. A tender story about the trees and people we almost lose by going too fast, and how some inheritances are made of stories.",
      es: 'Cuando Sofía hereda la casita mediterránea de su abuela, la vieja higuera nudosa del jardín es lo primero que quiere talar. Entonces el viejo señor Costas cruza corriendo la verja y empieza a contarle lo que el árbol ha visto: trescientos años de cosechas, fiestas y recetas que su abuela guardaba a mano. Un cuento tierno sobre los árboles y las personas que casi perdemos por ir demasiado deprisa, y sobre cómo algunas herencias están hechas de historias.',
      fr: "Quand Sofia hérite de la maisonnette méditerranéenne de sa grand-mère, le vieux figuier noueux du jardin est la première chose qu'elle veut abattre. Puis le vieux monsieur Costas franchit le portail en courant et se met à lui raconter ce que l'arbre a vu : trois cents ans de récoltes, de fêtes et de recettes que sa grand-mère gardait de sa main. Un conte tendre sur les arbres et les gens que l'on perd presque à aller trop vite, et sur ces héritages qui sont faits d'histoires.",
    },
    seoDescription: {
      en: "A Mediterranean picture book about heritage and family memory for ages 4–8. Sofia plans to cut down her grandmother's old fig tree, until she hears its story.",
      es: "Un álbum mediterráneo sobre la herencia y la memoria familiar, de 4 a 8 años. Sofía quiere cortar la vieja higuera de su abuela, hasta que oye su historia.",
      fr: "Un album méditerranéen sur l'héritage et la mémoire familiale, de 4 à 8 ans. Sofia veut abattre le vieux figuier de sa grand-mère, puis entend son histoire.",
    },
    theme: {
      en: 'Heritage and memory',
      es: 'Herencia y memoria',
      fr: 'Héritage et mémoire',
    },
  },
];
