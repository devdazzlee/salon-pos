import { Request, Response } from 'express';
import asyncHandler from '../middleware/asyncHandler';
import { ApiResponse } from '../utils/apiResponse';
import { SalonService } from '../services/salon.service';
import {
  AppointmentStatus,
  BookingSource,
  SalonPaymentMethod,
} from '@prisma/client';
import { AppError } from '../utils/apiError';
import { prisma } from '../prisma/client';
import { normalizeServiceIds } from '../utils/salon-service-ids';

const salon = new SalonService();

const getStaffEmployeeId = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { employee_id: true },
  });
  return user?.employee_id;
};

export const salonDashboard = asyncHandler(async (req: Request, res: Response) => {
  const date = (req.query.date as string) || undefined;
  const data = await salon.getSalonDashboard(date);
  new ApiResponse(data, 'Salon dashboard', 200).send(res);
});

export const listSalonServices = asyncHandler(async (req: Request, res: Response) => {
  const activeOnly = req.query.all !== 'true';
  const data = await salon.listServices(activeOnly);
  new ApiResponse(data, 'Services fetched', 200).send(res);
});

export const createSalonService = asyncHandler(async (req: Request, res: Response) => {
  const data = await salon.createService(req.body);
  new ApiResponse(data, 'Service created', 201).send(res);
});

export const updateSalonService = asyncHandler(async (req: Request, res: Response) => {
  const data = await salon.updateService(req.params.id, req.body);
  new ApiResponse(data, 'Service updated', 200).send(res);
});

export const listSalonStaff = asyncHandler(async (req: Request, res: Response) => {
  const data = await salon.listStaff(req.user?.branch_id);
  new ApiResponse(data, 'Staff fetched', 200).send(res);
});

export const listSalonClients = asyncHandler(async (req: Request, res: Response) => {
  const search = (req.query.search as string) || (req.query.q as string) || '';
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 50;
  const result = await salon.listClients(search, page, limit);
  new ApiResponse(result.data, 'Clients', 200).send(res);
});

export const searchSalonClients = asyncHandler(async (req: Request, res: Response) => {
  const q = (req.query.q as string) || '';
  const result = await salon.searchClients(q);
  new ApiResponse(result.data, 'Clients', 200).send(res);
});

export const deactivateSalonClient = asyncHandler(async (req: Request, res: Response) => {
  const data = await salon.deactivateClient(req.params.id);
  new ApiResponse(data, 'Client removed', 200).send(res);
});

export const deactivateSalonService = asyncHandler(async (req: Request, res: Response) => {
  const data = await salon.deactivateService(req.params.id);
  new ApiResponse(data, 'Service deactivated', 200).send(res);
});

export const updateAppointment = asyncHandler(async (req: Request, res: Response) => {
  const data = await salon.updateAppointment(req.params.id, {
    ...req.body,
    booking_source: req.body.booking_source as BookingSource | undefined,
    status: req.body.status as AppointmentStatus | undefined,
  });
  new ApiResponse(data, 'Appointment updated', 200).send(res);
});

export const getSalonClient = asyncHandler(async (req: Request, res: Response) => {
  const data = await salon.getClientProfile(req.params.id);
  new ApiResponse(data, 'Client profile', 200).send(res);
});

export const createSalonClient = asyncHandler(async (req: Request, res: Response) => {
  const data = await salon.createClient(req.body);
  new ApiResponse(data, 'Client created', 201).send(res);
});

export const updateSalonClient = asyncHandler(async (req: Request, res: Response) => {
  const data = await salon.updateClient(req.params.id, req.body);
  new ApiResponse(data, 'Client updated', 200).send(res);
});

export const getAvailableSlots = asyncHandler(async (req: Request, res: Response) => {
  const { employee_id, date } = req.query;
  const serviceIds = normalizeServiceIds({
    service_id: req.query.service_id as string | undefined,
    service_ids: req.query.service_ids as string | string[] | undefined,
  });
  if (!employee_id || !date || !serviceIds.length) {
    throw new AppError(400, 'employee_id, date, and at least one service are required');
  }
  const data = await salon.getAvailableSlots(
    employee_id as string,
    date as string,
    serviceIds
  );
  new ApiResponse(data, 'Available slots', 200).send(res);
});

