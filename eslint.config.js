/**
 * ESLint v10 Flat Configuration
 * @see https://eslint.org/docs/latest/use/configure/migration-guide
 */

module.exports = [
  // Global ignores
  {
    ignores: [
      'node_modules/**',
      'public/**',
      'data/**',
      '*.min.js',
      'coverage/**',
    ],
  },

  // Base configuration for all JS files
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
      globals: {
        // Node.js globals
        require: 'readonly',
        module: 'readonly',
        exports: 'readonly',
        process: 'readonly',
        console: 'readonly',
        __dirname: 'readonly',
        __filename: 'readonly',
        Buffer: 'readonly',
        setTimeout: 'readonly',
        setInterval: 'readonly',
        clearTimeout: 'readonly',
        clearInterval: 'readonly',
        // Browser globals (for frontend code)
        window: 'readonly',
        document: 'readonly',
        navigator: 'readonly',
        localStorage: 'readonly',
        fetch: 'readonly',
      },
    },
    rules: {
      // === Style ===
      indent: ['error', 2, { SwitchCase: 1 }],
      quotes: ['error', 'single', { avoidEscape: true }],
      semi: ['error', 'always'],
      'linebreak-style': 'off', // Cross-platform compatibility

      // === Best Practices ===
      eqeqeq: ['warn', 'always'],
      curly: ['warn', 'all'],
      'no-var': 'warn',
      'prefer-const': 'warn',
      'no-trailing-spaces': 'warn',
      'eol-last': 'warn',
      'space-in-parens': ['warn', 'never'],
      'space-before-blocks': 'warn',
      'key-spacing': 'warn',
      'comma-spacing': 'warn',
      'keyword-spacing': 'warn',
      'space-infix-ops': 'warn',
      'no-multi-spaces': 'warn',
      'no-multiple-empty-lines': ['warn', { max: 2, maxEOF: 1 }],

      // === Possible Errors ===
      'no-unreachable': 'warn',
      'no-constant-condition': ['warn', { checkLoops: false }],
      'no-empty': 'warn',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],

      // === Async/Await ===
      'require-await': 'off', // Allow async functions without await for consistency
      'no-return-await': 'off', // Allow explicit return await for error handling

      // === Other ===
      'no-console': 'off', // Allow console for logging
    },
  },

  // Test files configuration
  {
    files: ['**/*.test.js', '**/*.spec.js'],
    languageOptions: {
      globals: {
        describe: 'readonly',
        it: 'readonly',
        test: 'readonly',
        expect: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        before: 'readonly',
        after: 'readonly',
        assert: 'readonly',
      },
    },
    rules: {
      // Relax some rules for tests
      'no-unused-vars': 'off', // Allow unused vars in tests (e.g., for future use)
      'no-console': 'off', // Allow console.log in tests
    },
  },
];
