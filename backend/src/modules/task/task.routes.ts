import { Router } from "express";
import {
  listTasks,
  createTask,
  getTaskById,
  updateTask,
  updateTaskStatus,
  deleteTask,
} from "./task.controller.js";
import authorize from "../../middlewares/authorize.js";
import { Role } from "../auth/auth.types.js";

const router = Router();

router.get("/", listTasks);
router.post("/", authorize(Role.COMPANY_ADMIN, Role.EMPLOYEE), createTask);
router.get("/:id", getTaskById);
router.patch("/:id", updateTask);
router.patch("/:id/status", updateTaskStatus);
router.delete("/:id", authorize(Role.COMPANY_ADMIN), deleteTask);

export default router;
