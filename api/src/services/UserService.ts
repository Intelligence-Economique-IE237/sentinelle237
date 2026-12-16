import type { Prisma, User } from "@prisma/client";
import bcrypt from "bcrypt";
import UserRepository from "../repositories/UserRepository";
import { HttpException } from "../utils/HttpExceptions";
import sharp from "sharp";
import type {
    UpdateProfileInput,
    UpdateUserByAdminInput,
    ListUsersQuery,
    UpdateOnboardingInput,
} from "../validations/UserValidations";

const userRepository = new UserRepository();

export default class UserService {
    private readonly userRepository: UserRepository;
    constructor() {
        this.userRepository = userRepository;
    }

    sanitize(user: User) {
        const { password, totp_secret, token_verification, ...safeUser } = user;
        return safeUser;
    }

    async getAll(query: ListUsersQuery) {
        const { page, limit, role, offre, activated, verified, search } = query;
        const skip = (page - 1) * limit;

        const where: Prisma.UserWhereInput = {};
        if (role) where.role = role;
        if (offre) where.offre = offre;
        if (typeof activated === "boolean") where.activated = activated;
        if (typeof verified === "boolean") where.verified = verified;
        if (search) {
            where.OR = [
                { pseudo: { contains: search, mode: "insensitive" } },
                { mail: { contains: search, mode: "insensitive" } },
            ];
        }

        const { users, total } = await this.userRepository.getAll({ skip, take: limit, where });

        // Photos réduites à 96 px pour la liste de l'admin (≈ 3 Ko chacune au lieu de 20 Ko)
        const vignettes = await Promise.all(users.map((u) => this.vignette(u.id_user, u.avatar)));
        return {
            users: users.map((u, i) => ({ ...this.sanitize(u), avatar: vignettes[i] })),
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.max(Math.ceil(total / limit), 1),
            },
        };
    }

    async getById(id_user: string) {
        const user = await this.userRepository.getById(id_user);
        if (!user) throw new HttpException(404, "Utilisateur introuvable");
        return user;
    }

    async getByKey(key: keyof Prisma.UserWhereInput, value: Prisma.UserWhereInput[typeof key]) {
        return await this.userRepository.getByKey(key, value);
    }

    async create(data: Prisma.UserCreateInput) {
        const hashedPassword = await bcrypt.hash(data.password as string, 10);
        return await this.userRepository.create({ ...data, password: hashedPassword });
    }

    async updateProfile(id_user: string, data: UpdateProfileInput) {
        const user = await this.getById(id_user);
        const updateData: Prisma.UserUpdateInput = {};

        if (data.pseudo && data.pseudo !== user.pseudo) {
            const pris = await this.userRepository.getByKey("pseudo", data.pseudo);
            if (pris && pris.id_user !== id_user) throw new HttpException(409, "Ce nom est déjà utilisé.");
            updateData.pseudo = data.pseudo;
        }
        if (data.pays) updateData.pays = data.pays;
        if (data.ville) updateData.ville = data.ville;
        if (data.region !== undefined) updateData.region = data.region || null;
        if (data.fonction !== undefined) updateData.fonction = data.fonction || null;
        if (data.organisation !== undefined) updateData.organisation = data.organisation || null;
        if (data.police_titres) updateData.police_titres = data.police_titres;
        if (data.police_texte) updateData.police_texte = data.police_texte;

        if (data.newPassword) {
            const isMatch = await bcrypt.compare(data.currentPassword as string, user.password);
            if (!isMatch) throw new HttpException(400, "Mot de passe actuel incorrect");
            updateData.password = await bcrypt.hash(data.newPassword, 10);
        }

        return await this.userRepository.update(id_user, updateData);
    }

    async updateOnboarding(id_user: string, data: UpdateOnboardingInput) {
        await this.getById(id_user);
        const update: Prisma.UserUpdateInput = {};
        if (data.onboarding !== undefined) update.onboarding_termine_at = data.onboarding ? new Date() : null;
        if (data.tutoriel !== undefined) update.tutoriel_termine_at = data.tutoriel ? new Date() : null;
        return await this.userRepository.update(id_user, update);
    }

    async updateByAdmin(id_user: string, data: UpdateUserByAdminInput) {
        await this.getById(id_user);
        const update: Prisma.UserUpdateInput = { ...data };
        // Vérification manuelle par un admin : le lien de vérification en attente devient inutile.
        if (data.verified === true) {
            update.token_verification = null;
            update.token_expiration = null;
        }
        return await this.userRepository.update(id_user, update);
    }

    async updateRaw(id_user: string, data: Prisma.UserUpdateInput) {
        await this.getById(id_user);
        return await this.userRepository.update(id_user, data);
    }

    async delete(id_user: string) {
        await this.getById(id_user);
        await this.userRepository.delete(id_user);
    }

    /**
     * Photo de profil : recadrée au carré, 384 × 384 px, WebP qualité 80 (≈ 15 à 30 Ko).
     * Les métadonnées (EXIF, localisation) ne sont pas recopiées ; l'orientation est appliquée.
     */
    /** Vignettes de photo de profil, gardées en mémoire (clé : utilisateur + taille de la photo). */
    private static vignettes = new Map<string, string>();

    private async vignette(id_user: string, avatar: string | null): Promise<string | null> {
        if (!avatar?.startsWith("data:image/")) return null;
        const cle = `${id_user}:${avatar.length}:${avatar.slice(-24)}`;
        const connue = UserService.vignettes.get(cle);
        if (connue) return connue;
        try {
            const buf = Buffer.from(avatar.slice(avatar.indexOf(",") + 1), "base64");
            const petite = await sharp(buf).resize(96, 96, { fit: "cover" }).webp({ quality: 78 }).toBuffer();
            const url = `data:image/webp;base64,${petite.toString("base64")}`;
            if (UserService.vignettes.size > 2000) UserService.vignettes.clear();
            UserService.vignettes.set(cle, url);
            return url;
        } catch {
            return null;
        }
    }

    async setAvatar(id_user: string, buffer: Buffer) {
        await this.getById(id_user);
        let webp: Buffer;
        try {
            webp = await sharp(buffer, { failOn: "error", limitInputPixels: 50_000_000 })
                .rotate()
                .resize(384, 384, { fit: "cover", position: "attention" })
                .webp({ quality: 80, effort: 5, smartSubsample: true })
                .toBuffer();
        } catch {
            throw new HttpException(400, "Cette image n’a pas pu être lue. Essaie avec une photo JPG ou PNG.");
        }
        const avatar = `data:image/webp;base64,${webp.toString("base64")}`;
        return await this.userRepository.update(id_user, { avatar });
    }

    async deleteAvatar(id_user: string) {
        await this.getById(id_user);
        return await this.userRepository.update(id_user, { avatar: null });
    }
}
