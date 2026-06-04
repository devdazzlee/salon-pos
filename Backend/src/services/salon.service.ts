import { randomUUID } from 'crypto';
import { prisma } from '../prisma/client';
import { AppError } from '../utils/apiError';
import {
  AppointmentStatus,
  BookingSource,
  SalonPaymentMethod,
  Prisma,
} from '@prisma/client';
import {
  addMinutesToTime,
  generateDaySlots,
  startOfDay,
  endOfDay,
  calendarDayRange,
  timesOverlap,
} from '../utils/salon-time';
import { normalizeServiceIds } from '../utils/salon-service-ids';

const ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN', 'RECEPTIONIST', 'BRANCH_MANAGER'];
const ACTIVE_STATUSES: AppointmentStatus[] = ['SCHEDULED', 'IN_PROGRESS'];
/** Occupies calendar + unique (employee, date, start_time) — must match DB constraint logic */
const SLOT_OCCUPYING_STATUSES: AppointmentStatus[] = ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED'];

export class SalonService {
  async listServices(activeOnly = true) {
    return prisma.salonService.findMany({
      where: activeOnly ? { is_active: true } : undefined,
      orderBy: { name: 'asc' },
    });
  }

  async createService(data: {
    name: string;
    price: number;
    duration_minutes?: number;
    commission_rate?: number;
  }) {
    return prisma.salonService.create({
      data: {
        name: data.name.trim(),
        price: data.price,
        duration_minutes: data.duration_minutes ?? 30,
        commission_rate: data.commission_rate ?? 0,
      },
    });
  }

  async updateService(
    id: string,
    data: Partial<{
      name: string;
      price: number;
      duration_minutes: number;
      commission_rate: number;
      is_active: boolean;
    }>
  ) {
    const existing = await prisma.salonService.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Service not found');
    return prisma.salonService.update({ where: { id }, data });
  }

  async listStaff(branchId?: string) {
    return prisma.employee.findMany({
      where: {
        is_active: true,
        ...(branchId ? { branch_id: branchId } : {}),
      },
      orderBy: { name: 'asc' },
      include: { employee_type: { select: { name: true } } },
    });
  }

