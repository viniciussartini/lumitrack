import { Router } from "express"
import type { RequestHandler } from "express"
import type { PrismaClient } from "@/generated/prisma/client.js"
import { env } from "@/config/env.js"
import { AuthRepository } from "@/modules/auth/auth.repository.js"
import { ReauthenticationService } from "@/modules/auth/reauthentication.service.js"
import {
    EmailChangeService,
    type SendEmailChangeConfirmationFn,
    type SendEmailChangedNoticeFn,
} from "@/modules/auth/email-change.service.js"
import { UserController } from "@/modules/user/user.controller.js"
import { UserRepository } from "@/modules/user/user.repository.js"
import { UserService } from "@/modules/user/user.service.js"
import type { AuditService } from "@/shared/audit/audit.service.js"

export function userRoutes(
    authenticate: RequestHandler,
    prismaClient: PrismaClient,
    sendEmailChangeConfirmation: SendEmailChangeConfirmationFn,
    sendEmailChangedNotice: SendEmailChangedNoticeFn,
    auditService: AuditService,
    passwordCheckRateLimiter: RequestHandler,
): Router {
    const router = Router()

    // EmailChangeService próprio deste router — cada composition root monta
    // o que precisa, mesmo padrão já usado por auth.routes.ts para
    // UserRepository/UserService.
    const authRepository = new AuthRepository(prismaClient)
    const emailChangeService = new EmailChangeService(
        authRepository,
        sendEmailChangeConfirmation,
        sendEmailChangedNotice,
    )
    const userRepository = new UserRepository(prismaClient)
    const reauthentication = new ReauthenticationService(authRepository)
    const userService = new UserService(
        userRepository,
        env.REGISTRATION_ENABLED,
        (params) => emailChangeService.requestChange(params),
        (userId, proof) => reauthentication.confirm(userId, proof),
    )
    const userController = new UserController(userService, auditService)

    // Só a troca de e-mail confere a senha no PUT; as demais edições não
    // gastam a cota.
    const limitWhenPasswordSent: RequestHandler = (req, res, next) => {
        const body = req.body as { currentPassword?: unknown } | undefined
        if (body?.currentPassword === undefined) return next()
        passwordCheckRateLimiter(req, res, next)
    }

    // Rotas públicas
    // Cadastro de novo usuário — não exige autenticação.
    router.post("/", (req, res, next) => userController.create(req, res, next))

    // Rotas protegidas
    // O middleware `authenticate` é aplicado individualmente em cada rota protegida.
    router.get("/:id", authenticate, (req, res, next) => userController.findById(req, res, next))
    router.put("/:id", authenticate, limitWhenPasswordSent, (req, res, next) =>
        userController.update(req, res, next),
    )
    router.delete("/:id", authenticate, passwordCheckRateLimiter, (req, res, next) =>
        userController.delete(req, res, next),
    )

    return router
}
