// Builds dist/ from src/.
//
//   node build.mjs           writes dist/, dist/integrity.json and the hashes in README.md
//   node build.mjs --check   writes nothing and fails when one of them is not up to date
//
// The same source always gives the same bytes.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, transform } from 'esbuild';

const HOME = dirname(fileURLToPath(import.meta.url));
const TARGET = 'es2020';

const read = path => readFileSync(join(HOME, path), 'utf8');

const { version } = JSON.parse(read('package.json'));

const COPYRIGHT = 'Copyright (c) 2026 Scott Ashman';
const PAGE = 'https://kabid.com/dice/kit/';

// The comment at the top of a file.
const noticeOf = (...lines) => ['/*!', ...lines.map(line => ' * ' + line), ' */', ''].join('\n');

const KIT_LINES = [`Kabid Dice ${version} · ${PAGE}`, `${COPYRIGHT} · MIT License`];
const KIT_NOTICE = noticeOf(...KIT_LINES);
const KIT_AND_VOICE_NOTICE = noticeOf(
  ...KIT_LINES,
  'The voice recording in this file is not under the MIT License: see README.md'
);
const VOICE_NOTICE = noticeOf(
  `Kabid Dice voice 1 · ${PAGE}`,
  COPYRIGHT,
  'This recording is not under the MIT License: see README.md'
);

/**
 * Takes the comments and the blanks out of a shader. Lines that start with # must stay lines.
 * @param {string} source
 * @returns {string}
 */
function minifyShader(source) {
  const lines = source
    .replace(/\/\/.*$/gm, '')
    .split('\n')
    .map(line => line.trim().replace(/\s+/g, ' '))
    .filter(Boolean);
  let shader = '';
  for (const line of lines) {
    if (line.startsWith('#')) shader += (shader && !shader.endsWith('\n') ? '\n' : '') + line + '\n';
    else shader += line.replace(/ ?([-+*/=<>?:,;(){}&|!]) ?/g, '$1') + (/\w$/.test(line) ? ' ' : '');
  }
  return shader;
}

/**
 * Lets modules import style sheets and shaders as text. A style sheet always loses its comments and blanks,
 * because the browser gets it as it is.
 * @param {boolean} isMinified
 * @returns {object} a plugin for esbuild
 */
const textFiles = isMinified => ({
  name: 'text-files',
  setup(bundler) {
    bundler.onLoad({ filter: /\.(css|glsl)$/ }, async ({ path }) => {
      let contents = readFileSync(path, 'utf8');
      if (isMinified && path.endsWith('.glsl')) contents = minifyShader(contents);
      if (path.endsWith('.css')) {
        const { code } = await transform(contents, {
          loader: 'css',
          minifyWhitespace: true,
          charset: 'utf8'
        });
        contents = code.trim().replace(/ ?([,\/]) ?/g, '$1'); // esbuild leaves some blanks in var()
      }
      return { contents, loader: 'text' };
    });
  }
});

/**
 * Bundles a module into one ES module.
 * @param {string} contents the module that says what is exported
 * @param {boolean} isMinified
 * @returns {Promise<string>}
 */
async function bundle(contents, isMinified) {
  const { outputFiles } = await build({
    stdin: { contents, resolveDir: HOME, sourcefile: 'entry.js' },
    absWorkingDir: HOME,
    bundle: true,
    write: false,
    format: 'esm',
    target: TARGET,
    charset: 'utf8',
    legalComments: 'none',
    minify: isMinified,
    define: { VERSION: JSON.stringify(version) },
    plugins: [textFiles(isMinified)]
  });
  return outputFiles[0].text;
}

/**
 * Wraps the kit so that it works as a script tag, where it becomes KabidDice, and with require(), which gives
 * the kit itself. A second copy on a page leaves the first one in place.
 * @param {boolean} isMinified
 * @returns {Promise<string>}
 */
