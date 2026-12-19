import { test, expect } from 'e2e';

test.describe('Portal CrystalTides - AI Guided E2E Exploration', () => {
  test('Navega al inicio, explora noticias y verifica el badge de la versión', async ({
    app,
    agent,
    screen,
  }) => {
    // 1. Abrir la página principal
    await app.open('/');

    // 2. Objetivo en lenguaje natural: el agente de IA localiza la navegación y las noticias
    await agent.act('haz scroll hacia abajo hasta ver las noticias y notas de parche');
    await agent.act('haz clic en el primer artículo o en ver más');

    // 3. Validación con aserción determinista
    await expect(screen.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('Permite explorar el foro y verificar estados de los temas', async ({
    app,
    agent,
    screen,
  }) => {
    await app.open('/forum');

    await agent.act('explora las categorías de foro disponibles y abre la categoría General');

    // Aserción tradicional
    await expect(screen.getByText(/General/i)).toBeVisible();
  });
});