export const getEarliestSlot = asyncHandler(async (req: Request, res: Response) => {
  const { date } = req.query;
  const serviceIds = normalizeServiceIds({
    service_id: req.query.service_id as string | undefined,
    service_ids: req.query.service_ids as string | string[] | undefined,
  });
  if (!date || !serviceIds.length) {
    throw new AppError(400, 'date and at least one service are required');
  }
  const data = await salon.getEarliestSlotAcrossStaff(
    date as string,
    serviceIds,
    req.user?.branch_id
  );
  new ApiResponse(data, 'Earliest slot', 200).send(res);
});

export const listAppointments = asyncHandler(async (req: Request, res: Response) => {
  let employee_id = req.query.employee_id as string | undefined;

  if (req.user?.role === 'STAFF') {
    employee_id = (await getStaffEmployeeId(req.user.id)) ?? undefined;
    if (!employee_id) throw new AppError(403, 'Staff account is not linked to an employee profile');
  }

  const data = await salon.listAppointments({
    date: req.query.date as string,
    employee_id,
    status: req.query.status as AppointmentStatus,
    from: req.query.from as string,
    to: req.query.to as string,
    before: req.query.before as string,
  });
  new ApiResponse(data, 'Appointments', 200).send(res);
});

export const createAppointment = asyncHandler(async (req: Request, res: Response) => {
  const data = await salon.createAppointment(
    {
      ...req.body,
      booking_source: req.body.booking_source as BookingSource,
      auto_assign: Boolean(req.body.auto_assign),
    },
    req.user?.id,
    req.user?.branch_id
  );
  new ApiResponse(data, 'Appointment booked', 201).send(res);
});

export const updateAppointmentStatus = asyncHandler(async (req: Request, res: Response) => {
  const { status } = req.body;
  const data = await salon.updateAppointmentStatus(req.params.id, status);
  new ApiResponse(data, 'Status updated', 200).send(res);
});

export const cancelAppointment = asyncHandler(async (req: Request, res: Response) => {
  const data = await salon.cancelAppointment(req.params.id);
  new ApiResponse(data, 'Appointment cancelled', 200).send(res);
});

export const checkoutAppointment = asyncHandler(async (req: Request, res: Response) => {
  const data = await salon.checkout(req.params.id, {
    ...req.body,
    payment_method: req.body.payment_method as SalonPaymentMethod,
  });
  new ApiResponse(data, 'Checkout complete', 200).send(res);
});

export const getCalendar = asyncHandler(async (req: Request, res: Response) => {
  const date = (req.query.date as string) || new Date().toISOString().slice(0, 10);
  let employeeId = req.query.employee_id as string | undefined;

  if (req.user?.role === 'STAFF') {
    employeeId = (await getStaffEmployeeId(req.user.id)) ?? undefined;
    if (!employeeId) throw new AppError(403, 'Staff account is not linked to an employee profile');
  }

  const data = await salon.getCalendarDay(date, employeeId, req.user?.branch_id);
  new ApiResponse(data, 'Calendar', 200).send(res);
});

export const blockStaffSlot = asyncHandler(async (req: Request, res: Response) => {
  const data = await salon.blockSlot(req.body);
  new ApiResponse(data, 'Slot blocked', 201).send(res);
});

export const createSalonSale = asyncHandler(async (req: Request, res: Response) => {
  const data = await salon.createSalonSale(
    {
      ...req.body,
      payment_method: req.body.payment_method as SalonPaymentMethod,
    },
    req.user?.id
  );
  new ApiResponse(data, 'Sale recorded', 201).send(res);
});

export const listSalonSales = asyncHandler(async (req: Request, res: Response) => {
  const data = await salon.listSalonSales({
    date: req.query.date as string,
    from: req.query.from as string,
    to: req.query.to as string,
    search: req.query.search as string,
  });
  new ApiResponse(data, 'Sales history', 200).send(res);
});
