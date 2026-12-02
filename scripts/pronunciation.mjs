// A pack can ship recordings of every English word a child reads. Keep one
// audio file per word, with an optional focus word for each question.
import fs from "node:fs";
import path from "node:path";
import { parseFragment } from "parse5";

function visibleText(html) {
  function text(node) {
    if (node.nodeName === "#text") return node.value;
    if (node.tagName === "img") return node.attrs.find(({ name }) => name === "alt")?.value ?? "";
    return (node.childNodes ?? []).map(text).join(" ");
  }
  return text(parseFragment(html));
}

function cardText(card) {
  if (card.kind === "question") {
    return [card.body, card.hint, card.explanation, ...card.choices.map((choice) => choice.html)].filter(Boolean).map(visibleText);
  }
  const lines = [card.title, visibleText(card.body)];
  for (const block of card.blocks) {
    lines.push(block.title, block.text, block.answer);
    if (block.html) lines.push(visibleText(block.html));
    for (const item of block.items ?? []) lines.push(item.title, item.text);
  }
  return lines.filter(Boolean);
}

function recordingBytes(local) {
  const bytes = fs.readFileSync(local);
  const header = bytes.subarray(0, 4).toString("ascii");
  const valid = {
    ".ogg": header === "OggS",
    ".wav": header === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WAVE",
    ".mp3": header.startsWith("ID3") || (bytes[0] === 255 && (bytes[1] & 224) === 224),
  };
  if (!valid[path.extname(local)] || bytes.length < 64) throw new Error(`Invalid audio file: ${local}`);
  return bytes;
}

function recordingSource(folder, packId, filename, base, media) {
  if (typeof filename !== "string" || !/^[a-z0-9][a-z0-9-]*\.(ogg|wav|mp3)$/.test(filename)) {
    throw new Error(`${packId}/audio: invalid filename ${filename}`);
  }
  const local = path.join(folder, filename);
  if (!fs.realpathSync(local).startsWith(fs.realpathSync(folder) + path.sep)) throw new Error(`${local}: audio outside pack`);
  media.set("audio/" + filename, recordingBytes(local));
  return `${base}content/media/${packId}/audio/${filename}`;
}

