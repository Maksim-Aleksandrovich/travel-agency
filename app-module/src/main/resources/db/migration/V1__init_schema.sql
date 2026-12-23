CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    first_name VARCHAR(255) NOT NULL,
    last_name VARCHAR(255) NOT NULL,
    phone VARCHAR(255),
    role VARCHAR(50) NOT NULL CHECK (role IN ('CLIENT', 'EMPLOYEE', 'ADMIN')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_role_active ON users (role, is_active);

CREATE TABLE IF NOT EXISTS hotels (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
    city VARCHAR(255) NOT NULL,
    country VARCHAR(255) NOT NULL,
    description TEXT
);

CREATE TABLE IF NOT EXISTS meal_types (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(255) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS transport_types (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(255) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS tours (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    destination VARCHAR(255) NOT NULL,
    hotel_id BIGINT REFERENCES hotels(id),
    meal_type_id BIGINT REFERENCES meal_types(id),
    transport_type_id BIGINT REFERENCES transport_types(id),
    price NUMERIC(10, 2) NOT NULL CHECK (price > 0),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_seats INTEGER NOT NULL DEFAULT 15 CHECK (total_seats > 0),
    available_seats INTEGER NOT NULL DEFAULT 15 CHECK (available_seats >= 0 AND available_seats <= total_seats),
    visa_required BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_tour_dates CHECK (end_date > start_date)
);

CREATE INDEX IF NOT EXISTS idx_tours_active ON tours (is_active);
CREATE INDEX IF NOT EXISTS idx_tours_hotel ON tours (hotel_id);
CREATE INDEX IF NOT EXISTS idx_tours_meal ON tours (meal_type_id);
CREATE INDEX IF NOT EXISTS idx_tours_transport ON tours (transport_type_id);
CREATE INDEX IF NOT EXISTS idx_tours_dates ON tours (start_date, end_date);

CREATE TABLE IF NOT EXISTS tour_photos (
    tour_id BIGINT NOT NULL REFERENCES tours(id) ON DELETE CASCADE,
    photo_url TEXT
);

CREATE TABLE IF NOT EXISTS reservations (
    id BIGSERIAL PRIMARY KEY,
    client_id BIGINT NOT NULL REFERENCES users(id),
    tour_id BIGINT NOT NULL REFERENCES tours(id),
    created_by_employee_id BIGINT REFERENCES users(id),
    status VARCHAR(50) NOT NULL CHECK (status IN ('PENDING', 'CONFIRMED', 'PAID', 'CANCELLED', 'COMPLETED')),
    total_price NUMERIC(10, 2) NOT NULL CHECK (total_price >= 0),
    change_request_notes TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reservations_client ON reservations (client_id);
CREATE INDEX IF NOT EXISTS idx_reservations_tour ON reservations (tour_id);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations (status);

CREATE TABLE IF NOT EXISTS tourists (
    id BIGSERIAL PRIMARY KEY,
    reservation_id BIGINT NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
    full_name VARCHAR(255) NOT NULL,
    passport_number VARCHAR(255) NOT NULL,
    birth_date DATE NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tourists_reservation ON tourists (reservation_id);

CREATE TABLE IF NOT EXISTS payments (
    id BIGSERIAL PRIMARY KEY,
    reservation_id BIGINT NOT NULL REFERENCES reservations(id),
    amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
    payment_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    registered_by_user_id BIGINT NOT NULL REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_payments_reservation ON payments (reservation_id);
CREATE INDEX IF NOT EXISTS idx_payments_registered_by ON payments (registered_by_user_id);

CREATE TABLE IF NOT EXISTS documents (
    id BIGSERIAL PRIMARY KEY,
    reservation_id BIGINT NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
    document_type VARCHAR(255) NOT NULL,
    file_path VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_documents_reservation ON documents (reservation_id);

CREATE TABLE IF NOT EXISTS notifications (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read_created ON notifications (user_id, is_read, created_at);
