import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '../../../../..');

let workflow: string;
let compose: string;

beforeAll(() => {
  workflow = readFileSync(resolve(ROOT, '.github/workflows/deploy-oci.yml'), 'utf-8');
  compose = readFileSync(resolve(ROOT, 'deploy/oracle-cloud/web/compose.yml'), 'utf-8');
});

describe('deploy-oci.yml', () => {
  it('stays inert until enabled and only deploys from main', () => {
    expect(workflow).toContain("vars.OCI_DEPLOY_ENABLED == 'true'");
    expect(workflow).toContain("github.ref == 'refs/heads/main'");
  });

  it('builds natively for the arm64 VM', () => {
    expect(workflow).toContain('runs-on: ubuntu-24.04-arm');
    expect(workflow).toContain('platforms: linux/arm64');
  });

  it('deploys immutable SHA tags, never latest', () => {
    expect(workflow).toContain(':${{ github.sha }}');
    expect(workflow).not.toContain(':latest');
  });

  it('never interpolates secrets into shell scripts', () => {
    expect(workflow).toContain('SSH_KEY: ${{ secrets.OCI_SSH_KEY }}');
    expect(workflow).not.toMatch(/run:[^\n]*\$\{\{\s*secrets\./);
    expect(workflow).not.toMatch(/^\s+(printf|echo|ssh)[^\n]*\$\{\{\s*secrets\./m);
  });

  it('pins the VM host key', () => {
    expect(workflow).toContain('StrictHostKeyChecking=yes');
    expect(workflow).toContain('OCI_SSH_KNOWN_HOSTS');
  });

  it('serializes deployments', () => {
    expect(workflow).toContain('group: deploy-oci');
    expect(workflow).toContain('cancel-in-progress: false');
  });

  it('does not clone submodules', () => {
    expect(workflow).not.toMatch(/submodules:\s*(true|recursive)/);
  });
});

describe('deploy/oracle-cloud/web/compose.yml', () => {
  it('publishes no host ports (Caddy is the only ingress)', () => {
    expect(compose).not.toMatch(/^\s+ports:/m);
  });

  it('applies the project container standards to both services', () => {
    const count = (pattern: RegExp) => (compose.match(pattern) || []).length;
    expect(count(/restart: unless-stopped/g)).toBe(2);
    expect(count(/mem_limit:/g)).toBe(2);
    expect(count(/healthcheck:/g)).toBe(2);
    expect(count(/max-size: '10m'/g)).toBe(2);
    expect(count(/stop_grace_period: 30s/g)).toBe(2);
    expect(count(/read_only: true/g)).toBe(2);
  });

  it('requires explicit image tags', () => {
    expect(compose).toContain('crystaltides-api:${API_TAG:?');
    expect(compose).toContain('crystaltides-web:${WEB_TAG:?');
  });
});
