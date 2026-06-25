import { Router } from "express";
import { login, logout, me, refresh, register, verifyEmail } from "./auth.controller.js";
import authenticate from "../../middlewares/authenticate.js";

const router = Router();

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Register a new tenant and super admin
 *     tags:
 *       - Auth
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               tenantName:
 *                 type: string
 *               tenantSlug:
 *                 type: string
 *               name:
 *                 type: string
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       201:
 *         description: Created
 *       400:
 *         description: Validation failed
 */
router.post("/register", register);
router.post("/login", login);
router.post("/verify-email", verifyEmail);
router.post("/refresh", refresh);
router.post("/logout", authenticate, logout);
router.get("/me", authenticate, me);

export default router;
