// Configuração do Vitest só para os scripts numerados de reprodução (npm run reproduzir).
// Rode a partir da raiz do projeto. Ambiente "node": não há interface gráfica; só o núcleo (rede, treino e simulação).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['scripts/**/*.test.ts'],
  },
});
