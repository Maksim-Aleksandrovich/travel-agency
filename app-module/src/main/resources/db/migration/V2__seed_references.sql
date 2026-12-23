INSERT INTO meal_types (code, name) VALUES
    ('RO', 'Без питания (Room Only)'),
    ('BB', 'Завтраки (Bed & Breakfast)'),
    ('HB', 'Полупансион (Half Board)'),
    ('FB', 'Полный пансион (Full Board)'),
    ('AI', 'Всё включено (All Inclusive)')
ON CONFLICT (code) DO NOTHING;

INSERT INTO transport_types (code, name) VALUES
    ('FLIGHT', 'Авиаперелёт'),
    ('BUS', 'Автобус'),
    ('TRAIN', 'Поезд'),
    ('SELF', 'Самостоятельно')
ON CONFLICT (code) DO NOTHING;
