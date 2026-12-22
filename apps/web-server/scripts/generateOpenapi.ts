import fs from 'node:fs';
import path from 'node:path';
import * as prettier from 'prettier';
import { buildOpenApiDocument } from '../config/swagger.js';

// Run from apps/web-server: swagger-jsdoc resolves ./routes from the working directory.
const target = path.resolve('../../docs/api/openapi.json');
const json = await prettier.format(JSON.stringify(buildOpenApiDocument()), {
  ...(await prettier.resolveConfig(target)),
  plugins: [],
  parser: 'json',
});
fs.writeFileSync(target, json);
console.log(`Wrote ${target}`);
