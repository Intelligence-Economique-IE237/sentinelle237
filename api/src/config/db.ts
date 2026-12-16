import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
// @ts-ignore
import dotenv from "dotenv";

dotenv.config();

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL as string });

// Le texte intégral des documents (jusqu'à 100 000 caractères) n'est jamais renvoyé par défaut :
// les listes d'articles restent légères. Le demander explicitement avec `select: { texte: true }`.
export const db = new PrismaClient({ adapter, omit: { article: { texte: true } } });

export async function connectToDB() {
    try {
        await db.$connect();
        console.log("[database]: connected!");
    } catch (err) {
        console.log("[database]: connection error: ", err);
        await db.$disconnect();
    }
}