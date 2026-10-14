import express from 'express';

import { protect, restrictTo } from './middelware.js';

import {
  signup,
  login,
  deleteMe,
  updateMe,
  forgotPassword,
  resetPassword,
  getMe,
  updatePassword,
  logout,
} from './authController.js';
import { deleteUser, getUser, getUsers, updateUser } from './userController.js';
import { getUserDashboardStats, getMonthlyUsers } from './stats/stats.js';
import { upload } from './multer/multer.js';

const router = express.Router();

// auth routes

router.route('/').post(upload.single('avatar'), signup).get(protect, getUsers);

router.route('/login').post(login);

router.route('/me').get(protect, getMe);

router.route('/logout').post(logout);

router.route('/update-me').patch(protect, upload.single('avatar'), updateMe);

router.route('/update-password').patch(protect, updatePassword);

router.route('/delete-me').delete(protect, deleteMe);

router.route('/forgot-password').post(forgotPassword);

router.route('/admin/dashboard').get(getUserDashboardStats);

router.route('/admin/analytics/monthly-users').get(getMonthlyUsers);

router.route('/reset-password/:token').patch(resetPassword);

// user routes

router
  .route('/:id')
  .get(protect, getUser)
  .patch(updateUser)
  .delete(protect, restrictTo('admin'), deleteUser);

export default router;
