import { describe, expect } from 'vitest';
import { test, fc } from '@fast-check/vitest';
import { slugify } from '../../utils/slugify';

describe('🔤 Slugify Property-Based Fuzzing', () => {
  // Property 1: Slug purity invariant
  test.prop([fc.string({ maxLength: 200 })])(
    'slugify produces exclusively lowercase alphanumeric and underscore characters, or empty string',
    (input: string) => {
      const slug = slugify(input);
      expect(typeof slug).toBe('string');
      expect(/^[a-z0-9_]*$/.test(slug)).toBe(true);
    },
  );

  // Property 2: No leading or trailing underscores
  test.prop([fc.string({ maxLength: 200 })])(
    'slugify never has leading or trailing underscores',
    (input: string) => {
      const slug = slugify(input);
      if (slug.length > 0) {
        expect(slug.startsWith('_')).toBe(false);
        expect(slug.endsWith('_')).toBe(false);
      }
    },
  );

  // Property 3: Idempotency invariant
  test.prop([fc.string({ maxLength: 200 })])(
    'slugify is idempotent: slugify(slugify(x)) === slugify(x)',
    (input: string) => {
      const firstPass = slugify(input);
      const secondPass = slugify(firstPass);
      expect(secondPass).toBe(firstPass);
    },
  );

  // Property 4: Unicode and extreme symbols resistance
  test.prop([fc.string({ maxLength: 100, unit: 'grapheme' })])(
    'slugify handles chaotic full Unicode strings without ever throwing an exception',
    (unicodeInput: string) => {
      expect(() => slugify(unicodeInput)).not.toThrow();
    },
  );
});
