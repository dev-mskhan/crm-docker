import { Router } from "express";
import {
  listCustomers,
  createCustomer,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
  addCustomerActivity,
} from "./customer.controller.js";
import authorize from "../../middlewares/authorize.js";
import { Role } from "../auth/auth.types.js";

const router = Router();

router.get("/", listCustomers);
router.post("/", authorize(Role.COMPANY_ADMIN, Role.EMPLOYEE), createCustomer);
router.get("/:id", getCustomerById);
router.patch("/:id", updateCustomer);
router.delete("/:id", authorize(Role.COMPANY_ADMIN), deleteCustomer);
router.post("/:id/activity", authorize(Role.COMPANY_ADMIN, Role.EMPLOYEE), addCustomerActivity);

export default router;
