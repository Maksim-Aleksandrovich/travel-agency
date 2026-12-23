ALTER TABLE notifications
    ADD COLUMN IF NOT EXISTS sender_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS client_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS reservation_id BIGINT REFERENCES reservations(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS tour_id BIGINT REFERENCES tours(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_client_created ON notifications (client_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_sender_created ON notifications (sender_id, created_at);
