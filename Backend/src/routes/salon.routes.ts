import express from 'express';
import {
  salonDashboard,
  listSalonServices,
  createSalonService,
  updateSalonService,
  listSalonStaff,
  listSalonClients,
  searchSalonClients,
  getSalonClient,
  createSalonClient,
  updateSalonClient,
  deactivateSalonClient,
  deactivateSalonService,
  updateAppointment,
  getAvailableSlots,
  getEarliestSlot,
  listAppointments,
  createAppointment,
  updateAppointmentStatus,
  cancelAppointment,
  checkoutAppointment,
  getCalendar,
  blockStaffSlot,
  createSalonSale,
  listSalonSales,
} from '../controllers/salon.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = express.Router();

const FULL_ACCESS = ['SUPER_ADMIN', 'ADMIN', 'RECEPTIONIST', 'BRANCH_MANAGER'];
const ALL_SALON = [...FULL_ACCESS, 'STAFF'];

router.use(authenticate);

router.get('/dashboard', authorize(FULL_ACCESS), salonDashboard);

router.get('/services', authorize(ALL_SALON), listSalonServices);
router.post('/services', authorize(FULL_ACCESS), createSalonService);
router.put('/services/:id', authorize(FULL_ACCESS), updateSalonService);
router.delete('/services/:id', authorize(FULL_ACCESS), deactivateSalonService);

router.get('/staff', authorize(ALL_SALON), listSalonStaff);

router.get('/clients', authorize(FULL_ACCESS), listSalonClients);
router.get('/clients/search', authorize(FULL_ACCESS), searchSalonClients);
router.get('/clients/:id', authorize(FULL_ACCESS), getSalonClient);
router.post('/clients', authorize(FULL_ACCESS), createSalonClient);
router.put('/clients/:id', authorize(FULL_ACCESS), updateSalonClient);
router.delete('/clients/:id', authorize(FULL_ACCESS), deactivateSalonClient);

router.get('/slots', authorize(FULL_ACCESS), getAvailableSlots);
router.get('/slots/earliest', authorize(FULL_ACCESS), getEarliestSlot);

router.get('/appointments', authorize(ALL_SALON), listAppointments);
router.post('/appointments', authorize(FULL_ACCESS), createAppointment);
router.put('/appointments/:id', authorize(FULL_ACCESS), updateAppointment);
router.patch('/appointments/:id/status', authorize(ALL_SALON), updateAppointmentStatus);
router.post('/appointments/:id/cancel', authorize(FULL_ACCESS), cancelAppointment);
router.post('/appointments/:id/checkout', authorize(FULL_ACCESS), checkoutAppointment);

router.get('/calendar', authorize(ALL_SALON), getCalendar);
router.post('/blocks', authorize(FULL_ACCESS), blockStaffSlot);

router.get('/sales', authorize(FULL_ACCESS), listSalonSales);
router.post('/sales', authorize(FULL_ACCESS), createSalonSale);

export default router;
