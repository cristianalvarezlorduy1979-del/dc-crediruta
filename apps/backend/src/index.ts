import 'dotenv/config';
import { createApp } from './app';
import { ensureBootstrapData } from './services/bootstrap';

const PORT = Number(process.env.PORT || 4000);
const app = createApp();

ensureBootstrapData()
  .catch((err) => {
    console.error('Error en bootstrap inicial:', err);
  })
  .finally(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`CrediRuta API escuchando en http://localhost:${PORT}`);
    });
  });