async function buildScript(isMinified) {
  const code = await bundle("export { default } from './src/index.js';", isMinified);
  const exported = /export\s*\{\s*([\w$]+) as default\s*\};?\s*$/;
  if (!exported.test(code)) throw new Error('The bundle does not end with its export.');
  const body = code.replace(exported, 'return $1;');
  const script = `(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (!root.KabidDice) root.KabidDice = factory();
})(typeof globalThis === 'undefined' ? self : globalThis, function () {
'use strict';
${body}
});
`;
  if (!isMinified) return script;
  const options = { minify: true, target: TARGET, charset: 'utf8', legalComments: 'none' };
  return (await transform(script, options)).code;
}

/**
 * The call that adds the voice, without the comment above it.
 * @returns {string}
 */
const voiceCall = () => read('src/voice/kabid-voice.js').replace(/^\/\*![^]*?\*\/\s*/, '');

/**
 * The same for the file that has everything. It adds the voice to the kit that is there: its own, or one that
 * was on the page before. Without any it does nothing.
 * @returns {string}
 */
function guardedVoiceCall() {
  const call = /^KabidDice\.addVoice\(([^]*)\);\s*$/.exec(voiceCall());
  if (!call) throw new Error('src/voice/kabid-voice.js is not a call of KabidDice.addVoice().');
  const kit =
    'typeof module=="object"&&module.exports?module.exports:' +
    '(typeof globalThis=="undefined"?self:globalThis).KabidDice';
  return `(function(k,v){k&&typeof k.addVoice=="function"&&k.addVoice(v)})(${kit},${call[1]});\n`;
}

/**
 * Builds everything.
 * @returns {Promise<Object<string, string>>} the files of dist/ by name
 */
async function buildAll() {
  const [script, minified, module] = await Promise.all([
    buildScript(false),
    buildScript(true),
    bundle("export * from './src/index.js'; export { default } from './src/index.js';", false)
  ]);
  const files = {
    'kabid-dice.js': KIT_NOTICE + script,
    'kabid-dice.min.js': KIT_NOTICE + minified,
    'kabid-dice.all.min.js': KIT_AND_VOICE_NOTICE + minified + guardedVoiceCall(),
    'kabid-dice.mjs': KIT_NOTICE + module,
    'kabid-voice.js': VOICE_NOTICE + voiceCall()
  };
  const hashes = {};
  for (const name of Object.keys(files)) hashes[name] = hashOf(files[name]);
  // The package is made of ES modules, but the .js files in dist/ are plain scripts, also for require().
  files['package.json'] = JSON.stringify({ type: 'commonjs' }, null, 2) + '\n';
  files['integrity.json'] = JSON.stringify(hashes, null, 2) + '\n';
  return { files, hashes };
}

// The hash of a file as the attribute “integrity” wants it.
const hashOf = text => 'sha384-' + createHash('sha384').update(text).digest('base64');

/**
 * Writes the hashes into every tag that names one of the files.
 * @param {string} text
 * @param {Object<string, string>} hashes
 * @returns {string}
 */
const withHashes = (text, hashes) =>
  text.replace(/<[a-z][^<>]*>/gi, tag => {
    const source = /\ssrc="(?:[^"]*\/)?([^"/?#]+)(?:[?#][^"]*)?"/.exec(tag);
    const hash = source && hashes[source[1]];
    return hash ? tag.replace(/(\sintegrity=")sha384-[^"]*"/, (_, start) => start + hash + '"') : tag;
  });

const { files, hashes } = await buildAll();
const outputs = Object.keys(files).map(name => ['dist/' + name, files[name]]);
if (existsSync(join(HOME, 'README.md'))) outputs.push(['README.md', withHashes(read('README.md'), hashes)]);

const isCurrent = ([path, text]) => existsSync(join(HOME, path)) && read(path) === text;
const outdated = outputs.filter(output => !isCurrent(output));

if (process.argv.includes('--check')) {
  for (const [path] of outdated) console.error(path + ' is not up to date. Run: node build.mjs');
  process.exitCode = outdated.length ? 1 : 0;
} else {
  mkdirSync(join(HOME, 'dist'), { recursive: true });
  for (const [path, text] of outdated) writeFileSync(join(HOME, path), text);
  for (const [path, text] of outputs) console.log(path.padEnd(28), Buffer.byteLength(text));
}
