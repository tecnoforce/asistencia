import 'dotenv/config';
import { Prisma, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const limite = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const resultado = await prisma.importacion.updateMany({
    where: { estado: 'SIMULADA', createdAt: { lt: limite } },
    data: { estado: 'CANCELADA', filasJson: Prisma.JsonNull },
  });
  console.log(`Simulaciones canceladas por expiración: ${resultado.count}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
