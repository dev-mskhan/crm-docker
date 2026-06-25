import { Router } from "express";
import { listUsers, getUserById, updateUser, deleteUser } from "./user.controller.js";
import authorize from "../../middlewares/authorize.js";
import { Role } from "../auth/auth.types.js";

const router = Router();

router.get("/", authorize(Role.SUPER_ADMIN, Role.COMPANY_ADMIN), listUsers);
router.get("/:id", authorize(Role.SUPER_ADMIN, Role.COMPANY_ADMIN), getUserById);
router.patch("/:id", authorize(Role.SUPER_ADMIN, Role.COMPANY_ADMIN), updateUser);
router.delete("/:id", authorize(Role.SUPER_ADMIN, Role.COMPANY_ADMIN), deleteUser);

export default router;
