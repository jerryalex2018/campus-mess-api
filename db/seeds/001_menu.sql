INSERT IGNORE INTO meal_sessions (`key`, label, start_time, end_time) VALUES
  ('morning', 'Breakfast', '10:00:00', '11:00:00'),
  ('lunch',   'Lunch',     '12:00:00', '14:00:00'),
  ('dinner',  'Dinner',    '18:00:00', '19:30:00');

INSERT IGNORE INTO dishes (name, description, price) VALUES
  ('Mandazi & Kenyan Tea', 'Two fresh mandazi with spiced milk tea', 80),
  ('Spanish Omelette',     'Two eggs, tomato, onion and toast',      150),
  ('Sweet Potato Plate',   'Boiled sweet potato with tea',           120),
  ('Beef Stew & Ugali',    'Slow-cooked beef, greens and ugali',     250),
  ('Rice & Green Grams',   'Steamed rice, ndengu and kachumbari',    180),
  ('Chapati & Beans',      'Two chapati with seasoned beans',        160),
  ('Chicken Pilau',        'Fragrant pilau, chicken and fresh salsa', 280),
  ('Ugali & Sukuma',       'Ugali, sautéed greens and avocado',      140),
  ('Githeri Special',      'Maize, beans, vegetables and avocado',   170);

-- Today's menu. CURDATE() uses the database clock. Replace it with a fixed date
-- such as '2026-11-26' if you want to seed a specific day.
INSERT IGNORE INTO menu_items (date, session_id, dish_id)
SELECT CURDATE(), ms.id, d.id
FROM (
  SELECT 'morning' AS skey, 'Mandazi & Kenyan Tea' AS dname
  UNION ALL SELECT 'morning', 'Spanish Omelette'
  UNION ALL SELECT 'morning', 'Sweet Potato Plate'
  UNION ALL SELECT 'lunch',   'Beef Stew & Ugali'
  UNION ALL SELECT 'lunch',   'Rice & Green Grams'
  UNION ALL SELECT 'lunch',   'Chapati & Beans'
  UNION ALL SELECT 'dinner',  'Chicken Pilau'
  UNION ALL SELECT 'dinner',  'Ugali & Sukuma'
  UNION ALL SELECT 'dinner',  'Githeri Special'
) m
JOIN meal_sessions ms ON ms.`key` = m.skey
JOIN dishes d ON d.name = m.dname;