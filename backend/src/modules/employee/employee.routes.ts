import { Router } from "express";
import { inviteEmployee, listEmployees, changeEmployeeRole } from "./employee.controller.js";
import authorize from "../../middlewares/authorize.js";
import { Role } from "../auth/auth.types.js";

const router = Router();

router.post("/invite", authorize(Role.COMPANY_ADMIN), inviteEmployee);
router.get("/", authorize(Role.COMPANY_ADMIN), listEmployees);
router.patch("/:id/role", authorize(Role.COMPANY_ADMIN), changeEmployeeRole);

export default router;
