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

        return {
            // Sans les photos (data URL) : la liste de l'admin reste légère
            users: users.map((u) => ({ ...this.sanitize(u), avatar: u.avatar ? true : null })),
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
