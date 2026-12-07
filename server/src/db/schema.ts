import { Knex } from 'knex';

export const ROLES = ['RESIDENT', 'MANAGER', 'VENDOR'] as const;
export type Role = (typeof ROLES)[number];

export const BOOKING_STATUSES = ['REQUESTED', 'ACCEPTED', 'DISPATCHED', 'DELIVERED', 'REJECTED', 'CANCELLED'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const COMPLAINT_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED'] as const;
export const COMPLAINT_CATEGORIES = ['NO_WATER', 'LOW_PRESSURE', 'DIRTY_WATER', 'TANKER_DELAY', 'OTHER'] as const;

/** Creates all tables (idempotent). Mirrors db/mysql-schema.sql. */
export async function createSchema(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('societies'))) {
    await knex.schema.createTable('societies', (t) => {
      t.increments('id').primary();
      t.string('name', 120).notNullable();
      t.string('locality', 80).notNullable();
      t.string('zone', 60).notNullable();
      t.integer('flats').unsigned().notNullable();
      t.integer('sump_capacity_l').unsigned().notNullable();
      t.decimal('distance_to_cauvery_point_km', 5, 1).notNullable().defaultTo(2);
      t.string('join_code', 12).notNullable().unique();
    });
  }
  if (!(await knex.schema.hasTable('vendors'))) {
    await knex.schema.createTable('vendors', (t) => {
      t.increments('id').primary();
      t.string('name', 120).notNullable();
      t.enu('type', ['BWSSB_SANCHARI_CAUVERY', 'PRIVATE']).notNullable();
      t.string('phone', 20).notNullable();
      t.string('service_localities', 255).notNullable();
      t.string('water_source', 80).notNullable();
      t.boolean('bis_certified').notNullable().defaultTo(false);
    });
  }
  if (!(await knex.schema.hasTable('vendor_rates'))) {
    await knex.schema.createTable('vendor_rates', (t) => {
      t.increments('id').primary();
      t.integer('vendor_id').unsigned().notNullable().references('vendors.id').onDelete('CASCADE');
      t.integer('capacity_l').unsigned().notNullable();
      t.integer('base_price').unsigned().notNullable();
      t.integer('per_km_beyond_2km').unsigned().notNullable();
      t.unique(['vendor_id', 'capacity_l']);
    });
  }
  if (!(await knex.schema.hasTable('users'))) {
    await knex.schema.createTable('users', (t) => {
      t.increments('id').primary();
      t.string('name', 100).notNullable();
      t.string('email', 160).notNullable().unique();
      t.string('password_hash', 100).notNullable();
      t.enu('role', ROLES as unknown as string[]).notNullable();
      t.integer('society_id').unsigned().nullable().references('societies.id');
      t.integer('vendor_id').unsigned().nullable().references('vendors.id');
      t.string('flat_no', 20).nullable();
      t.dateTime('created_at').notNullable();
    });
  }
  if (!(await knex.schema.hasTable('sump_readings'))) {
    await knex.schema.createTable('sump_readings', (t) => {
      t.increments('id').primary();
      t.integer('society_id').unsigned().notNullable().references('societies.id').onDelete('CASCADE');
      t.integer('level_l').unsigned().notNullable();
      t.dateTime('recorded_at').notNullable();
      t.integer('recorded_by').unsigned().nullable().references('users.id');
      t.index(['society_id', 'recorded_at']);
    });
  }
  if (!(await knex.schema.hasTable('bookings'))) {
    await knex.schema.createTable('bookings', (t) => {
      t.increments('id').primary();
      t.integer('society_id').unsigned().notNullable().references('societies.id');
      t.integer('vendor_id').unsigned().notNullable().references('vendors.id');
      t.integer('capacity_l').unsigned().notNullable();
      t.decimal('distance_km', 5, 1).notNullable();
      t.integer('quoted_price').unsigned().notNullable();
      t.integer('benchmark_price').unsigned().notNullable();
      t.date('slot_date').notNullable();
      t.enu('slot_window', ['MORNING', 'AFTERNOON', 'EVENING']).notNullable();
      t.enu('status', BOOKING_STATUSES as unknown as string[]).notNullable().defaultTo('REQUESTED');
      t.string('delivery_otp', 6).notNullable();
      t.string('driver_name', 80).nullable();
      t.string('vehicle_no', 20).nullable();
      t.string('notes', 255).nullable();
      t.integer('created_by').unsigned().notNullable().references('users.id');
      t.dateTime('created_at').notNullable();
      t.dateTime('delivered_at').nullable();
      t.index(['society_id', 'status']);
      t.index(['vendor_id', 'status']);
    });
  }
  if (!(await knex.schema.hasTable('complaints'))) {
    await knex.schema.createTable('complaints', (t) => {
      t.increments('id').primary();
      t.integer('society_id').unsigned().notNullable().references('societies.id');
      t.integer('user_id').unsigned().notNullable().references('users.id');
      t.enu('category', COMPLAINT_CATEGORIES as unknown as string[]).notNullable();
      t.string('description', 500).notNullable();
      t.enu('status', COMPLAINT_STATUSES as unknown as string[]).notNullable().defaultTo('OPEN');
      t.string('manager_note', 255).nullable();
      t.dateTime('created_at').notNullable();
      t.dateTime('resolved_at').nullable();
    });
  }
}

export async function dropSchema(knex: Knex): Promise<void> {
  for (const table of ['complaints', 'bookings', 'sump_readings', 'users', 'vendor_rates', 'vendors', 'societies']) {
    await knex.schema.dropTableIfExists(table);
  }
}