// An assembled answer is already in speaking order. A reading question or a
// gap can supply the complete English line explicitly, even when the choice is Russian.
function readPhrases(folder, packId, words, base, media) {
  const file = path.join(folder, "phrases.json");
  if (!fs.existsSync(file)) return null;
  const { clips, contexts = {}, models = {}, listening = {}, speaking = {} } = JSON.parse(fs.readFileSync(file, "utf8"));
  const recordings = new Map();
  for (const [text, filename] of Object.entries(clips)) {
    const tokens = text.toLowerCase().match(/[a-z]+(?:['-][a-z]+)*/g) ?? [];
    if (tokens.length < 2 || tokens.some((token) => !words.has(token))) throw new Error(`${file}: invalid phrase ${text}`);
    recordings.set(text, { text, src: recordingSource(folder, packId, filename, base, media) });
  }
  function clip(text) {
    if (typeof text !== "string") return;
    const phrase = recordings.get(text);
    if (phrase) return phrase;
    const word = words.get(text.toLowerCase().replace(/[.!?]$/, ""));
    if (word) return { text, src: word.src };
  }
  for (const key of [...Object.keys(models), ...Object.keys(contexts), ...Object.keys(listening), ...Object.keys(speaking)]) {
    if (!/^[a-z0-9-]+(?:\/[a-z0-9-]+){0,2}$/.test(key) || !fs.existsSync(path.join(folder, "../tasks", key + ".yaml"))) {
      throw new Error(`${file}: unknown task ${key}`);
    }
  }
  for (const [key, texts] of Object.entries(models)) {
    if (!Array.isArray(texts) || !texts.length || texts.some((text) => !clip(text))) throw new Error(`${file}: invalid models for ${key}`);
  }
  for (const [key, text] of [...Object.entries(contexts), ...Object.entries(listening)]) {
    if (!clip(text)) {
      throw new Error(`${file}: invalid phrase for ${key}`);
    }
  }
  for (const [key, text] of Object.entries(speaking)) {
    if (!recordings.has(text) || models[key]) throw new Error(`${file}: expected one recorded speaking model for ${key}`);
  }
  return (card) => {
    const key = card.id.slice(packId.length + 1);
    if (speaking[key]) {
      if (card.kind !== "theory") throw new Error(`${file}: speaking practice needs an ungraded card for ${key}`);
      card.speakingModel = recordings.get(speaking[key]);
    }
    if (card.kind === "theory") {
      if (models[key]) card.audioModels = models[key].map(clip);
      return;
    }
    if (card.kind !== "question") return;
    if (listening[key]) card.listening = clip(listening[key]);
    const answer = card.correct.map((id) => card.choices.find((choice) => choice.id === id).text).join(" ");
    const english = card.answerKind !== "multi" && /^[A-Za-z][A-Za-z ,.!?'-]* [A-Za-z][A-Za-z ,.!?'-]*$/.test(answer);
    const text = english ? answer : contexts[key] ?? listening[key];
    if (!text) return;
    const audio = clip(text);
    if (!audio) throw new Error(`${card.id}: missing phrase recording for ${text}`);
    card.answerAudio = audio;
  };
}

export function readPronunciations(packDir, packId, base, media) {
  const folder = path.join(packDir, "audio");
  if (!fs.existsSync(folder)) return null;
  if (!fs.realpathSync(folder).startsWith(fs.realpathSync(packDir) + path.sep)) throw new Error(`${folder}: audio outside pack`);
  const index = JSON.parse(fs.readFileSync(path.join(folder, "words.json"), "utf8"));
  const recordings = new Map();
  const entries = index.voice ? index.words : index;
  for (const [word, value] of Object.entries(entries)) {
    const item = index.voice ? { ...index.voice, file: value } : value;
    const where = `${packId}/audio: ${word}`;
    if (!/^[a-z]+(?:['-][a-z]+)*$/.test(word)) {
      throw new Error(`${where}: invalid word or audio filename`);
    }
    for (const field of ["speaker", "attribution", "license", "source", "licenseUrl"]) {
      if (typeof item[field] !== "string" || !item[field].trim()) throw new Error(`${where}: missing ${field}`);
    }
    for (const url of [item.source, item.licenseUrl]) {
      if (new URL(url).protocol !== "https:") throw new Error(`${where}: expected HTTPS credit link`);
    }
    const src = recordingSource(folder, packId, item.file, base, media);
    const { speaker, attribution, source, license, licenseUrl, changes } = item;
    recordings.set(word, { src, speaker, attribution, source, license, licenseUrl, ...(changes && { changes }) });
  }
  const targetsFile = path.join(folder, "targets.json");
  const targets = fs.existsSync(targetsFile) ? JSON.parse(fs.readFileSync(targetsFile, "utf8")) : null;
  if (targets) {
    for (const [key, word] of Object.entries(targets)) {
      if (!/^[a-z0-9-]+(?:\/[a-z0-9-]+){0,2}$/.test(key) || !fs.existsSync(path.join(packDir, "tasks", key + ".yaml")) || !recordings.has(word)) {
        throw new Error(`${packId}/audio: invalid pronunciation target ${key}: ${word}`);
      }
    }
  }
  const phraseFor = readPhrases(folder, packId, recordings, base, media);
  const lessonAudio = (cards) => {
    const words = new Map();
    for (const card of cards) {
      const present = new Set();
      for (const line of cardText(card)) {
        for (const [spelling] of line.matchAll(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)) {
          const key = spelling.toLowerCase().replaceAll("’", "'");
          if (!recordings.has(key)) throw new Error(`${card.id}: missing pronunciation for ${spelling}`);
          present.add(key);
          if (!words.has(key)) words.set(key, { word: spelling, ...recordings.get(key) });
        }
      }
      if (phraseFor && card.id.startsWith(packId + "/")) phraseFor(card);
      if (targets && card.kind === "question" && card.id.startsWith(packId + "/")) {
        const focus = targets[card.id.slice(packId.length + 1)];
        if (!present.has(focus)) throw new Error(`${card.id}: expected a recorded focus word from this question`);
        card.focusWord = focus;
      }
    }
    return [...words.values()];
  };
  return { lessonAudio, voice: index.voice };
}
