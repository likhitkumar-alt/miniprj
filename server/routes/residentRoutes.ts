import { Router } from 'express';
import {
  getMyMealOptOuts,
  listResidents,
  onboardResident,
  requestLatePass,
  submitMoveOutNotice,
  toggleMealOptOut,
  withdrawMoveOutNotice,
} from '../controllers/residentController.ts';
import { requireAuth, requireRole } from '../middleware/authMiddleware.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';

const router = Router();

router.get('/', requireAuth, requireRole('admin'), asyncHandler(listResidents));
router.post('/onboard', requireAuth, requireRole('admin'), asyncHandler(onboardResident));
router.get(
  '/me/meal-opt-outs',
  requireAuth,
  requireRole('resident', 'admin'),
  asyncHandler(getMyMealOptOuts)
);
router.put(
  '/me/meal-opt-outs',
  requireAuth,
  requireRole('resident', 'admin'),
  asyncHandler(toggleMealOptOut)
);
router.post(
  '/me/late-pass',
  requireAuth,
  requireRole('resident', 'admin'),
  asyncHandler(requestLatePass)
);
router.post(
  '/me/notice',
  requireAuth,
  requireRole('resident', 'admin'),
  asyncHandler(submitMoveOutNotice)
);
router.delete(
  '/me/notice',
  requireAuth,
  requireRole('resident', 'admin'),
  asyncHandler(withdrawMoveOutNotice)
);

export default router;
