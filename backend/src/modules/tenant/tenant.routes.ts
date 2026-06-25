import { Router } from 'express';
import { getTenantById } from './tenant.controller.js';
import authorize from '../../middlewares/authorize.js';
import { Role } from '../auth/auth.types.js';

const router = Router();

router.get('/:id', authorize(Role.SUPER_ADMIN, Role.COMPANY_ADMIN, Role.EMPLOYEE), getTenantById);

export default router;

