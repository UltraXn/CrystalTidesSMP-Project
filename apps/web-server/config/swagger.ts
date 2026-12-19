import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'CrystalTides SMP API',
      version: '1.0.0',
      description:
        'API oficial para la gestión del sitio web, panel de administración y servicios de juego de CrystalTides SMP.',
      contact: {
        name: 'Soporte CrystalTides',
        url: 'https://crystaltidessmp.net/support',
      },
    },
    servers: [
      {
        url: 'http://localhost:3001/api',
        description: 'Servidor de Desarrollo',
      },
      {
        url: 'https://api.crystaltidessmp.net/api',
        description: 'Servidor de Producción',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  // Archivos donde buscar anotaciones @swagger
  apis: ['./routes/*.ts', './routes/*.js'],
};

let cachedSpec: object | null = null;
export function getSwaggerSpec(): object {
  if (!cachedSpec) {
    cachedSpec = swaggerJsdoc(options);
  }
  return cachedSpec;
}

export const swaggerSpec = new Proxy({} as object, {
  get(_target, prop) {
    return (getSwaggerSpec() as Record<string, unknown>)[prop as string];
  },
});
