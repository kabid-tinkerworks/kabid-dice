// The words by which a sentence is judged: does it add the dice up, or does it choose among them? Each entry
// is a pattern for a whole word, and a list is split at its blanks. sentence.js makes the patterns.

export const SENTENCE_WORDS = {
  // “the higher”, “the best”.
  rank: String.raw`
    high(?:er|est)? low(?:er|est)? favou?rite preferred better best worse worst larg(?:er|est)
    small(?:er|est) great(?:er|est) bigg(?:er|est) top bottom middle median
  `,

  // “one”, “both”, “the first”.
  many: String.raw`
    \d+ one two three four five six both either neither any another other others single half first
    second third last
  `,

  // “it”, “whichever”.
  pointer: String.raw`
    it them these those this that which whichever what whatever how
  `,

  // The dice themselves and what they show.
  die: String.raw`
    dice die rolls? results? numbers? values? scores? throws? d\d+s?
  `,

  // Faces by name, and what is counted.
  face: String.raw`
    \d+s ones twos threes fours fives sixes success(?:es)? hits fail(?:ure)?s faces pips evens odds
    doubles matches
  `,

  // “each die”.
  each: String.raw`
    each every
  `,

  // Words that may stand between a verb and what it chooses, or inside that.
  filler: String.raw`
    the a an of your my their his her its our only just up then together all out away back aside
    down is are was were simply always also exactly to many much
  `,

  // Words that end what is chosen without naming another thing.
  end: String.raw`
    between never not is are was were and or but nor so if as when while until unless because since
    for from in on at with without by per than instead again you they we he she i who where how be
    come comes? shows? showing counts? wins? applies apply stands? matters? becomes? goes go gets?
    has have can may must will would should now later afterwards? here there too twice once
    separately individually yourself freely more use uses used keep kept take taken dropped rolled
    each every to before after during against towards? into onto over under above below within
    through throughout plus minus times via about along like except though although whether whenever
    wherever rather otherwise no this next .*ly .*sel(?:f|ves)
  `,

  // Verbs that choose.
  choose: String.raw`
    tak(?:es?|en|ing) took us(?:es?|ed|ing) choos(?:es?|ing) chose pick(?:s|ed|ing)?
    select(?:s|ed|ing)? ke(?:eps?|pt|eping) drop(?:s|ped|ping)? discard(?:s|ed|ing)?
    ignor(?:es?|ed|ing) remov(?:es?|ed|ing) count(?:s|ed|ing)? re-?roll(?:s|ed|ing)?
    disregard(?:s|ed|ing)? eliminat(?:es?|ed|ing) toss(?:es|ed|ing)? throw(?:s|ing)? threw
    swap(?:s|ped|ping)? replac(?:es?|ed|ing) set(?:s|ting)? leav(?:es?|ing) left los(?:es?|ing)
    decid(?:es?|ed|ing) read(?:s|ing)?
  `,

  // These choose only with a rank, a number or a die: “without the lowest”, not “without it”.
  weak: String.raw`
    without except exclud(?:es?|ed|ing) but omit(?:s|ted|ting)? appl(?:y|ies|ied|ying)
    treat(?:s|ed|ing)? assign(?:s|ed|ing)? go(?:es|ing)? with
  `,

  // Verbs that add up.
  add: String.raw`
    add(?:s|ed|ing)? total(?:s|l?ed|l?ing)? sum(?:s|med|ming)? combin(?:es?|ed|ing)
    subtract(?:s|ed|ing)?
  `,

  // Words that only link two parts of a sentence.
  link: String.raw`
    and then but or now next finally you they we players? may can could must should will to the
    always simply only just please instead being be
  `,

  // In front of a verb these make a noun of it: “the use of it”.
  article: String.raw`
    the a an each every one per its your this no of
  `,

  // What makes dice an amount.
  unit: String.raw`
    damage healing hit hp health points? pts? feet foot ft inch(?:es)? yards? miles? met(?:re|er)s?
    squares? paces rounds? turns? seconds? minutes? hours? days? nights? weeks? months? years? gold
    silver copper electrum platinum gp sp cp ep pp coins? pieces? gems? pounds? lbs? levels?
    charges?
  `,

  // Words between the dice and their unit. The damage types count here as well.
  unitPrefix: String.raw`
    extra additional bonus temporary temp more points? of magical weapon worth total
  `,

  // Verbs and nouns in front of an amount: “deals 2d6”.
  gives: String.raw`
    deal(?:s|t|ing)? takes taking suffer(?:s|ed|ing)? regain(?:s|ed|ing)? heal(?:s|ed|ing)?
    los(?:es?|ing) lost restor(?:es?|ed|ing) recover(?:s|ed|ing)? gain(?:s|ed|ing)? costs?
    inflict(?:s|ed|ing)? hit damage hp points health last(?:s|ing)
  `,

  // Words between those and the dice.
  givesFiller: String.raw`
    a an the up to for about around only just extra additional another is are it them you him her
    yourself itself themselves : ,
  `
};
