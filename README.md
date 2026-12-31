# Kabid Dice

**Crystal 3D Narrated Dice with Physics**

Dice for any web page, in one JavaScript file. They knock into each other, pile up and stay where they stop. Throw them from code, or let them replace the dice notation in your text. A voice can read every roll aloud.

**Website: <https://kabid.com>** · Try the dice: <https://kabid.com/dice/kit/>

![Nine glass dice in different colors and shapes on dark stone, each showing its number](docs/dice-set.jpg)

- [Install](#install)
- [Security](#security)
- [Narration and captions](#narration-and-captions)
- [Dice in your text](#dice-in-your-text)
- [Dice from code](#dice-from-code)
- [Dice language](#dice-language)
- [Your own dice](#your-own-dice)
- [Methods](#methods), [options](#options) and [events](#events)
- [Accessibility](#accessibility)
- [Browsers and limits](#browsers-and-limits)
- [Build it yourself](#build-it-yourself)

## Install

### 1. Choose a file

| File | What is in it |
| --- | --- |
| [`dist/kabid-dice.min.js`](dist/kabid-dice.min.js) | The dice. This is what most pages need. |
| [`dist/kabid-dice.all.min.js`](dist/kabid-dice.all.min.js) | Everything in one file: the dice and the voice that reads rolls aloud. |
| [`dist/kabid-voice.js`](dist/kabid-voice.js) | The voice alone, to load beside the dice. |
| [`dist/kabid-dice.js`](dist/kabid-dice.js) | The dice, not minified. |
| [`dist/kabid-dice.mjs`](dist/kabid-dice.mjs) | The dice as an ES module, for projects with a build tool. |

Open the file here, press **Download raw file**, and put it on your site in the same folder as your page. There is nothing else to install.

### 2. Add one line to your page

Paste it into the HTML, just before `</head>`. For the dice alone:

```html
<script src="kabid-dice.min.js" integrity="sha384-gKhLRxA0V1AxlITLB6MX5UWPtHIge9cWsa935IIiH9SlBZEfhyDN8gTRRQCbJJG/" data-scan="body" data-mode="click" defer></script>
```

Or for everything in one file:

```html
<script src="kabid-dice.all.min.js" integrity="sha384-gBt2Sdgpl+ZyFlLgFzP5TcCCAKhVhFX7aatdK1w4nSIQvk6oSfcp6NtSQFRDibBz" data-scan="body" data-mode="click" defer></script>
```

If the file is in another folder, write the path in `src`, such as `/js/kabid-dice.min.js`.

### 3. Write your text and open the page

Dice such as `2d6` or `1d20 + 5` in your text are now small dice. Press them to roll. Here is a whole page to try it with:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>My dice page</title>
  <script src="kabid-dice.min.js" integrity="sha384-gKhLRxA0V1AxlITLB6MX5UWPtHIge9cWsa935IIiH9SlBZEfhyDN8gTRRQCbJJG/" data-scan="body" data-mode="click" defer></script>
</head>
<body>
  <p>The trap deals 2d6 fire damage. Roll 1d20 + 5 to jump clear.</p>
</body>
</html>
```

### Change what the line does

| Attribute | What it does |
| --- | --- |
| `data-scan` | The part of the page to read. `body` is all of it. For less, use a CSS selector such as `main` or `#rules`. Leave it out to use the dice from code only. |
| `data-mode` | What starts a roll. `click` rolls all the dice of a roll at one press, `manual` rolls one die at a press, and `auto` rolls when the text comes into view. |
| `data-color-blind` | `true` gives color-blind friendly dice. |
| `integrity` | The fingerprint of the file. See [Security](#security). |

### If no dice show up

1. Open the address of the file in your browser, such as `yoursite.com/kabid-dice.min.js`. If it is not found, the file is in another folder than `src` says.
2. If the browser console says that the integrity check failed, the file is not the one the line was written for. Take both from the same version, or remove `integrity` if you changed the file yourself.

### With a build tool

```js
import KabidDice from './kabid-dice.mjs';

KabidDice.scan('main');
```

## Security

- `integrity` holds the SHA-384 hash of the file. The browser works out the hash of what it received and runs the script only if the two are the same, so a changed file never runs. The hash belongs to one version: **when you update the file, update the hash too.** All of them are in [`dist/integrity.json`](dist/integrity.json).
- To check a file yourself: `openssl dgst -sha384 -binary kabid-dice.min.js | openssl base64 -A`
- If the file is on another domain than the page, add `crossorigin="anonymous"` as well. That server must allow it.
- The kit makes no requests, sets no cookies and stores nothing. It loads a picture only if one of your own looks names it.
- It works under a strict content security policy: no eval, no markup built from text, no blob or data addresses.
- Random numbers come from the browser's cryptographic generator, without bias toward any face. A roll in a browser can still be changed by the person using it, so do not settle wagers with it.

## Narration and captions

`kabid-dice.all.min.js` has the voice in it. With the smaller file, load the voice after the dice:

```html
<script src="kabid-dice.min.js" integrity="sha384-gKhLRxA0V1AxlITLB6MX5UWPtHIge9cWsa935IIiH9SlBZEfhyDN8gTRRQCbJJG/" data-scan="body" data-mode="click" defer></script>
<script src="kabid-voice.js" integrity="sha384-aAr3Zc2jhrviPiPwO02Jny2weiTkKNzI3dAvz+DboRkrVkKzS8afw8KdWI5KOWUb" defer></script>
<script src="my-page.js" defer></script>
```

It is silent until you turn it on, in a script of your own such as `my-page.js`:

```js
KabidDice.configure({ narrate: 'roll' });
```

| `narrate` | What is said |
| --- | --- |
| `'off'` | Nothing. |
| `'total'` | The total. |
| `'roll'` | The roll and its total. |
| `'dice'` | The roll, every die up to ten, and the total. |

`narrateSpeed` (0.5 to 2) and `narrateVolume` (0 to 1) set the voice. `KabidDice.sayAgain()` repeats the last roll and `KabidDice.hush()` stops it, as Escape does. Browsers stay silent until the visitor has pressed something on the page. The voice speaks English.

Captions work with or without the voice. With `captions: true` the document gets the words of every roll and the time of each word, in seconds:

```js
const caption = document.getElementById('caption');   // an element of your own
KabidDice.configure({ captions: true });

document.addEventListener('kabiddice:say', event => {
  caption.textContent = event.detail.text;
});
document.addEventListener('kabiddice:hush', () => {
  caption.textContent = '';
});
```

## Dice in your text

![Glass dice lying where they landed on a web page, over text in which 6d6 has become six small dice](docs/dice.png)

The script line does this for you. From code it is `KabidDice.scan('main', { mode: 'click' })`, and `KabidDice.restore()` puts your text back.

- **Replaced**: 2d8 · 2d6 + 3 · 10 + 2d6 · (1d8 + 1d6) cold · 13 (3d8) · 1d8/1d10 · −1d4
- **Two amounts**: 7 (1d8 + 3) piercing damage plus 4 (1d8) poison damage becomes two rolls. A number that is the average of the dice in the brackets behind it is never added.
- **Kept as text**: Sums it cannot read to the end: 1d8 + STR · 2d6 × 10 · 1d6 + 3–5 · 2d6 plus 3 · 4d6, drop the lowest
- **Choosing dice**: Dice that say what they measure, as in “regain 2d8 hit points”, roll unless the text names dice to choose, such as “the higher”. Bare dice stay text as soon as something is chosen, as in “Roll 2d20 and choose one”: write 2d20kh1, 2d20kl1 or 4d6kh3 instead.
- **Hyphens**: A hyphen between dice and a smaller number is a minus: 1d6-1, 1d4 - 1 rounds. 10 - 1d6, 1d4-1d6, 1d6 - 60 feet and “Fireball - 8d6” stay text, because a hyphen there can be a dash or a range. The minus sign − is always a minus.
- **Line breaks**: A sum may go on in the next line of your source, or in the next line on screen where line breaks show, if that line starts with a plus. At a hyphen it stays text or starts a new roll, because that is how lists begin. After a blank line or a br element nothing goes on.
- **Not dice**: d20 System, dates, prices, codes and versions.

Put anything longer than plain dice between double square brackets, in English or in shorthand: `[[5d6 drop lowest 2]]`.

To leave a part of the page alone, or to give it another mode:

```html
<p data-kabid-dice="off">2d6 stays as text here.</p>
<p data-kabid-dice="manual">2d6 waits to be pressed here.</p>
```

Code, form fields, links, buttons and editable text are always left alone. The kit replaces notation that stands in one piece of text: `2d<b>8</b>` stays as it is. Do not scan text that a framework such as React renders again by itself. Restore it first, or give the framework an element without dice in it.

## Dice from code

### One roll

```js
// Use await in a module or in an async function.
const result = await KabidDice.roll('2d8 fire + 3');

result.total;     // 14
result.modifier;  // 3
result.dice;      // [{ sides: 8, value: 5, type: 'fire', kept: true, sign: 1 }, …]
result.notation;  // "2d8 fire + 3"
result.text;      // "2d8 fire + 3: 5 and 6, plus 3, total 14"
```

### Several rolls at once

Their dice are in the air together and knock into each other. The kit’s own page opens with this.

```js
KabidDice.rollAll([
  { roll: '1d4 + 1d6 + 1d20', look: 'jade', from: 'top left' },
  { roll: '1d4 + 1d6 + 1d20', look: 'lava', from: 'top right' },
  { roll: '1d4 + 1d6 + 1d20', look: 'ruby', from: 'bottom left' },
  { roll: '1d4 + 1d6 + 1d20', look: 'midnight', from: 'bottom right' }
]);
```

### What scan() returns

- **groups**: One entry for each roll found, with element, notation, source, mode, result (null until every die has a number) and left (dice still to roll, each die counted, also when many share one button).
- **roll()**: Rolls everything found. A group has its own roll(). Both return promises. While a roll is still open, roll() joins it: the dice nobody has thrown yet are thrown, and every caller gets the same total. Once it is complete, roll() starts a new one.
- **reset()**: Clears the numbers. An open roll is called off: its promise is rejected and no event or message follows. The same happens on restore(), on destroy() and when the text is taken out of the page. Automatic rolls start again when they are next in view.
- **restore()**: Puts back the text this scan replaced. If your page has changed that text since, your changes stay and only the dice turn back. A group has its own restore().

## Dice language

Write what you want in plain English, or in shorthand. Both mean the same.

| In English | In shorthand | What it does |
| --- | --- | --- |
| `2d6 plus 3` | `2d6 + 3` | Two ordinary dice, plus 3. |
| `5d6 drop lowest 2` | `5d6dl2` | The two worst do not count. |
| `4d6 keep highest 3` | `4d6kh3` | The three best count. |
| `4d6 keep lowest 2` | `4d6kl2` | Only the two worst count. |
| `4d6 drop highest` | `4d6dh1` | The best die does not count. |
| `1d20 with advantage + 5` | `2d20kh1 + 5` | Two dice, and the better one counts. Also `1d20 adv + 5`. |
| `1d20 with disadvantage + 5` | `2d20kl1 + 5` | Two dice, and the worse one counts. Also `1d20 dis + 5`. |
| `4d6 exploding` | `4d6!` | Every 6 throws another die, for as long as sixes come. |
| `3d10 exploding on 9 or higher` | `3d10!>=9` | A 9 is enough to set off another. |
| `5d6 exploding once` | `5d6!o` | The extra die does not explode again. |
| `3d6 compounding` | `3d6!!` | The extra dice are added onto the first. |
| `3d6 penetrating` | `3d6!p` | Each extra die counts one less. |
| `4d6 reroll ones` | `4d6r1` | Every 1 is thrown again until it is something else. |
| `2d6 reroll 2 or less once` | `2d6ro<=2` | The second number stands. |
| `8d6 at least 2` | `8d6mi2` | Every 1 counts as 2. |
| `6d6 at most 4` | `6d6ma4` | A 5 or a 6 counts as 4. |
| `6d10 count 8 or higher` | `6d10>=8` | The total is how many dice made it. |
| `6d10 count 8 or higher, minus ones` | `6d10>=8f1` | Each 1 takes one off. |
| `6d6 count even dice` | `6d6even` | `odd` counts the odd ones. |
| `four fate dice` | `4dF` | Plus is 1, minus is −1, blank is 0. |
| `one d100` | `d%` | Two ten-sided dice, tens and ones. |
| `double (1d8 + 3)` | `(1d8 + 3) x 2` | One roll, twice as much. |
| `half of 8d6, rounded down` | `floor(8d6 / 2)` | `ceil` rounds up, `round` to the nearest. |
| `the better of 4d6 and 3d8` | `{4d6, 3d8}kh1` | Both are rolled, and the higher total counts. |
| `1d20 + 5 against 15` | `1d20 + 5 >= 15` | 1 for yes and 0 for no. |
| `if 1d6 is more than 3 then 2d6, otherwise 1` | `1d6 > 3 ? 2d6 : 1` | Only the dice of the answer are thrown. |
| `6 sets of 4d6 drop lowest` | `6 4d6dl1` | Six ability scores in one go. |

Dice may have 1 to 1,000 sides. A roll may have 2,000 characters, 40 terms and 1,000 dice, and a number may be up to 1,000,000. A damage type such as `fire` colors the dice and is kept in the result: `2d8 fire`. The types are acid, bludgeoning, cold, fire, force, lightning, necrotic, piercing, poison, psychic, radiant, slashing and thunder.

Where dice rollers disagree, Roll20 decides:

- `5d10>8` counts eights too, as in Roll20. Set `strict` to `true` if `>` should mean more than. In front of a question mark it always does.
- A plain `r` rerolls until the face is gone. Write `ro` for once.
- `k3` keeps the three highest. `cs` and `cf` mark critical dice and change nothing in the total.
- An `x` right behind dice makes them explode: `5d6x6`. With spaces it multiplies: `5d6 x 6`.

## Your own dice

Describe a look and use it, in a script loaded after the kit:

```js
KabidDice.configure({
  look: 'copper',
  looks: { copper: { body: '#d9824a', flat: '#8f4a1d', ink: '#ffffff' } }
});
```

`KabidDice.looks()` lists the twenty-five looks that come with the kit. Dice with a damage type, such as `2d6 fire`, keep the look of that type. The easy way to design your own: <https://kabid.com/dice/kit/#making>

### Everything a look can have

A look needs a body color. Looks are set with configure() only, not for a single call. The kit adjusts a color that would make the number hard to read. A look named after a damage type replaces the look of that type.

- **body**: Color of the glass of the large dice. Required. All colors are hex, such as #d9824a.
- **flat**: Color of the small dice. Without it they use body.
- **ink**: Color of the numbers. White by default.
- **glow, glowK**: A light inside the glass, and its strength from 0 to 1. The strength is 0.2 by default.
- **frost**: How milky the glass is, from 0 to 1.
- **wrap**: A picture all around the die: the name of a pattern from wraps(), the address of a picture, or an image or canvas your page has loaded. Clear parts stay glass. A picture from another site must allow it (CORS), or the plain color shows.
- **colors**: Two to eight colors for a pattern. Each pattern has its own when you leave this out.
- **trim**: Metal edges in this color, such as #e3a93c for gold. Works with glass and with a wrap.
- **trimWidth**: How far the metal reaches into the faces, 0 to 1. 0.1 by default.
- **filigree**: true grows metal scrolls out of the corners of the faces. It needs trim. A d4 has numbers in its corners and stays plain.
- **facets**: How much the glass sparkles like a cut stone, from 0 to 1.
- **wrapSize**: How large the pattern is on the die, 0.25 to 4. 1 by default.

```js
KabidDice.configure({
  look: 'copper',
  looks: { copper: { body: '#d9824a', flat: '#8f4a1d', ink: '#ffffff' } }
});
```

```js
KabidDice.configure({
  look: 'ember',
  looks: { ember: { body: '#7a1d0a', wrap: 'lava', colors: ['#160b0a', '#e2420c', '#ffd35a'] },
           crest: { body: '#1f3d5c', wrap: '/images/crest.png' } }
});
```

```js
KabidDice.configure({
  look: 'royal',
  looks: { royal: { body: '#5a1fa8', ink: '#fff0c4', facets: 1,
                    trim: '#e3a93c', filigree: true } }
});
```

### CSS variables

Set these in your own stylesheet.

| Name | Default | Use |
| --- | --- | --- |
| `--kdice-size` | 1.5em | Width of a small die. It never goes under 24 pixels. |
| `--kdice-focus` | #0047aa | Color of the focus ring. A white ring sits inside it. |
| `--kdice-total` | inherit | Color of the total. |

## Methods

| Method | Returns | What it does |
| --- | --- | --- |
| `roll(notation, options)` | Promise of a result | Throws the dice and resolves when they have landed. Bad notation, a wrong option or destroy() rejects the promise. |
| `rollAll(list, options)` | Promise of results | Throws up to twelve rolls at once, so that their dice meet. Each entry is text, or an object with roll, look, colorBlind and from. Resolves with one result for each. |
| `parse(notation)` | object | Reads notation without rolling: notation, spoken, terms, count and modifier. Bad notation throws KabidDice.Error with a message and a position. The other methods take this object in place of text, and check it again. |
| `average(notation)` | number | The mean of the total, including kept and dropped dice. |
| `min(notation), max(notation)` | number | The lowest and the highest possible total. Infinity for dice that may explode for ever. |
| `scan(target, options)` | scan | Finds dice notation in the text of an element, a list of elements or a CSS selector and replaces it with small dice. Without a target it reads the whole page. What it cannot read as a whole stays text. |
| `find(text, options)` | array | The dice notation inside a string, with index, end, source and parsed. Changes nothing. Of the options it uses bare. |
| `restore(target)` | number | Puts the original text back everywhere, or inside the target, also in text your page has taken out for the moment. Returns how many rolls it restored. |
| `configure(options)` | settings | Sets defaults for every later call. Size, speed, hold, motion, renderer, maxAnimated and sound also reach dice already in the text. It takes looks as well, an object of your own colors. A mistake changes nothing. Call it with no options to read the settings. |
| `die(sides, options)` | SVG element | One small die to place yourself. Options are look, value, size in pixels, label, colorBlind and type (a damage name). For the solid set, type or a damage look selects the mark. Without a label it is hidden from screen readers. |
| `wraps()` | array | The patterns a look can wear, each with its name and its usual colors. |
| `looks()` | array | Every original look with its colors and lowest number contrast. Pass {colorBlind: true} for the solid set. Its mark is an SVG path in a 10 by 5 box. The plain entry has no mark. |
| `sayAgain()`, `hush()` | nothing | Repeats the last roll aloud, or stops the voice. |
| `skip()` | nothing | Lands all moving dice now, and their results count. Automatic rolls that wait their turn show their numbers at once too. |
| `inspect()` | object | What is on screen: the renderer in use, the number of rolls in text and each moving die with the face it shows. |
| `destroy()` | nothing | Restores all text, resets the settings and removes the canvas, the styles and every listener. |
| `version, sides, types` | values | The version, the dice it knows and the damage types it colors. |

## Options

Pass them to roll() or scan() for one call, or to configure() for all of them. An unknown option or a wrong value is an error.

| Option | Default | Meaning |
| --- | --- | --- |
| `mode` | auto | auto, click or manual. Text only. |
| `colorBlind` | false | Solid faces with black or white numbers and a mark for each damage type. Untyped rolls use dark blue. Use configure, scan, roll, rollAll or die. A per-call choice overrides the default. On the script tag use data-color-blind="true". Switching back restores custom looks. |
| `look` | jade | The color of dice without a damage type. Any name from looks(). |
| `size` | 88 | The width of a large die in pixels, 24 to 400. Big throws use smaller dice so they fit. |
| `speed` | 1 | 0.25 to 4. At 2 the dice land in half the time. |
| `hold` | null | How long landed dice rest, in milliseconds, 0 to 60000. By default 380 in text and 1400 after roll(). |
| `motion` | auto | none shows the dice where they came to rest, without rolling. auto follows the reduced motion setting of the reader, which always wins. |
| `renderer` | auto | auto, webgl or 2d. auto falls back to 2d when WebGL is missing. |
| `maxAnimated` | 50 | How many dice may move at once, 0 to 50. A d100 counts as two. Dice past the limit appear as numbers. |
| `from` | hand | hand throws the dice in from the side. vase shakes them in a glass vase and pours them out. top left, top right, bottom left and bottom right roll a handful in from that corner of the window. Dice that roll by themselves always come from the hand. |
| `strict` | false | true reads > and < as more than and less than. false counts the number itself in, as Roll20 does. |
| `obstacles` | [] | Things on the table for the dice to meet: book, rock or both, as in ['book', 'rock']. Dice may land on the book. They go when the last die is gone. Dice that roll by themselves have the table to themselves. |
| `sound` | false | A short click when a die lands or knocks another. |
| `seed` | null | A string or number that makes rolls repeat. For demos and tests only. |
| `random` | null | Your own source: a function that returns a number from 0 up to, but not including, 1. |
| `announce` | true | Tell screen readers the result once, politely, in a plain sentence: “Five d six, drop the lowest two. The dice show six, four and five. Dropped two and two. Rolled fifteen.” With more than ten dice only the total is said. total, roll or dice choose how much, and false says nothing. |
| `narrate` | off | Read rolls aloud: `total`, `roll` (the roll and its total) or `dice` (every die too). `off` is silent. Needs kabid-voice.js. |
| `narrateSpeed` | 1 | How fast the voice speaks, 0.5 to 2. |
| `narrateVolume` | 1 | How loud the voice is, 0 to 1. |
| `captions` | false | true tells your page every roll in words as it happens, so you can show captions: the document gets the event kabiddice:say with text, duration and words, each with its start and end in seconds, and kabiddice:hush when it is cut short. |
| `total` | auto | Show the total after the dice. auto leaves it out for a single die with no modifier. Text only. |
| `showNotation` | false | Keep the notation visible beside the small dice. Text only. |
| `bare` | false | Also replace a die with no number in front, as in “roll a d20”. Text only. |
| `skip` | empty | A CSS selector for more places to leave alone. Text only. |
| `target` | null | Where the dice land for roll(): an element or an {x, y} point in the window. |
| `onDie, onResult` | null | Functions called as each die lands and when a roll is complete. |

## Events

Dice in text send these from the group that holds them. They bubble, so one listener is enough.

| Event | Detail | When |
| --- | --- | --- |
| `kabiddice:die` | sides, value, type, left | A small die has its number. left is the number of dice still to roll. |
| `kabiddice:result` | the result object | Every die in the roll has its number. Fires again after a reroll. Events come in order, each die before its result. |

```js
document.addEventListener('kabiddice:result', event => {
  console.log(event.target, event.detail.total);
});
```

## Accessibility

You get all of this on your own page without doing anything, apart from the voice and the look of captions, which are your choice.

- Small dice are real buttons with names such as “Roll d8, first of two, fire”, then “d8 rolled 6, first of two, fire”. The place keeps every die of a roll apart by name. Enter and Space work.
- In auto and click mode one press rolls the group, so the group is a single stop for the Tab key. In manual mode every die is a stop.
- Each result is written once to a polite live region: “Two d eight fire. The dice show five and six. Rolled eleven.” The option announce chooses how much. Results that come close together wait for each other or are read as one message. Automatic rolls are written when their dice are still, and only if they are on screen at that moment. More than three become a count. They never move the focus. A result that is cleared before its message was written is not told.
- Dice that roll by themselves move for less than five seconds in all. Rolls that do not fit in that time show their numbers without moving. A new burst can start only a second later, for text that has come into view since. Pressing a moving die lands it, and skip() lands them all. Automatic dice that a style hides wait until they show.
- The large dice are decoration. They are hidden from screen readers and never take the pointer or the focus.
- With reduced motion, or with motion set to none, the dice land at once, no canvas is made and the small dice do not zoom.
- Small dice are at least 24 by 24 pixels, also where they wrap onto several lines, and grow with the text. A line can become a little taller to make room. Dropped dice are struck through. With the original looks they also turn gray. Windows high contrast colors are used when they are on.
- Copied and printed text keeps the notation, with the numbers after it.

### What was checked

- **Checked in Chrome:** Windows Narrator by hand. By machine the keyboard, the automated accessibility rules, large text, a narrow window, less motion and high contrast. The color-blind dice only in simulations.
- **Not yet:** NVDA, JAWS, VoiceOver, TalkBack, a braille display, voice control, other browsers and real phones. Nobody who is blind or color blind, or depends on these tools, has tested it for us so far.
- **In English only**, both the voice and the words for screen readers.

Accessibility of the whole site

## Browsers and limits

- Written for current Chrome, Edge, Firefox and Safari 16.4 or later. Tested in Chrome only so far.
- Uses WebGL, and draws on a plain canvas when WebGL is missing or lost. The canvas is removed a few seconds after the last die.
- Up to 1,000 dice in a roll and 50 moving at once, a d100 being two. In text, more than 20 dice of a kind share one small die with their notation beside it, and pools over 100 dice stay as text.
- Safari before 16.4 cannot style the small dice under a strict content security policy.

## Build it yourself

With Node 20 or later:

```sh
npm install
npm run build   # writes dist/ and the hashes
npm test
```

The code is in `src/`, the styles in `src/style.css`, the data in `src/data/` and the shaders in `src/shaders/`. `index.html` is a small page to try changes with. What is new in each version is in the [changelog](CHANGELOG.md).

## License

The code is under the [MIT License](LICENSE). Copyright (c) 2026 Scott Ashman.

The voice recording is not under the MIT License. That is `dist/kabid-voice.js`, `src/voice/` and the voice inside `dist/kabid-dice.all.min.js`. You may use it, also commercially, as a part of Kabid Dice and to read rolls aloud. You may not take it out, sell it or offer it on its own, and you may not use it to train, build or improve speech software or to imitate the speaker. If you pass Kabid Dice on with the voice, pass these conditions on too.

Kabid Dice is not affiliated with, endorsed or sponsored by Wizards of the Coast.
