INSERT IGNORE INTO meal_sessions (`key`, label, start_time, end_time) VALUES
  ('morning', 'Breakfast', '10:00:00', '11:00:00'),
  ('lunch',   'Lunch',     '12:00:00', '14:00:00'),
  ('dinner',  'Dinner',    '18:00:00', '19:30:00');

-- Deactivate dishes from the earlier menu. Their history stays intact.
UPDATE dishes SET active = 0
 WHERE name IN ('Mandazi & Kenyan Tea', 'Spanish Omelette', 'Sweet Potato Plate',
                'Beef Stew & Ugali', 'Rice & Green Grams', 'Chapati & Beans',
                'Chicken Pilau', 'Ugali & Sukuma', 'Githeri Special');

INSERT IGNORE INTO dishes (name, description, price, active) VALUES
  ('Mandazi',           'Fresh mandazi',                 15, 1),
  ('Black Tea',         'Per cup',                       25, 1),
  ('White Tea',         'Per cup',                       15, 1),
  ('Bread Toast',       'Per toast',                     15, 1),
  ('Beef Stew',         'Per dish',                      70, 1),
  ('Beans Stew',        'Per dish',                      45, 1),
  ('Green Grams (Dengu)','Per dish',                     30, 1),
  ('White Rice',        'Per dish',                      30, 1),
  ('Pilau',             'Per dish',                      35, 1),
  ('Cabbage',           'Per dish',                      20, 1),
  ('Sukuma Wiki',       'Per dish',                      30, 1),
  ('Ugali',             'Per dish',                      20, 1),
  ('Chapati',           'Per piece',                     20, 1),
  ('Matumbo Stew',      'Per dish',                      50, 1);

-- Today's menu. Breakfast: items sold separately.
INSERT IGNORE INTO menu_items (date, session_id, dish_id)
SELECT CURDATE(), ms.id, d.id
FROM (
  SELECT 'morning' AS skey, 'Mandazi' AS dname
  UNION ALL SELECT 'morning', 'Black Tea'
  UNION ALL SELECT 'morning', 'White Tea'
  UNION ALL SELECT 'morning', 'Bread Toast'
  UNION ALL SELECT 'lunch', 'Beef Stew'
  UNION ALL SELECT 'lunch', 'Beans Stew'
  UNION ALL SELECT 'lunch', 'Green Grams (Dengu)'
  UNION ALL SELECT 'lunch', 'White Rice'
  UNION ALL SELECT 'lunch', 'Pilau'
  UNION ALL SELECT 'lunch', 'Cabbage'
  UNION ALL SELECT 'lunch', 'Sukuma Wiki'
  UNION ALL SELECT 'lunch', 'Ugali'
  UNION ALL SELECT 'lunch', 'Chapati'
  UNION ALL SELECT 'lunch', 'Matumbo Stew'
  UNION ALL SELECT 'dinner', 'Beef Stew'
  UNION ALL SELECT 'dinner', 'Beans Stew'
  UNION ALL SELECT 'dinner', 'Green Grams (Dengu)'
  UNION ALL SELECT 'dinner', 'White Rice'
  UNION ALL SELECT 'dinner', 'Pilau'
  UNION ALL SELECT 'dinner', 'Cabbage'
  UNION ALL SELECT 'dinner', 'Sukuma Wiki'
  UNION ALL SELECT 'dinner', 'Ugali'
  UNION ALL SELECT 'dinner', 'Chapati'
  UNION ALL SELECT 'dinner', 'Matumbo Stew'
) m
JOIN meal_sessions ms ON ms.`key` = m.skey
JOIN dishes d ON d.name = m.dname AND d.active = 1;