  async searchClients(query: string) {
    const q = query.trim();
    if (!q) {
      return { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } };
    }
    return this.listClients(q, 1, 20);
  }

  async listClients(search?: string, page = 1, limit = 50) {
    const q = search?.trim();
    const where: Prisma.CustomerWhereInput = { is_active: true };
    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { phone_number: { contains: q, mode: 'insensitive' } },
        { mobile_number: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
      ];
    }
    const [data, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { name: 'asc' },
      }),
      prisma.customer.count({ where }),
    ]);
    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async deactivateClient(id: string) {
    const client = await prisma.customer.findUnique({ where: { id } });
    if (!client) throw new AppError(404, 'Client not found');
    return prisma.customer.update({
      where: { id },
      data: { is_active: false },
    });
  }

  async deactivateService(id: string) {
    return this.updateService(id, { is_active: false });
  }

  async getClientProfile(id: string) {
    const client = await prisma.customer.findUnique({
      where: { id },
      include: {
        appointments: {
          where: { status: 'COMPLETED' },
          orderBy: { appointment_date: 'desc' },
          include: {
            service: true,
            employee: { select: { id: true, name: true } },
            appointment_services: {
              orderBy: { sort_order: 'asc' },
              include: { service: true },
            },
          },
        },
      },
    });
    if (!client) throw new AppError(404, 'Client not found');
    return client;
  }

  async createClient(data: {
    name: string;
    phone_number?: string;
    email?: string;
    salon_notes?: string;
  }) {
    return prisma.customer.create({
      data: {
        name: data.name.trim(),
        phone_number: data.phone_number?.trim() || null,
        mobile_number: data.phone_number?.trim() || null,
        email: data.email?.trim() || null,
        salon_notes: data.salon_notes?.trim() || null,
      },
    });
  }

  async updateClient(
    id: string,
    data: Partial<{ name: string; phone_number: string; email: string; salon_notes: string }>
  ) {
    return prisma.customer.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name.trim() }),
        ...(data.phone_number !== undefined && {
          phone_number: data.phone_number.trim(),
          mobile_number: data.phone_number.trim(),
        }),
        ...(data.email !== undefined && { email: data.email?.trim() || null }),
        ...(data.salon_notes !== undefined && { salon_notes: data.salon_notes }),
      },
    });
  }

  private async getBusyRanges(employeeId: string, date: Date, excludeAppointmentId?: string) {
    const [appointments, blocks] = await Promise.all([
      prisma.appointment.findMany({
        where: {
          employee_id: employeeId,
          appointment_date: date,
          status: { in: SLOT_OCCUPYING_STATUSES },
          ...(excludeAppointmentId ? { NOT: { id: excludeAppointmentId } } : {}),
        },
      }),
      prisma.staffBlockedSlot.findMany({
        where: { employee_id: employeeId, block_date: date },
      }),
    ]);
    return [
      ...appointments.map((a) => ({ start: a.start_time, end: a.end_time })),
      ...blocks.map((b) => ({ start: b.start_time, end: b.end_time })),
    ];
  }

  async getAvailableSlots(employeeId: string, dateStr: string, serviceIds: string[]) {
    const { totalDuration } = await this.resolveServices(serviceIds);

    const date = startOfDay(dateStr);
    const busy = await this.getBusyRanges(employeeId, date);
    const allSlots = generateDaySlots(totalDuration);

    return allSlots.filter(
      (slot) => !busy.some((b) => timesOverlap(slot.start_time, slot.end_time, b.start, b.end))
    );
  }

  async getEarliestSlotAcrossStaff(dateStr: string, serviceIds: string[], branchId?: string) {
    const staff = await this.listStaff(branchId);
    let best: { employee_id: string; employee_name: string; start_time: string; end_time: string } | null =
      null;

    for (const emp of staff) {
      const slots = await this.getAvailableSlots(emp.id, dateStr, serviceIds);
      if (!slots.length) continue;
      const first = slots[0];
      if (!best || first.start_time < best.start_time) {
        best = {
          employee_id: emp.id,
          employee_name: emp.name,
          start_time: first.start_time,
          end_time: first.end_time,
        };
      }
    }
    return best;
  }

  private appointmentInclude() {
    return {
      customer: true,
      service: true,
      employee: { select: { id: true, name: true } },
      appointment_services: {
        orderBy: { sort_order: 'asc' as const },
        include: { service: true },
      },
    } as const;
  }

  private async resolveServices(serviceIds: string[]) {
    const ids = normalizeServiceIds({ service_ids: serviceIds });
    if (!ids.length) throw new AppError(400, 'At least one service is required');

    const found = await prisma.salonService.findMany({
      where: { id: { in: ids }, is_active: true },
    });
    if (found.length !== ids.length) {
      throw new AppError(404, 'One or more services not found');
    }

    const byId = new Map(found.map((s) => [s.id, s]));
    const ordered = ids.map((id) => {
      const s = byId.get(id);
      if (!s) throw new AppError(404, 'One or more services not found');
      return s;
    });

    const totalDuration = ordered.reduce((sum, s) => sum + s.duration_minutes, 0);
    const totalPrice = ordered.reduce((sum, s) => sum + Number(s.price), 0);
    return { ordered, totalDuration, totalPrice };
  }

  private appointmentSubtotal(appt: {
    service: { price: unknown };
    appointment_services?: Array<{ price: unknown }>;
  }) {
    if (appt.appointment_services?.length) {
      return appt.appointment_services.reduce((sum, line) => sum + Number(line.price), 0);
    }
    return Number(appt.service.price);
  }

  private async assertSlotFree(
    employeeId: string,
    date: Date,
    start_time: string,
    durationMinutes: number
  ) {
    const end_time = addMinutesToTime(start_time, durationMinutes);
    const busy = await this.getBusyRanges(employeeId, date);
    if (busy.some((b) => timesOverlap(start_time, end_time, b.start, b.end))) {
      throw new AppError(409, 'This time slot is no longer available');
    }
    return end_time;
  }

  private async persistAppointment(
    data: {
      customer_id: string;
      service_ids: string[];
      employee_id: string;
      appointment_date: Date;
      start_time: string;
      end_time: string;
      duration_minutes: number;
      booking_source?: BookingSource;
      notes?: string;
    },
    createdBy?: string
  ) {
    const { ordered } = await this.resolveServices(data.service_ids);
    const primaryServiceId = ordered[0].id;

    try {
      return await prisma.$transaction(async (tx) => {
        const appt = await tx.appointment.create({
          data: {
            customer_id: data.customer_id,
            service_id: primaryServiceId,
            employee_id: data.employee_id,
            appointment_date: data.appointment_date,
            start_time: data.start_time,
            end_time: data.end_time,
            duration_minutes: data.duration_minutes,
            booking_source: data.booking_source ?? 'WALK_IN',
            notes: data.notes,
            created_by: createdBy,
          },
        });

        await tx.appointmentService.createMany({
          data: ordered.map((s, i) => ({
            appointment_id: appt.id,
            service_id: s.id,
            sort_order: i,
            duration_minutes: s.duration_minutes,
            price: s.price,
          })),
        });

        return tx.appointment.findUniqueOrThrow({
          where: { id: appt.id },
          include: this.appointmentInclude(),
        });
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new AppError(409, 'This time slot is already booked');
      }
      throw e;
    }
  }

  /** Atomically pick the earliest free slot across staff and book (no race with separate GET + POST). */
  async createAppointmentWithNextAvailable(
    data: {
      customer_id: string;
      service_ids: string[];
      appointment_date: string;
      booking_source?: BookingSource;
      notes?: string;
    },
    branchId?: string,
    createdBy?: string
  ) {
    const { totalDuration } = await this.resolveServices(data.service_ids);

    const date = startOfDay(data.appointment_date);
    const staff = await this.listStaff(branchId);

    const candidates: {
      employee_id: string;
      start_time: string;
      end_time: string;
    }[] = [];

    for (const emp of staff) {
      const slots = await this.getAvailableSlots(emp.id, data.appointment_date, data.service_ids);
      for (const slot of slots) {
        candidates.push({
          employee_id: emp.id,
          start_time: slot.start_time,
          end_time: slot.end_time,
        });
      }
    }

    candidates.sort((a, b) => a.start_time.localeCompare(b.start_time));

    if (!candidates.length) {
      throw new AppError(409, 'No available slots for this date');
    }

    let lastError: unknown;
    for (const pick of candidates) {
      try {
        await this.assertSlotFree(
          pick.employee_id,
          date,
          pick.start_time,
          totalDuration
        );
        return await this.persistAppointment(
          {
            customer_id: data.customer_id,
            service_ids: data.service_ids,
            employee_id: pick.employee_id,
            appointment_date: date,
            start_time: pick.start_time,
            end_time: pick.end_time,
            duration_minutes: totalDuration,
            booking_source: data.booking_source,
            notes: data.notes,
          },
          createdBy
        );
      } catch (e) {
        lastError = e;
        if (e instanceof AppError && e.statusCode === 409) continue;
        throw e;
      }
    }

    if (lastError instanceof AppError) throw lastError;
    throw new AppError(409, 'No available slots for this date');
  }

  async createAppointment(
    data: {
      customer_id: string;
      service_id?: string;
      service_ids?: string[];
      employee_id?: string;
      appointment_date: string;
      start_time?: string;
      booking_source?: BookingSource;
      notes?: string;
      auto_assign?: boolean;
    },
    createdBy?: string,
    branchId?: string
  ) {
    const serviceIds = normalizeServiceIds({
      service_id: data.service_id,
      service_ids: data.service_ids,
    });

    if (data.auto_assign) {
      return this.createAppointmentWithNextAvailable(
        {
          customer_id: data.customer_id,
          service_ids: serviceIds,
          appointment_date: data.appointment_date,
          booking_source: data.booking_source,
          notes: data.notes,
        },
        branchId,
        createdBy
      );
    }

    if (!data.employee_id || !data.start_time) {
      throw new AppError(400, 'employee_id and start_time are required');
    }

    const { totalDuration } = await this.resolveServices(serviceIds);

    const date = startOfDay(data.appointment_date);
    const end_time = await this.assertSlotFree(
      data.employee_id,
      date,
      data.start_time,
      totalDuration
    );

    return this.persistAppointment(
      {
        customer_id: data.customer_id,
        service_ids: serviceIds,
        employee_id: data.employee_id,
        appointment_date: date,
        start_time: data.start_time,
        end_time,
        duration_minutes: totalDuration,
        booking_source: data.booking_source,
        notes: data.notes,
      },
      createdBy
    );
  }

  async listAppointments(filters: {
    date?: string;
    employee_id?: string;
    status?: AppointmentStatus;
    from?: string;
    to?: string;
    before?: string;
  }) {
    const where: Prisma.AppointmentWhereInput = {};

    if (filters.date) {
      where.appointment_date = calendarDayRange(filters.date);
    } else if (filters.before) {
      where.appointment_date = { lt: startOfDay(filters.before) };
    } else if (filters.from || filters.to) {
      where.appointment_date = {};
      if (filters.from) (where.appointment_date as Prisma.DateTimeFilter).gte = startOfDay(filters.from);
      if (filters.to) (where.appointment_date as Prisma.DateTimeFilter).lte = endOfDay(filters.to);
    }

    if (filters.employee_id) where.employee_id = filters.employee_id;
    if (filters.status) where.status = filters.status;

    const pastList = Boolean(filters.before);
    return prisma.appointment.findMany({
      where,
      orderBy: pastList
        ? [{ appointment_date: 'desc' }, { start_time: 'desc' }]
        : [{ appointment_date: 'asc' }, { start_time: 'asc' }],
      include: {
        customer: { select: { id: true, name: true, phone_number: true, mobile_number: true } },
        service: true,
        employee: { select: { id: true, name: true } },
        appointment_services: {
          orderBy: { sort_order: 'asc' },
          include: { service: true },
        },
      },
    });
  }

  async updateAppointmentStatus(id: string, status: AppointmentStatus) {
    const appt = await prisma.appointment.findUnique({ where: { id } });
    if (!appt) throw new AppError(404, 'Appointment not found');

    return prisma.appointment.update({
      where: { id },
      data: { status },
      include: {
        customer: true,
        service: true,
        employee: { select: { id: true, name: true } },
      },
    });
  }

  async cancelAppointment(id: string) {
    return this.updateAppointmentStatus(id, 'CANCELLED');
  }

  async updateAppointment(
    id: string,
    data: {
      customer_id?: string;
      service_id?: string;
      service_ids?: string[];
      employee_id?: string;
      appointment_date?: string;
      start_time?: string;
      booking_source?: BookingSource;
      notes?: string;
      status?: AppointmentStatus;
    }
  ) {
    const appt = await prisma.appointment.findUnique({
      where: { id },
      include: { appointment_services: { orderBy: { sort_order: 'asc' } } },
    });
    if (!appt) throw new AppError(404, 'Appointment not found');
    if (appt.status === 'COMPLETED') {
      throw new AppError(400, 'Cannot edit a completed appointment');
    }

    const serviceIds = data.service_ids?.length
      ? normalizeServiceIds({ service_ids: data.service_ids })
      : data.service_id
        ? normalizeServiceIds({ service_id: data.service_id })
        : appt.appointment_services.length
          ? appt.appointment_services.map((l) => l.service_id)
          : normalizeServiceIds({ service_id: appt.service_id });

    const { ordered, totalDuration } = await this.resolveServices(serviceIds);
    const primaryServiceId = ordered[0].id;

    const employeeId = data.employee_id ?? appt.employee_id;
    const date = data.appointment_date
      ? startOfDay(data.appointment_date)
      : appt.appointment_date;
    const start_time = data.start_time ?? appt.start_time;
    const end_time = addMinutesToTime(start_time, totalDuration);
    const servicesChanged = Boolean(data.service_ids?.length || data.service_id);
    const scheduleChanged = Boolean(
      data.start_time ||
        data.employee_id ||
        data.appointment_date ||
        servicesChanged
    );

    if (scheduleChanged) {
      const busy = await this.getBusyRanges(employeeId, date, id);
      if (busy.some((b) => timesOverlap(start_time, end_time, b.start, b.end))) {
        throw new AppError(409, 'This time slot is no longer available');
      }
    }

    try {
      return await prisma.$transaction(async (tx) => {
        const updated = await tx.appointment.update({
          where: { id },
          data: {
            ...(data.customer_id && { customer_id: data.customer_id }),
            ...(servicesChanged && { service_id: primaryServiceId }),
            ...(data.employee_id && { employee_id: data.employee_id }),
            ...(data.appointment_date && { appointment_date: date }),
            ...(scheduleChanged && {
              start_time,
              end_time,
              duration_minutes: totalDuration,
            }),
            ...(data.booking_source && { booking_source: data.booking_source }),
            ...(data.notes !== undefined && { notes: data.notes }),
            ...(data.status && { status: data.status }),
          },
        });

        if (servicesChanged) {
          await tx.appointmentService.deleteMany({ where: { appointment_id: id } });
          await tx.appointmentService.createMany({
            data: ordered.map((s, i) => ({
              appointment_id: id,
              service_id: s.id,
              sort_order: i,
              duration_minutes: s.duration_minutes,
              price: s.price,
            })),
          });
        }

        return tx.appointment.findUniqueOrThrow({
          where: { id: updated.id },
          include: {
            customer: { select: { id: true, name: true, phone_number: true, mobile_number: true } },
            service: true,
            employee: { select: { id: true, name: true } },
            appointment_services: {
              orderBy: { sort_order: 'asc' },
              include: { service: true },
            },
          },
        });
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new AppError(409, 'This time slot is already booked');
      }
      throw e;
    }
  }

  async checkout(
    id: string,
    data: {
      discount_amount?: number;
      discount_percent?: number;
      tip_amount?: number;
      payment_method: SalonPaymentMethod;
      cash_amount?: number;
      card_amount?: number;
    }
  ) {
    const appt = await prisma.appointment.findUnique({
      where: { id },
      include: {
        service: true,
        employee: true,
        appointment_services: { orderBy: { sort_order: 'asc' } },
      },
    });
    if (!appt) throw new AppError(404, 'Appointment not found');
    if (appt.status === 'COMPLETED') throw new AppError(400, 'Already checked out');

    const subtotal = this.appointmentSubtotal(appt);
    let discount = Number(data.discount_amount ?? 0);
    if (data.discount_percent && data.discount_percent > 0) {
      discount = (subtotal * Number(data.discount_percent)) / 100;
    }
    const tip = Number(data.tip_amount ?? 0);
    const total = Math.max(0, subtotal - discount + tip);

    const commissionRate = Number(appt.employee.commission_rate) || Number(appt.service.commission_rate);
    const commission_amount = (subtotal * commissionRate) / 100;

    return prisma.appointment.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        discount_amount: discount,
        discount_percent: data.discount_percent ?? 0,
        tip_amount: tip,
        subtotal,
        total_paid: total,
        payment_method: data.payment_method,
        cash_amount: data.cash_amount ?? (data.payment_method === 'CASH' ? total : data.cash_amount),
        card_amount: data.card_amount ?? (data.payment_method === 'CARD' ? total : data.card_amount),
        commission_amount,
        paid_at: new Date(),
      },
      include: {
        customer: true,
        service: true,
        employee: { select: { id: true, name: true } },
      },
    });
  }

  async blockSlot(data: {
    employee_id: string;
    block_date: string;
    start_time: string;
    end_time: string;
    reason?: string;
  }) {
    return prisma.staffBlockedSlot.create({
      data: {
        employee_id: data.employee_id,
        block_date: startOfDay(data.block_date),
        start_time: data.start_time,
        end_time: data.end_time,
        reason: data.reason,
      },
    });
  }

  async getCalendarDay(dateStr: string, employeeId?: string, branchId?: string) {
    const dayRange = calendarDayRange(dateStr);
    let staff = await this.listStaff(branchId);
    if (employeeId) staff = staff.filter((s) => s.id === employeeId);

    const appointments = await prisma.appointment.findMany({
      where: {
        appointment_date: dayRange,
        ...(employeeId ? { employee_id: employeeId } : {}),
        status: { notIn: ['CANCELLED'] },
      },
      include: {
        customer: { select: { id: true, name: true, phone_number: true } },
        service: true,
        employee: { select: { id: true, name: true } },
        appointment_services: {
          orderBy: { sort_order: 'asc' },
          include: { service: true },
        },
      },
    });

    const blocks = await prisma.staffBlockedSlot.findMany({
      where: {
        block_date: dayRange,
        ...(employeeId ? { employee_id: employeeId } : {}),
      },
    });

    return { staff, appointments, blocks, date: dateStr };
  }

  async createSalonSale(
    data: {
      customer_id: string;
      service_id?: string;
      items?: { service_id: string; amount: number }[];
      employee_id?: string;
      amount?: number;
      tip_amount?: number;
      payment_method: SalonPaymentMethod;
      cash_amount?: number;
      card_amount?: number;
      notes?: string;
      sale_date?: string;
    },
    createdBy?: string
  ) {
    const batchItems = data.items?.filter((i) => i.service_id?.trim());
    if (batchItems?.length) {
      return this.createSalonSaleBatch(
        {
          customer_id: data.customer_id,
          items: batchItems,
          employee_id: data.employee_id,
          tip_amount: data.tip_amount,
          payment_method: data.payment_method,
          cash_amount: data.cash_amount,
          card_amount: data.card_amount,
          notes: data.notes,
          sale_date: data.sale_date,
        },
        createdBy
      );
    }

    if (!data.service_id) {
      throw new AppError(400, 'service_id or items is required');
    }

    const service = await prisma.salonService.findUnique({ where: { id: data.service_id } });
    if (!service) throw new AppError(404, 'Service not found');

    const customer = await prisma.customer.findUnique({ where: { id: data.customer_id } });
    if (!customer) throw new AppError(404, 'Client not found');

    const amount = Number(data.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new AppError(400, 'A valid amount is required');
    }

    const tip = Number(data.tip_amount ?? 0);
    const total = amount + tip;

    const sale = await prisma.salonSale.create({
      data: {
        customer_id: data.customer_id,
        service_id: data.service_id,
        employee_id: data.employee_id || null,
        amount,
        tip_amount: tip,
        payment_method: data.payment_method,
        cash_amount:
          data.cash_amount ?? (data.payment_method === 'CASH' ? total : data.cash_amount),
        card_amount:
          data.card_amount ?? (data.payment_method === 'CARD' ? total : data.card_amount),
        notes: data.notes,
        sale_date: data.sale_date ? startOfDay(data.sale_date) : new Date(),
        created_by: createdBy,
      },
      include: {
        customer: { select: { id: true, name: true, phone_number: true, mobile_number: true } },
        service: true,
        employee: { select: { id: true, name: true } },
      },
    });

    return sale;
  }

  private async createSalonSaleBatch(
    data: {
      customer_id: string;
      items: { service_id: string; amount: number }[];
      employee_id?: string;
      tip_amount?: number;
      payment_method: SalonPaymentMethod;
      cash_amount?: number;
      card_amount?: number;
      notes?: string;
      sale_date?: string;
    },
    createdBy?: string
  ) {
    const items = data.items.filter((i) => i.service_id?.trim());
    if (!items.length) throw new AppError(400, 'At least one service is required');

    const customer = await prisma.customer.findUnique({ where: { id: data.customer_id } });
    if (!customer) throw new AppError(404, 'Client not found');

    const serviceIds = [...new Set(items.map((i) => i.service_id))];
    const services = await prisma.salonService.findMany({
      where: { id: { in: serviceIds }, is_active: true },
    });
    if (services.length !== serviceIds.length) {
      throw new AppError(404, 'One or more services not found');
    }

    const normalized = items.map((item) => {
      const amount = Number(item.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new AppError(400, 'Each service must have a valid amount');
      }
      return { service_id: item.service_id, amount };
    });

    const subtotal = normalized.reduce((sum, i) => sum + i.amount, 0);
    const tip = Number(data.tip_amount ?? 0);
    const total = subtotal + tip;

    let cash = Number(data.cash_amount ?? 0);
    let card = Number(data.card_amount ?? 0);
    if (data.payment_method === 'CASH') {
      cash = total;
      card = 0;
    } else if (data.payment_method === 'CARD') {
      card = total;
      cash = 0;
    }

    const saleGroupId = randomUUID();
    const saleDate = data.sale_date ? startOfDay(data.sale_date) : new Date();

    const sales = await prisma.$transaction(
      normalized.map((item, index) =>
        prisma.salonSale.create({
          data: {
            sale_group_id: saleGroupId,
            customer_id: data.customer_id,
            service_id: item.service_id,
            employee_id: data.employee_id || null,
            amount: item.amount,
            tip_amount: index === 0 ? tip : 0,
            payment_method: data.payment_method,
            cash_amount: index === 0 ? cash : null,
            card_amount: index === 0 ? card : null,
            notes: data.notes,
            sale_date: saleDate,
            created_by: createdBy,
          },
          include: {
            customer: { select: { id: true, name: true, phone_number: true, mobile_number: true } },
            service: true,
            employee: { select: { id: true, name: true } },
          },
        })
      )
    );

    return {
      sale_group_id: saleGroupId,
      items: sales,
      subtotal,
      tip_amount: tip,
      total_paid: total,
      customer: sales[0]?.customer,
      employee: sales[0]?.employee,
      payment_method: data.payment_method,
      sale_date: saleDate,
    };
  }

  async listSalonSales(filters: { date?: string; from?: string; to?: string; search?: string }) {
    const where: Prisma.SalonSaleWhereInput = {};

    if (filters.date) {
      const day = startOfDay(filters.date);
      const next = new Date(day);
      next.setUTCDate(next.getUTCDate() + 1);
      where.sale_date = { gte: day, lt: next };
    } else if (filters.from || filters.to) {
      where.sale_date = {};
      if (filters.from) (where.sale_date as Prisma.DateTimeFilter).gte = startOfDay(filters.from);
      if (filters.to) {
        const end = startOfDay(filters.to);
        end.setUTCDate(end.getUTCDate() + 1);
        (where.sale_date as Prisma.DateTimeFilter).lt = end;
      }
    }

    if (filters.search?.trim()) {
      const q = filters.search.trim();
      where.customer = {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { phone_number: { contains: q, mode: 'insensitive' } },
          { mobile_number: { contains: q, mode: 'insensitive' } },
        ],
      };
    }

    return prisma.salonSale.findMany({
      where,
      orderBy: { sale_date: 'desc' },
      include: {
        customer: { select: { id: true, name: true, phone_number: true, mobile_number: true } },
        service: true,
        employee: { select: { id: true, name: true } },
      },
    });
  }

  async getSalonDashboard(dateStr?: string) {
    const today = startOfDay(dateStr ?? new Date().toISOString().slice(0, 10));
    const tomorrow = new Date(today);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

    const [appointments, completedToday, todaySales, staff] = await Promise.all([
      prisma.appointment.findMany({
        where: { appointment_date: today, status: { notIn: ['CANCELLED'] } },
        include: {
          customer: { select: { name: true } },
          service: true,
          employee: { select: { name: true } },
          appointment_services: {
            orderBy: { sort_order: 'asc' },
            include: { service: true },
          },
        },
        orderBy: { start_time: 'asc' },
      }),
      prisma.appointment.findMany({
        where: { appointment_date: today, status: 'COMPLETED' },
      }),
      prisma.salonSale.findMany({
        where: { sale_date: { gte: today, lt: tomorrow } },
      }),
      this.listStaff(),
    ]);

    const appointmentRevenue = completedToday.reduce(
      (sum: number, a: { total_paid?: unknown }) => sum + Number(a.total_paid ?? 0),
      0
    );
    const salesRevenue = todaySales.reduce(
      (sum: number, sale: { amount: unknown; tip_amount: unknown }) =>
        sum + Number(sale.amount) + Number(sale.tip_amount),
      0
    );
    const todayRevenue = appointmentRevenue + salesRevenue;

    const staffSummary = staff.map((emp: { id: string; name: string }) => ({
      id: emp.id,
      name: emp.name,
      appointments: appointments.filter(
        (a: { employee_id: string }) => a.employee_id === emp.id
      ),
    }));

    return {
      todayAppointments: appointments,
      todayRevenue,
      pendingCheckouts: appointments.filter(
        (a: { status: string }) => a.status === 'IN_PROGRESS' || a.status === 'SCHEDULED'
      ),
      staffSummary,
      counts: {
        scheduled: appointments.filter((a: { status: string }) => a.status === 'SCHEDULED')
          .length,
        inProgress: appointments.filter((a: { status: string }) => a.status === 'IN_PROGRESS')
          .length,
        completed: appointments.filter((a: { status: string }) => a.status === 'COMPLETED')
          .length,
      },
    };
  }

  isAdminRole(role?: string) {
    return role ? ADMIN_ROLES.includes(role) : false;
  }
}
