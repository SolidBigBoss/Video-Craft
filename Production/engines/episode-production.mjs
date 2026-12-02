import {constants, copyFileSync, mkdirSync, realpathSync, statSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {assert, checkedAsset, readJson, sha256, validateScene} from '../contracts/scene-timeline.mjs';
import {buildTimeline} from '../orchestrator/editorial-timeline.mjs';
import {containedFile} from './limited-animation/contract.mjs';
import {validateMotion} from './adapters/controlled-motion.mjs';
import {media} from './adapters/render-batch-014.mjs';
import {renderControlledEpisode, validateAudioMaster} from './adapters/render-batch-016.mjs';
import {renderStatic, validateStatic} from './adapters/static-ffmpeg.mjs';

const digest = /^[a-f0-9]{64}$/u;
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const localePattern = /^[a-z]{2,3}(?:-[A-Z]{2})?$/u;
const motionRoles = ['motion', 'audioMaster', 'audioReceipt'];
const bundleNames = {motion: 'motion-plan.json', audioMaster: 'audio-master.mp4', audioReceipt: 'audio-receipt.json'};

function fields(value, expected, label) {
  assert(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === expected.length &&
    expected.every(key => Object.hasOwn(value, key)), 'Invalid ' + label + ' fields');
}

function pinned(root, reference) {
  fields(reference, ['path', 'sha256'], 'file reference');
  assert(typeof reference.sha256 === 'string' && digest.test(reference.sha256), 'Invalid SHA-256');
  const path = containedFile(root, reference.path);
  assert(sha256(path) === reference.sha256, 'SHA-256 mismatch: ' + reference.path);
  return path;
}

function copyPinned(source, target, expected) {
  mkdirSync(dirname(target), {recursive: true});
  copyFileSync(source, target, constants.COPYFILE_EXCL);
  assert(sha256(target) === expected, 'Input changed during copy');
}

function writeJson(path, value) {
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n', {flag: 'wx'});
}

function prepareVariant(config, variant, root) {
  fields(variant, ['locale', 'source', 'renderer', 'inputs'], 'variant');
  const {locale, source, renderer, inputs} = variant;
  assert(typeof locale === 'string' && localePattern.test(locale), 'Invalid locale');
  assert(['editorial', 'frozen'].includes(source) &&
    (renderer === 'static' || (renderer === 'controlled' && source === 'frozen')),
  'Unsupported source or renderer');
  const roles = renderer === 'controlled' ? ['timeline', ...motionRoles] : ['timeline'];
  fields(inputs, roles, 'inputs');
  const files = Object.fromEntries(roles.map(role => [role, pinned(root, inputs[role])]));
  const document = readJson(files.timeline);
  assert(document?.project === config.project && document.episode === config.episode &&
    document.version === config.episodeVersion && document.locale === locale, 'Timeline identity mismatch');
  const sourceRoot = dirname(files.timeline);
  const timeline = source === 'editorial' ? buildTimeline(document, sourceRoot) : document;
  validateStatic(timeline, sourceRoot);
  const assets = new Map(timeline.assets.map(asset => [asset.path, {
    source: checkedAsset(sourceRoot, asset), sha256: asset.sha256,
  }]));
  if (renderer === 'controlled') {
    validateMotion(readJson(files.motion), timeline, inputs.timeline.sha256);
    validateAudioMaster(timeline, inputs.timeline.sha256, inputs.audioMaster.sha256, readJson(files.audioReceipt));
  }
  return {locale, source, renderer, timeline, assets, files, inputs};
}

function stageGraph({locale, source, renderer}, timeline, hash) {
  const stages = [];
  const stage = (id, dependencies, names, status = 'complete', details = {}) => {
    const outputs = names.map(name => {
      const path = locale + '/' + name;
      return {path, sha256: hash(path)};
    });
    stages.push({id, dependencies, status, outputs, ...details});
  };
  const editorial = source === 'editorial' ? ['editorial.json'] : [];
  stage('timeline', ['project-config'], [...new Set(timeline.assets.map(asset => asset.path)),
    'timeline.json', ...editorial], 'complete', {timelineStatus: timeline.status});
  const dependencies = ['timeline', 'tools'];
  const controlled = renderer === 'controlled';
  if (controlled) {
    stage('motion', ['project-config', 'timeline'], [bundleNames.motion]);
    stage('audio', ['project-config', 'timeline'], [bundleNames.audioMaster, bundleNames.audioReceipt]);
    dependencies.push('motion', 'audio');
  }
  stage('render', dependencies, ['episode.mp4'], 'candidate', {renderer});
  stage('technical-qa', ['render', 'tools'], controlled ?
    ['episode.mp4.qa.json', 'episode.mp4.framehash', 'episode.mp4.sheet.png'] : ['decode.json']);
  stage('independent-qa', ['render', 'technical-qa'], [], 'pending');
  return stages;
}

function runVariant(variant, destination, options) {
  const {locale, source, renderer, timeline, assets, files, inputs} = variant;
  const path = name => join(destination, locale, name);

  for (const [name, file] of assets) copyPinned(file.source, path(name), file.sha256);
  if (source === 'editorial') {
    copyPinned(files.timeline, path('editorial.json'), inputs.timeline.sha256);
    writeJson(path('timeline.json'), timeline);
  } else {
    copyPinned(files.timeline, path('timeline.json'), inputs.timeline.sha256);
  }
  validateScene(readJson(path('timeline.json')), path(''));

  const output = path('episode.mp4');
  if (renderer === 'controlled') {
    for (const role of motionRoles) copyPinned(files[role], path(bundleNames[role]), inputs[role].sha256);
    renderControlledEpisode({timeline: path('timeline.json'), output, planPath: path(bundleNames.motion),
      master: path(bundleNames.audioMaster), receipt: path(bundleNames.audioReceipt), options});
  } else {
    const receipt = renderStatic(timeline, path(''), {...options, output});
    media(options.ffmpeg, ['-v', 'error', '-xerror', '-nostdin', '-protocol_whitelist', 'file',
      '-i', output, '-map', '0:v:0', ...(timeline.audio.length ? ['-map', '0:a:0'] : []), '-f', 'null', '-']);
    writeJson(path('decode.json'), {...receipt, full_decode: true, review: 'pending'});
  }
  const stages = stageGraph(variant, timeline, name => sha256(join(destination, name)));
  return {locale, frames: timeline.duration_frames, stages};
}

export function verifyProduction(directory) {
  const root = realpathSync(directory);
  const path = containedFile(root, 'manifest.json');
  const manifest = readJson(path);
  assert(manifest?.schemaVersion === 1 && manifest.status === 'candidate' &&
    Array.isArray(manifest.variants) && manifest.variants.length > 0, 'Invalid production manifest');
  const config = readJson(pinned(root, manifest.config));
  assert(manifest.config.path === 'project.json' && config.schemaVersion === 1 &&
    ['project', 'episode', 'episodeVersion'].every(key => manifest[key] === config[key]) &&
    Array.isArray(config.variants) && config.variants.length === manifest.variants.length &&
    new Set(config.variants.map(variant => variant.locale)).size === config.variants.length,
  'Manifest does not match project variants');
  fields(manifest.tools, ['ffmpeg', 'ffprobe', 'font'], 'manifest tools');
  assert(Object.values(manifest.tools).every(value => typeof value === 'string' && digest.test(value)),
    'Invalid tool SHA-256');
  for (const [index, variant] of config.variants.entries()) {
    const {locale, source, renderer, inputs} = variant;
    const recorded = manifest.variants[index];
    assert(typeof locale === 'string' && localePattern.test(locale) && locale === recorded?.locale &&
      ['frozen', 'editorial'].includes(source) && (renderer === 'static' ||
        (source === 'frozen' && renderer === 'controlled')), 'Invalid manifest variant');
    const file = name => containedFile(root, locale + '/' + name);
    const timelinePath = file('timeline.json');
    const timeline = readJson(timelinePath);
    validateScene(timeline, dirname(timelinePath));
    assert(timeline.project === config.project && timeline.episode === config.episode &&
      timeline.version === config.episodeVersion && timeline.locale === locale &&
      recorded.frames === timeline.duration_frames, 'Manifest timeline identity mismatch');
    const timelineInput = source === 'editorial' ? 'editorial.json' : 'timeline.json';
    pinned(root, {path: locale + '/' + timelineInput, sha256: inputs.timeline.sha256});
    if (source === 'editorial') {
      assert(isDeepStrictEqual(timeline, buildTimeline(readJson(file(timelineInput)), dirname(timelinePath))),
        'Timeline differs from editorial input');
    }
    if (renderer === 'controlled') {
      for (const role of motionRoles) pinned(root, {path: locale + '/' + bundleNames[role], sha256: inputs[role].sha256});
      validateMotion(readJson(file(bundleNames.motion)), timeline, inputs.timeline.sha256);
      validateAudioMaster(timeline, inputs.timeline.sha256, inputs.audioMaster.sha256, readJson(file(bundleNames.audioReceipt)));
    }
    const expected = stageGraph(variant, timeline, name => sha256(containedFile(root, name)));
    assert(isDeepStrictEqual(recorded.stages, expected), 'Manifest dependencies or output SHA-256 mismatch');
  }
  return {manifest, sha256: sha256(path)};
}

export function runProduction({configPath, inputRoot, destination, previous, options}) {
  const root = realpathSync(inputRoot);
  const configHash = sha256(configPath);
  const config = readJson(configPath);
  fields(config, ['schemaVersion', 'project', 'episode', 'episodeVersion', 'variants'], 'project');
  assert(config.schemaVersion === 1 && [config.project, config.episode].every(value =>
    typeof value === 'string' && slug.test(value)) && typeof config.episodeVersion === 'string' &&
    /^\d+\.\d+\.\d+$/u.test(config.episodeVersion) && Array.isArray(config.variants) &&
    config.variants.length > 0 && config.variants.length <= 32, 'Invalid project identity or version');
  const variants = config.variants.map(variant => prepareVariant(config, variant, root));
  assert(new Set(variants.map(variant => variant.locale)).size === variants.length, 'Duplicate variant locale');
  const prior = previous ? verifyProduction(previous) : null;
  if (prior) {
    assert(prior.manifest.project === config.project && prior.manifest.episode === config.episode,
      'Rerun requires the same project and episode');
  }
  const toolPaths = Object.fromEntries(['ffmpeg', 'ffprobe', 'font'].map(role => {
    const path = realpathSync(options[role]);
    assert(statSync(path).isFile(), 'Expected regular tool file: ' + role);
    return [role, path];
  }));
  const tools = Object.fromEntries(Object.entries(toolPaths).map(([role, path]) => [role, sha256(path)]));
  const output = resolve(destination);
  mkdirSync(output);
  copyPinned(configPath, join(output, 'project.json'), configHash);
  const manifest = {
    schemaVersion: 1, project: config.project, episode: config.episode, episodeVersion: config.episodeVersion,
    status: 'candidate', config: {path: 'project.json', sha256: configHash},
    previousManifestSha256: prior?.sha256 ?? null, tools,
    variants: variants.map(variant => runVariant(variant, output, toolPaths)),
  };
  assert(Object.entries(toolPaths).every(([role, path]) => sha256(path) === tools[role]),
    'Tool input changed during run');
  writeJson(join(output, 'manifest.json'), manifest);
  return manifest;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [command, ...args] = process.argv.slice(2);
    if (command === 'verify' && args.length === 1) {
      console.log(JSON.stringify({sha256: verifyProduction(args[0]).sha256}));
    } else {
      assert((command === 'run' && args.length === 6) || (command === 'rerun' && args.length === 7),
        'Usage: episode-production.mjs run CONFIG INPUT_ROOT NEW_DEST FFMPEG FFPROBE FONT | ' +
        'rerun CONFIG INPUT_ROOT NEW_DEST FFMPEG FFPROBE FONT PREVIOUS_DEST | verify DEST');
      const [configPath, inputRoot, destination, ffmpeg, ffprobe, font, previous] = args;
      const result = runProduction({configPath, inputRoot, destination, previous, options: {ffmpeg, ffprobe, font}});
      console.log(JSON.stringify({status: result.status, variants: result.variants.map(({locale, frames}) =>
        ({locale, frames, review: 'pending'}))}));
    }
  } catch (error) {
    console.error(String(error.message).slice(-1600));
    process.exitCode = 1;
  }
}
