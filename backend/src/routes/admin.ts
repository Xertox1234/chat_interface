import express from 'express';
import AuthMiddleware from '../middleware/auth';
import { adminService } from '../services/adminService';
import { analyticsService } from '../services/analyticsService';
import logger from '../config/logger';

const router = express.Router();

// Admin authentication middleware
const requireAdmin = (req: any, res: any, next: any) => {
  if (req.user?.role !== 'admin') {
    logger.warn('Non-admin user attempted to access admin endpoint', {
      requestId: req.requestId,
      userId: req.user?.userId,
      userRole: req.user?.role,
      endpoint: req.path
    });
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

// Apply auth and admin check to all routes
router.use(AuthMiddleware.authenticate, requireAdmin);

// =============================================================================
// USER MANAGEMENT ROUTES
// =============================================================================

// Get all users with pagination and filtering
router.get('/users', async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const role = req.query.role as string;
    const search = req.query.search as string;
    const status = req.query.status as string; // active, inactive

    const result = await adminService.getUsers({
      page,
      limit,
      role,
      search,
      status
    });

    logger.info('Admin users list retrieved', {
      requestId: req.requestId,
      userId: req.user!.userId,
      filters: { role, search, status },
      totalUsers: result.pagination.total,
      page
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    const err = error as Error;
    logger.error('Failed to fetch users', {
      requestId: req.requestId,
      userId: req.user!.userId,
      error: err.message
    });
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Get user by ID with detailed information
router.get('/users/:userId', async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const user = await adminService.getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    logger.info('Admin user details retrieved', {
      requestId: req.requestId,
      userId: req.user!.userId,
      targetUserId: userId
    });

    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    const err = error as Error;
    logger.error('Failed to fetch user details', {
      requestId: req.requestId,
      userId: req.user!.userId,
      targetUserId: req.params.userId,
      error: err.message
    });
    res.status(500).json({ error: 'Failed to fetch user details' });
  }
});

// Update user role or status
router.put('/users/:userId', async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const { role, active, firstName, lastName } = req.body;

    // Validate role if provided
    if (role && !['student', 'instructor', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    const updatedUser = await adminService.updateUser(userId, {
      role,
      active,
      firstName,
      lastName
    });

    logger.info('User updated by admin', {
      requestId: req.requestId,
      adminUserId: req.user!.userId,
      targetUserId: userId,
      changes: { role, active, firstName, lastName }
    });

    res.json({
      success: true,
      data: updatedUser
    });
  } catch (error) {
    const err = error as Error;
    logger.error('Failed to update user', {
      requestId: req.requestId,
      userId: req.user!.userId,
      targetUserId: req.params.userId,
      error: err.message
    });
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// Delete user (soft delete)
router.delete('/users/:userId', async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    // Prevent self-deletion
    if (userId === req.user!.userId) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    await adminService.deleteUser(userId);

    logger.info('User deleted by admin', {
      requestId: req.requestId,
      adminUserId: req.user!.userId,
      deletedUserId: userId
    });

    res.json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    const err = error as Error;
    logger.error('Failed to delete user', {
      requestId: req.requestId,
      userId: req.user!.userId,
      targetUserId: req.params.userId,
      error: err.message
    });
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// =============================================================================
// ANALYTICS ROUTES
// =============================================================================

// Get platform analytics dashboard data
router.get('/analytics/dashboard', async (req, res) => {
  try {
    const analytics = await analyticsService.getDashboardStats();

    logger.info('Admin analytics dashboard retrieved', {
      requestId: req.requestId,
      userId: req.user!.userId
    });

    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    const err = error as Error;
    logger.error('Failed to fetch analytics', {
      requestId: req.requestId,
      userId: req.user!.userId,
      error: err.message
    });
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

// Get user activity analytics
router.get('/analytics/users', async (req, res) => {
  try {
    const period = req.query.period as string || '30d'; // 7d, 30d, 90d, 1y
    const analytics = await analyticsService.getUserAnalytics(period);

    logger.info('Admin user analytics retrieved', {
      requestId: req.requestId,
      userId: req.user!.userId,
      period
    });

    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    const err = error as Error;
    logger.error('Failed to fetch user analytics', {
      requestId: req.requestId,
      userId: req.user!.userId,
      error: err.message
    });
    res.status(500).json({ error: 'Failed to fetch user analytics' });
  }
});

// Get course performance analytics
router.get('/analytics/courses', async (req, res) => {
  try {
    const period = req.query.period as string || '30d';
    const analytics = await analyticsService.getCourseAnalytics(period);

    logger.info('Admin course analytics retrieved', {
      requestId: req.requestId,
      userId: req.user!.userId,
      period
    });

    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    const err = error as Error;
    logger.error('Failed to fetch course analytics', {
      requestId: req.requestId,
      userId: req.user!.userId,
      error: err.message
    });
    res.status(500).json({ error: 'Failed to fetch course analytics' });
  }
});

// =============================================================================
// COURSE MANAGEMENT ROUTES
// =============================================================================

// Get all courses with admin details
router.get('/courses', async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const published = req.query.published === 'true' ? true : 
                     req.query.published === 'false' ? false : undefined;

    const result = await adminService.getCourses({
      page,
      limit,
      published
    });

    logger.info('Admin courses list retrieved', {
      requestId: req.requestId,
      userId: req.user!.userId,
      totalCourses: result.pagination.total,
      page
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    const err = error as Error;
    logger.error('Failed to fetch courses', {
      requestId: req.requestId,
      userId: req.user!.userId,
      error: err.message
    });
    res.status(500).json({ error: 'Failed to fetch courses' });
  }
});

// Toggle course publication status
router.put('/courses/:courseId/publish', async (req, res) => {
  try {
    const courseId = parseInt(req.params.courseId);
    if (isNaN(courseId)) {
      return res.status(400).json({ error: 'Invalid course ID' });
    }

    const { published } = req.body;
    if (typeof published !== 'boolean') {
      return res.status(400).json({ error: 'Published status must be boolean' });
    }

    const course = await adminService.updateCourseStatus(courseId, published);

    logger.info('Course publication status updated', {
      requestId: req.requestId,
      userId: req.user!.userId,
      courseId,
      published
    });

    res.json({
      success: true,
      data: course
    });
  } catch (error) {
    const err = error as Error;
    logger.error('Failed to update course status', {
      requestId: req.requestId,
      userId: req.user!.userId,
      courseId: req.params.courseId,
      error: err.message
    });
    res.status(500).json({ error: 'Failed to update course status' });
  }
});

// =============================================================================
// SYSTEM MANAGEMENT ROUTES
// =============================================================================

// Get recent activity log
router.get('/activity', async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const activityType = req.query.type as string;

    const result = await analyticsService.getRecentActivity({
      page,
      limit,
      activityType
    });

    logger.info('Admin activity log retrieved', {
      requestId: req.requestId,
      userId: req.user!.userId,
      page,
      activityType
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    const err = error as Error;
    logger.error('Failed to fetch activity log', {
      requestId: req.requestId,
      userId: req.user!.userId,
      error: err.message
    });
    res.status(500).json({ error: 'Failed to fetch activity log' });
  }
});

export default router;