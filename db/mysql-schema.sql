-- JalSetu MySQL 8 schema (the API creates the same tables automatically via
-- server/src/db/schema.ts; this file is for DBAs / reviewers and docker init).
CREATE DATABASE IF NOT EXISTS jalsetu CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE jalsetu;

CREATE TABLE IF NOT EXISTS societies (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  locality VARCHAR(80) NOT NULL,
  zone VARCHAR(60) NOT NULL,
  flats INT UNSIGNED NOT NULL,
  sump_capacity_l INT UNSIGNED NOT NULL,
  distance_to_cauvery_point_km DECIMAL(5,1) NOT NULL DEFAULT 2.0,
  join_code VARCHAR(12) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vendors (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  type ENUM('BWSSB_SANCHARI_CAUVERY','PRIVATE') NOT NULL,
  phone VARCHAR(20) NOT NULL,
  service_localities VARCHAR(255) NOT NULL,
  water_source VARCHAR(80) NOT NULL,
  bis_certified TINYINT(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vendor_rates (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vendor_id INT UNSIGNED NOT NULL,
  capacity_l INT UNSIGNED NOT NULL,
  base_price INT UNSIGNED NOT NULL,
  per_km_beyond_2km INT UNSIGNED NOT NULL,
  UNIQUE KEY uq_vendor_capacity (vendor_id, capacity_l),
  CONSTRAINT fk_rates_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('RESIDENT','MANAGER','VENDOR') NOT NULL,
  society_id INT UNSIGNED NULL,
  vendor_id INT UNSIGNED NULL,
  flat_no VARCHAR(20) NULL,
  created_at DATETIME NOT NULL,
  CONSTRAINT fk_users_society FOREIGN KEY (society_id) REFERENCES societies(id),
  CONSTRAINT fk_users_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sump_readings (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  society_id INT UNSIGNED NOT NULL,
  level_l INT UNSIGNED NOT NULL,
  recorded_at DATETIME NOT NULL,
  recorded_by INT UNSIGNED NULL,
  KEY idx_readings_society_time (society_id, recorded_at),
  CONSTRAINT fk_readings_society FOREIGN KEY (society_id) REFERENCES societies(id) ON DELETE CASCADE,
  CONSTRAINT fk_readings_user FOREIGN KEY (recorded_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bookings (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  society_id INT UNSIGNED NOT NULL,
  vendor_id INT UNSIGNED NOT NULL,
  capacity_l INT UNSIGNED NOT NULL,
  distance_km DECIMAL(5,1) NOT NULL,
  quoted_price INT UNSIGNED NOT NULL,
  benchmark_price INT UNSIGNED NOT NULL,
  slot_date DATE NOT NULL,
  slot_window ENUM('MORNING','AFTERNOON','EVENING') NOT NULL,
  status ENUM('REQUESTED','ACCEPTED','DISPATCHED','DELIVERED','REJECTED','CANCELLED') NOT NULL DEFAULT 'REQUESTED',
  delivery_otp CHAR(6) NOT NULL,
  driver_name VARCHAR(80) NULL,
  vehicle_no VARCHAR(20) NULL,
  notes VARCHAR(255) NULL,
  created_by INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL,
  delivered_at DATETIME NULL,
  KEY idx_bookings_society_status (society_id, status),
  KEY idx_bookings_vendor_status (vendor_id, status),
  CONSTRAINT fk_bookings_society FOREIGN KEY (society_id) REFERENCES societies(id),
  CONSTRAINT fk_bookings_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id),
  CONSTRAINT fk_bookings_user FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS complaints (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  society_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  category ENUM('NO_WATER','LOW_PRESSURE','DIRTY_WATER','TANKER_DELAY','OTHER') NOT NULL,
  description VARCHAR(500) NOT NULL,
  status ENUM('OPEN','IN_PROGRESS','RESOLVED') NOT NULL DEFAULT 'OPEN',
  manager_note VARCHAR(255) NULL,
  created_at DATETIME NOT NULL,
  resolved_at DATETIME NULL,
  CONSTRAINT fk_complaints_society FOREIGN KEY (society_id) REFERENCES societies(id),
  CONSTRAINT fk_complaints_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;
