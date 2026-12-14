// Configuração do ESLint.
// O jogo usa scripts clássicos com variáveis globais partilhadas, por isso NÃO ativamos `no-undef`
// (daria milhares de falsos alarmes). Só apanhamos erros reais e práticas perigosas.
export default [
  { ignores: ['js/vendor/**'] },
  {
    files: ['js/**/*.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'script' },
    rules: {
      'no-dupe-keys': 'error',
      'no-dupe-args': 'error',
      'no-unreachable': 'error',
      'no-self-assign': 'error',
      'no-unsafe-finally': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-empty': ['warn', { allowEmptyCatch: false }], // catch {} vazio esconde erros (ver relatório A6)
      'no-redeclare': 'warn',
    },
  },
  {
    // Ficheiros 3D usam `import` de módulos ES
    files: ['js/arredores3d.js','js/entrada3d.js','js/fachada3d.js','js/glb.js','js/modelos3d.js','js/mundo3d.js','js/transito3d.js','js/tycoon.js','js/viagem3d.js','js/jetski.js','js/kart.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module' },
  },
];
