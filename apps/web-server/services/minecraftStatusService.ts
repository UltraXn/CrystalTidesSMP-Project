import util from 'minecraft-server-util';

export const getMinecraftAddress = () => ({
  host: process.env.MC_SERVER_HOST ?? 'localhost',
  port: Number.parseInt(process.env.MC_SERVER_PORT ?? '', 10) || 25565,
});

export const pingMinecraft = ({ host, port } = getMinecraftAddress()) =>
  util.status(host, port, { timeout: 3000, enableSRV: true });
