import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FlatCompat } from '@eslint/eslintrc';

const directorio = dirname(fileURLToPath(import.meta.url));
const compat = new FlatCompat({ baseDirectory: directorio });

const configuracion = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    ignores: [
      'node_modules/**',
      '.next/**',
      '.next-dev/**',
      'out/**',
      'build/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'backups/**',
      'next-env.d.ts',
      'prisma/migrations/**',
    ],
  },
];

export default configuracion;
