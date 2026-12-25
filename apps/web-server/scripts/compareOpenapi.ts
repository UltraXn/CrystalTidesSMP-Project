import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

type Json = Record<string, unknown>;

const METHODS = new Set(['get', 'post', 'put', 'patch', 'delete']);

const asObject = (value: unknown): Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : {};
const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function resolveRef(document: Json, value: unknown): Json {
  const node = asObject(value);
  if (typeof node.$ref !== 'string') return node;
  return node.$ref
    .replace(/^#\//, '')
    .split('/')
    .reduce<Json>((current, key) => asObject(current[key]), document);
}

const alternatives = (schema: Json): unknown[] => [
  ...asList(schema.anyOf),
  ...asList(schema.oneOf),
  ...asList(schema.allOf),
];

/** Paths of every field (`data[].id`), or only of the ones that must be sent. */
function collectFields(
  document: Json,
  rawSchema: unknown,
  onlyRequired: boolean,
  prefix = '',
  seen: readonly Json[] = [],
): Set<string> {
  const schema = resolveRef(document, rawSchema);
  if (seen.includes(schema)) return new Set();
  const visited = [...seen, schema];
  const nested = (child: unknown, path: string) =>
    collectFields(document, child, onlyRequired, path, visited);

  const fields = new Set<string>();
  const required = asList(schema.required);
  for (const [name, child] of Object.entries(asObject(schema.properties))) {
    if (onlyRequired && !required.includes(name)) continue;
    const path = prefix ? `${prefix}.${name}` : name;
    fields.add(path);
    nested(child, path).forEach((field) => fields.add(field));
  }
  if (schema.items) nested(schema.items, `${prefix}[]`).forEach((field) => fields.add(field));
  for (const option of alternatives(schema)) {
    nested(option, prefix).forEach((field) => fields.add(field));
  }
  return fields;
}

const contentFields = (document: Json, holder: unknown, onlyRequired: boolean): Set<string> => {
  const fields = new Set<string>();
  for (const media of Object.values(asObject(resolveRef(document, holder).content))) {
    collectFields(document, asObject(media).schema, onlyRequired).forEach((f) => fields.add(f));
  }
  return fields;
};

function requiredInputs(document: Json, operation: Json): Set<string> {
  const inputs = contentFields(document, operation.requestBody, true);
  for (const raw of asList(operation.parameters)) {
    const parameter = resolveRef(document, raw);
    if (parameter.required === true) {
      inputs.add(`${String(parameter.in)} parameter ${String(parameter.name)}`);
    }
  }
  return inputs;
}

function listOperations(document: Json): Map<string, Json> {
  const operations = new Map<string, Json>();
  for (const [path, item] of Object.entries(asObject(document.paths))) {
    for (const [method, operation] of Object.entries(asObject(item))) {
      if (METHODS.has(method)) {
        operations.set(`${method.toUpperCase()} ${path}`, asObject(operation));
      }
    }
  }
  return operations;
}

function compareResponses(base: Json, next: Json, before: Json, after: Json): string[] {
  const changes: string[] = [];
  const nextResponses = asObject(after.responses);
  for (const [status, response] of Object.entries(asObject(before.responses))) {
    if (!(status in nextResponses)) {
      changes.push(`response ${status} was removed`);
      continue;
    }
    const remaining = contentFields(next, nextResponses[status], false);
    for (const field of contentFields(base, response, false)) {
      if (!remaining.has(field)) changes.push(`response ${status} lost the field ${field}`);
    }
  }
  return changes;
}

/** Changes that can break a client written against `base`. */
export function findBreakingChanges(base: Json, next: Json): string[] {
  const nextOperations = listOperations(next);
  const changes: string[] = [];
  for (const [name, before] of listOperations(base)) {
    const after = nextOperations.get(name);
    if (!after) {
      changes.push(`${name}: the operation was removed`);
      continue;
    }
    const alreadyRequired = requiredInputs(base, before);
    const newlyRequired = [...requiredInputs(next, after)].filter((f) => !alreadyRequired.has(f));
    changes.push(
      ...compareResponses(base, next, before, after).map((change) => `${name}: ${change}`),
      ...newlyRequired.map((field) => `${name}: ${field} is now required`),
    );
  }
  return changes;
}

const readDocument = (file: string): Json => asObject(JSON.parse(fs.readFileSync(file, 'utf8')));

/** Only warns: whether an incompatible change may be merged is decided in the review. */
function main([basePath, nextPath]: string[]): void {
  if (!basePath || !nextPath) {
    console.error('Usage: compareOpenapi <base.json> <next.json>');
    process.exitCode = 2;
    return;
  }
  if (!fs.existsSync(basePath) || fs.statSync(basePath).size === 0) {
    console.log('The base branch has no OpenAPI document yet: nothing to compare.');
    return;
  }
  const changes = findBreakingChanges(readDocument(basePath), readDocument(nextPath));
  changes.forEach((change) => console.log(`::warning title=Incompatible API change::${change}`));
  if (changes.length === 0) console.log('No incompatible API changes.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2));
}
