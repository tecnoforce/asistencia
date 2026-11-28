import 'dotenv/config';
import { Prisma, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const limite = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const expiradas = await prisma.importacion.updateMany({
    where: { estado: 'SIMULADA', createdAt: { lt: limite } },
    data: { estado: 'CANCELADA', filasJson: Prisma.JsonNull },
  });
  const atascadas = await prisma.importacion.updateMany({
    where: { estado: 'APLICANDO', aplicadaEn: null, createdAt: { lt: new Date(Date.now() - 60 * 60 * 1000) } },
    data: { estado: 'CANCELADA' },
  });
  console.log(`Simulaciones canceladas por expiración: ${expiradas.count}`);
  console.log(`Aplicaciones atascadas canceladas: ${atascadas.count}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
