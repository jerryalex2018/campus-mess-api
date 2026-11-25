CREATE TABLE meal_sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  `key` VARCHAR(20) NOT NULL UNIQUE,
  label VARCHAR(50) NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL
) ENGINE=InnoDB;

CREATE TABLE students (
  id INT AUTO_INCREMENT PRIMARY KEY,
  national_id_enc VARCHAR(512) NOT NULL,
  national_id_hash CHAR(64) NOT NULL UNIQUE,
  reg_number VARCHAR(32) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('student','staff','admin') NOT NULL DEFAULT 'student',
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  approval_due_at DATETIME NULL,
  approved_at DATETIME NULL,
  approved_by INT NULL,
  rejection_reason VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_students_status_due (status, approval_due_at)
) ENGINE=InnoDB;

CREATE TABLE wallets (
  student_id INT PRIMARY KEY,
  balance INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_wallet_student FOREIGN KEY (student_id) REFERENCES students(id),
  CONSTRAINT chk_balance_nonneg CHECK (balance >= 0)
) ENGINE=InnoDB;

CREATE TABLE wallet_transactions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  type ENUM('credit','debit') NOT NULL,
  amount INT NOT NULL,
  balance_after INT NOT NULL,
  ref VARCHAR(64) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_tx_ref (ref),                       -- a credit or debit can only be written once
  INDEX idx_tx_student_created (student_id, created_at),
  CONSTRAINT fk_tx_student FOREIGN KEY (student_id) REFERENCES students(id)
) ENGINE=InnoDB;

CREATE TABLE topups (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  amount INT NOT NULL,
  status ENUM('pending','success','failed') NOT NULL DEFAULT 'pending',
  checkout_request_id VARCHAR(64) NULL UNIQUE,
  mpesa_receipt VARCHAR(32) NULL UNIQUE,
  phone VARCHAR(20) NULL,
  mpesa_time VARCHAR(20) NULL,
  failure_reason VARCHAR(255) NULL,
  idempotency_key VARCHAR(64) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_topup_idem (student_id, idempotency_key),
  CONSTRAINT fk_topup_student FOREIGN KEY (student_id) REFERENCES students(id)
) ENGINE=InnoDB;

CREATE TABLE dishes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  description VARCHAR(255) NULL,
  price INT NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  image_url VARCHAR(500) NULL,
  image_key VARCHAR(255) NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_price_nonneg CHECK (price >= 0)
) ENGINE=InnoDB;

CREATE TABLE menu_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  date DATE NOT NULL,
  session_id INT NOT NULL,
  dish_id INT NOT NULL,
  availability_level TINYINT UNSIGNED NOT NULL DEFAULT 100,
  availability_updated_at TIMESTAMP NULL,
  availability_updated_by INT NULL,
  UNIQUE KEY uq_menu_item (date, session_id, dish_id),
  INDEX idx_menu_date_session (date, session_id),
  CONSTRAINT chk_availability_level CHECK (availability_level IN (0, 10, 20, 30, 50, 70, 100)),
  CONSTRAINT fk_menu_session FOREIGN KEY (session_id) REFERENCES meal_sessions(id),
  CONSTRAINT fk_menu_dish FOREIGN KEY (dish_id) REFERENCES dishes(id)
) ENGINE=InnoDB;

CREATE TABLE availability_log (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  menu_item_id INT NOT NULL,
  from_level TINYINT UNSIGNED NOT NULL,
  to_level TINYINT UNSIGNED NOT NULL,
  admin_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_avail_item_created (menu_item_id, created_at),
  CONSTRAINT fk_avail_item FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
) ENGINE=InnoDB;

CREATE TABLE meals (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  session_id INT NOT NULL,
  created_by_staff INT NOT NULL,
  total INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_meal_student FOREIGN KEY (student_id) REFERENCES students(id),
  CONSTRAINT fk_meal_session FOREIGN KEY (session_id) REFERENCES meal_sessions(id)
) ENGINE=InnoDB;

CREATE TABLE meal_items (
  meal_id BIGINT NOT NULL,
  dish_id INT NOT NULL,
  qty INT NOT NULL,
  unit_price INT NOT NULL,
  PRIMARY KEY (meal_id, dish_id),
  CONSTRAINT fk_mealitem_meal FOREIGN KEY (meal_id) REFERENCES meals(id),
  CONSTRAINT fk_mealitem_dish FOREIGN KEY (dish_id) REFERENCES dishes(id)
) ENGINE=InnoDB;

CREATE TABLE approval_actions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  admin_id INT NOT NULL,
  action ENUM('approve','reject') NOT NULL,
  reason VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_approval_student FOREIGN KEY (student_id) REFERENCES students(id),
  CONSTRAINT fk_approval_admin FOREIGN KEY (admin_id) REFERENCES students(id)
) ENGINE=InnoDB;

CREATE TABLE admin_notifications (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  type ENUM('signup','topup','overdue') NOT NULL,
  ref_id BIGINT NOT NULL,
  payload JSON NOT NULL,
  sent TINYINT(1) NOT NULL DEFAULT 0,
  attempts INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_sent_attempts (sent, attempts)
) ENGINE=InnoDB;