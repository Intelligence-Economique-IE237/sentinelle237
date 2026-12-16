import type { Request, Response, NextFunction } from "express";
import { CustomError } from "../utils/HttpExceptions";
import { Prisma } from "@prisma/client";

const ErrorFactory = (err: Error, res: Response) => {
    if (err instanceof CustomError) {
        const { statusCode, stack, isLogging, errors } = err;
        if (isLogging) console.log(JSON.stringify({ statusCode, errors, stack }, null, 2));
        return res.status(statusCode).send({ errors });
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
        console.log(JSON.stringify(err, null, 2));
        if (err.code === "P2002") {
            return res.status(409).send({ errors: ["Cette valeur existe déjà (pseudo ou email pris)."] });
        }
        // Table ou colonne absente : la base n'a pas reçu la dernière migration
        if (err.code === "P2021" || err.code === "P2022") {
            console.error(`[base] ${err.code} : ${err.message.split("\n").filter(Boolean).slice(-1)[0]}`);
            return res.status(503).send({ errors: ["La base de données n’est pas à jour : lance « npx prisma migrate deploy » sur le serveur."] });
        }
        return res.status(400).send({ errors: ["Requête refusée par la base de données."] });
    }
    return null;
};

const ErrorHandler = (err: Error, _req: Request, res: Response, _next: NextFunction) => {
    const handledError = ErrorFactory(err, res);
    if (!handledError) {
        console.error("Unhandled error:", err);
        return res.status(500).send({ errors: ["Erreur interne du serveur. Le détail est dans les journaux de l’API."] });
    }
};

export default ErrorHandler;