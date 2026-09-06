-- ScentGraph seed data — hand-written catalogue of well-known perfumes.
-- Run after 0001_init.sql. Idempotent-ish: uses on conflict do nothing.

-- Houses ---------------------------------------------------------------------

insert into houses (name, slug) values
  ('Dior',                      'dior'),
  ('Chanel',                    'chanel'),
  ('Tom Ford',                  'tom-ford'),
  ('Creed',                     'creed'),
  ('Guerlain',                  'guerlain'),
  ('Yves Saint Laurent',        'yves-saint-laurent'),
  ('Maison Francis Kurkdjian',  'maison-francis-kurkdjian'),
  ('Le Labo',                   'le-labo'),
  ('Jo Malone London',          'jo-malone-london'),
  ('Giorgio Armani',            'giorgio-armani')
on conflict (name) do nothing;

-- Notes ----------------------------------------------------------------------

insert into notes (name, family) values
  ('bergamot', 'citrus'), ('lemon', 'citrus'), ('lime', 'citrus'),
  ('mandarin', 'citrus'), ('grapefruit', 'citrus'), ('neroli', 'citrus'),
  ('rose', 'floral'), ('jasmine', 'floral'), ('iris', 'floral'),
  ('violet', 'floral'), ('peony', 'floral'), ('freesia', 'floral'),
  ('ylang-ylang', 'floral'), ('orange blossom', 'floral'), ('geranium', 'floral'),
  ('lavender', 'aromatic'), ('sage', 'aromatic'), ('basil', 'aromatic'),
  ('sandalwood', 'woody'), ('cedar', 'woody'), ('vetiver', 'woody'),
  ('oud', 'woody'), ('patchouli', 'woody'), ('guaiac wood', 'woody'),
  ('amber', 'amber'), ('ambroxan', 'amber'), ('labdanum', 'amber'),
  ('ambergris', 'amber'), ('incense', 'resinous'), ('myrrh', 'resinous'),
  ('vanilla', 'sweet'), ('tonka bean', 'sweet'), ('praline', 'sweet'),
  ('caramel', 'sweet'), ('cherry', 'fruity'), ('pear', 'fruity'),
  ('pineapple', 'fruity'), ('blackcurrant', 'fruity'), ('apple', 'fruity'),
  ('sea salt', 'marine'), ('musk', 'musky'), ('leather', 'leathery'),
  ('tobacco', 'tobacco'), ('cardamom', 'spicy'), ('pink pepper', 'spicy'),
  ('black pepper', 'spicy'), ('cinnamon', 'spicy'), ('saffron', 'spicy'),
  ('ginger', 'spicy'), ('cumin', 'spicy'), ('birch', 'woody'),
  ('moss', 'green'), ('fig', 'green'), ('lily-of-the-valley', 'floral'),
  ('olive blossom', 'floral'), ('coffee', 'sweet'), ('suede', 'leathery'),
  ('ambrette', 'musky'), ('rosemary', 'aromatic')
on conflict (name) do nothing;

-- Perfumes -------------------------------------------------------------------

insert into perfumes (house_id, name, year, concentration, gender)
select h.id, v.name, v.year, v.concentration, v.gender
from (values
  -- Dior
  ('Dior', 'Sauvage',                    2015, 'EDT',     'masculine'),
  ('Dior', 'Dior Homme Intense',         2011, 'EDP',     'masculine'),
  ('Dior', 'Miss Dior',                  2017, 'EDP',     'feminine'),
  ('Dior', 'J''adore',                   1999, 'EDP',     'feminine'),
  ('Dior', 'Fahrenheit',                 1988, 'EDT',     'masculine'),
  -- Chanel
  ('Chanel', 'Bleu de Chanel',           2010, 'EDP',     'masculine'),
  ('Chanel', 'No. 5',                    1921, 'Parfum',  'feminine'),
  ('Chanel', 'Coco Mademoiselle',        2001, 'EDP',     'feminine'),
  ('Chanel', 'Allure Homme Sport',       2004, 'EDT',     'masculine'),
  ('Chanel', 'Chance',                   2002, 'EDP',     'feminine'),
  -- Tom Ford
  ('Tom Ford', 'Tobacco Vanille',        2007, 'EDP',     'unisex'),
  ('Tom Ford', 'Oud Wood',               2007, 'EDP',     'unisex'),
  ('Tom Ford', 'Black Orchid',           2006, 'EDP',     'unisex'),
  ('Tom Ford', 'Tuscan Leather',         2007, 'EDP',     'unisex'),
  ('Tom Ford', 'Lost Cherry',            2018, 'EDP',     'unisex'),
  -- Creed
  ('Creed', 'Aventus',                   2010, 'EDP',     'masculine'),
  ('Creed', 'Green Irish Tweed',         1985, 'EDP',     'masculine'),
  ('Creed', 'Silver Mountain Water',     1995, 'EDP',     'unisex'),
  ('Creed', 'Millesime Imperial',        1995, 'EDP',     'unisex'),
  ('Creed', 'Viking',                    2017, 'EDP',     'masculine'),
  -- Guerlain
  ('Guerlain', 'Shalimar',               1925, 'EDP',     'feminine'),
  ('Guerlain', 'Mon Guerlain',           2017, 'EDP',     'feminine'),
  ('Guerlain', 'L''Homme Ideal',         2014, 'EDT',     'masculine'),
  ('Guerlain', 'Vetiver',                1961, 'EDT',     'masculine'),
  ('Guerlain', 'La Petite Robe Noire',   2012, 'EDP',     'feminine'),
  -- Yves Saint Laurent
  ('Yves Saint Laurent', 'La Nuit de L''Homme', 2009, 'EDT', 'masculine'),
  ('Yves Saint Laurent', 'Y Eau de Parfum',     2018, 'EDP', 'masculine'),
  ('Yves Saint Laurent', 'Libre',               2019, 'EDP', 'feminine'),
  ('Yves Saint Laurent', 'Black Opium',         2014, 'EDP', 'feminine'),
  ('Yves Saint Laurent', 'L''Homme',            2006, 'EDT', 'masculine'),
  -- Maison Francis Kurkdjian
  ('Maison Francis Kurkdjian', 'Baccarat Rouge 540', 2015, 'EDP', 'unisex'),
  ('Maison Francis Kurkdjian', 'Grand Soir',         2016, 'EDP', 'unisex'),
  ('Maison Francis Kurkdjian', 'Aqua Universalis',   2009, 'EDT', 'unisex'),
  ('Maison Francis Kurkdjian', 'Oud Satin Mood',     2015, 'EDP', 'unisex'),
  ('Maison Francis Kurkdjian', 'Amyris Homme',       2012, 'EDT', 'masculine'),
  -- Le Labo
  ('Le Labo', 'Santal 33',               2011, 'EDP',     'unisex'),
  ('Le Labo', 'Rose 31',                 2006, 'EDP',     'unisex'),
  ('Le Labo', 'Bergamote 22',            2006, 'EDP',     'unisex'),
  ('Le Labo', 'Another 13',              2010, 'EDP',     'unisex'),
  ('Le Labo', 'The Noir 29',             2015, 'EDP',     'unisex'),
  -- Jo Malone London
  ('Jo Malone London', 'Wood Sage & Sea Salt',    2014, 'Cologne', 'unisex'),
  ('Jo Malone London', 'Lime Basil & Mandarin',   1999, 'Cologne', 'unisex'),
  ('Jo Malone London', 'English Pear & Freesia',  2010, 'Cologne', 'feminine'),
  ('Jo Malone London', 'Peony & Blush Suede',     2013, 'Cologne', 'feminine'),
  ('Jo Malone London', 'Myrrh & Tonka',           2016, 'Cologne', 'unisex'),
  -- Giorgio Armani
  ('Giorgio Armani', 'Acqua di Gio',              1996, 'EDT',    'masculine'),
  ('Giorgio Armani', 'Acqua di Gio Profumo',      2015, 'Parfum', 'masculine'),
  ('Giorgio Armani', 'Si',                        2013, 'EDP',    'feminine'),
  ('Giorgio Armani', 'Armani Code',               2004, 'EDT',    'masculine'),
  ('Giorgio Armani', 'My Way',                    2020, 'EDP',    'feminine')
) as v(house, name, year, concentration, gender)
join houses h on h.name = v.house
on conflict (house_id, name) do nothing;

-- Perfume notes ---------------------------------------------------------------

insert into perfume_notes (perfume_id, note_id, position)
select p.id, n.id, v.pos
from (values
  ('Sauvage', 'bergamot', 'top'), ('Sauvage', 'black pepper', 'top'),
  ('Sauvage', 'lavender', 'heart'), ('Sauvage', 'ambroxan', 'base'),
  ('Dior Homme Intense', 'lavender', 'top'), ('Dior Homme Intense', 'iris', 'heart'),
  ('Dior Homme Intense', 'pear', 'heart'), ('Dior Homme Intense', 'vetiver', 'base'),
  ('Miss Dior', 'mandarin', 'top'), ('Miss Dior', 'rose', 'heart'),
  ('Miss Dior', 'peony', 'heart'), ('Miss Dior', 'musk', 'base'),
  ('J''adore', 'ylang-ylang', 'top'), ('J''adore', 'jasmine', 'heart'),
  ('J''adore', 'rose', 'heart'), ('J''adore', 'musk', 'base'),
  ('Fahrenheit', 'mandarin', 'top'), ('Fahrenheit', 'violet', 'heart'),
  ('Fahrenheit', 'leather', 'base'), ('Fahrenheit', 'vetiver', 'base'),

  ('Bleu de Chanel', 'grapefruit', 'top'), ('Bleu de Chanel', 'lemon', 'top'),
  ('Bleu de Chanel', 'incense', 'heart'), ('Bleu de Chanel', 'cedar', 'base'),
  ('No. 5', 'ylang-ylang', 'top'), ('No. 5', 'jasmine', 'heart'),
  ('No. 5', 'rose', 'heart'), ('No. 5', 'sandalwood', 'base'),
  ('Coco Mademoiselle', 'orange blossom', 'top'), ('Coco Mademoiselle', 'rose', 'heart'),
  ('Coco Mademoiselle', 'jasmine', 'heart'), ('Coco Mademoiselle', 'patchouli', 'base'),
  ('Allure Homme Sport', 'mandarin', 'top'), ('Allure Homme Sport', 'black pepper', 'heart'),
  ('Allure Homme Sport', 'tonka bean', 'base'), ('Allure Homme Sport', 'cedar', 'base'),
  ('Chance', 'pink pepper', 'top'), ('Chance', 'jasmine', 'heart'),
  ('Chance', 'iris', 'heart'), ('Chance', 'patchouli', 'base'),

  ('Tobacco Vanille', 'tobacco', 'top'), ('Tobacco Vanille', 'vanilla', 'heart'),
  ('Tobacco Vanille', 'tonka bean', 'base'), ('Tobacco Vanille', 'caramel', 'base'),
  ('Oud Wood', 'cardamom', 'top'), ('Oud Wood', 'oud', 'heart'),
  ('Oud Wood', 'sandalwood', 'heart'), ('Oud Wood', 'vanilla', 'base'),
  ('Black Orchid', 'blackcurrant', 'top'), ('Black Orchid', 'jasmine', 'heart'),
  ('Black Orchid', 'patchouli', 'base'), ('Black Orchid', 'vanilla', 'base'),
  ('Tuscan Leather', 'saffron', 'top'), ('Tuscan Leather', 'jasmine', 'heart'),
  ('Tuscan Leather', 'leather', 'base'), ('Tuscan Leather', 'amber', 'base'),
  ('Lost Cherry', 'cherry', 'top'), ('Lost Cherry', 'rose', 'heart'),
  ('Lost Cherry', 'tonka bean', 'base'), ('Lost Cherry', 'sandalwood', 'base'),

  ('Aventus', 'pineapple', 'top'), ('Aventus', 'bergamot', 'top'),
  ('Aventus', 'birch', 'heart'), ('Aventus', 'musk', 'base'),
  ('Green Irish Tweed', 'lemon', 'top'), ('Green Irish Tweed', 'violet', 'heart'),
  ('Green Irish Tweed', 'sandalwood', 'base'), ('Green Irish Tweed', 'ambergris', 'base'),
  ('Silver Mountain Water', 'bergamot', 'top'), ('Silver Mountain Water', 'blackcurrant', 'heart'),
  ('Silver Mountain Water', 'musk', 'base'), ('Silver Mountain Water', 'sandalwood', 'base'),
  ('Millesime Imperial', 'sea salt', 'top'), ('Millesime Imperial', 'lemon', 'top'),
  ('Millesime Imperial', 'iris', 'heart'), ('Millesime Imperial', 'musk', 'base'),
  ('Viking', 'bergamot', 'top'), ('Viking', 'black pepper', 'heart'),
  ('Viking', 'vetiver', 'base'), ('Viking', 'sandalwood', 'base'),

  ('Shalimar', 'bergamot', 'top'), ('Shalimar', 'iris', 'heart'),
  ('Shalimar', 'vanilla', 'base'), ('Shalimar', 'incense', 'base'),
  ('Mon Guerlain', 'lavender', 'top'), ('Mon Guerlain', 'jasmine', 'heart'),
  ('Mon Guerlain', 'vanilla', 'base'), ('Mon Guerlain', 'sandalwood', 'base'),
  ('L''Homme Ideal', 'lemon', 'top'), ('L''Homme Ideal', 'cinnamon', 'heart'),
  ('L''Homme Ideal', 'tonka bean', 'base'), ('L''Homme Ideal', 'leather', 'base'),
  ('Vetiver', 'lemon', 'top'), ('Vetiver', 'tobacco', 'heart'),
  ('Vetiver', 'vetiver', 'base'), ('Vetiver', 'black pepper', 'base'),
  ('La Petite Robe Noire', 'cherry', 'top'), ('La Petite Robe Noire', 'rose', 'heart'),
  ('La Petite Robe Noire', 'vanilla', 'base'), ('La Petite Robe Noire', 'patchouli', 'base'),

  ('La Nuit de L''Homme', 'cardamom', 'top'), ('La Nuit de L''Homme', 'lavender', 'heart'),
  ('La Nuit de L''Homme', 'cedar', 'heart'), ('La Nuit de L''Homme', 'tonka bean', 'base'),
  ('Y Eau de Parfum', 'apple', 'top'), ('Y Eau de Parfum', 'ginger', 'top'),
  ('Y Eau de Parfum', 'sage', 'heart'), ('Y Eau de Parfum', 'tonka bean', 'base'),
  ('Libre', 'lavender', 'top'), ('Libre', 'orange blossom', 'heart'),
  ('Libre', 'vanilla', 'base'), ('Libre', 'musk', 'base'),
  ('Black Opium', 'pink pepper', 'top'), ('Black Opium', 'coffee', 'heart'),
  ('Black Opium', 'jasmine', 'heart'), ('Black Opium', 'vanilla', 'base'),
  ('L''Homme', 'ginger', 'top'), ('L''Homme', 'violet', 'heart'),
  ('L''Homme', 'cedar', 'base'), ('L''Homme', 'tonka bean', 'base'),

  ('Baccarat Rouge 540', 'saffron', 'top'), ('Baccarat Rouge 540', 'jasmine', 'top'),
  ('Baccarat Rouge 540', 'amber', 'heart'), ('Baccarat Rouge 540', 'cedar', 'base'),
  ('Grand Soir', 'amber', 'top'), ('Grand Soir', 'labdanum', 'heart'),
  ('Grand Soir', 'tonka bean', 'base'), ('Grand Soir', 'vanilla', 'base'),
  ('Aqua Universalis', 'bergamot', 'top'), ('Aqua Universalis', 'lemon', 'top'),
  ('Aqua Universalis', 'lily-of-the-valley', 'heart'), ('Aqua Universalis', 'musk', 'base'),
  ('Oud Satin Mood', 'oud', 'top'), ('Oud Satin Mood', 'rose', 'heart'),
  ('Oud Satin Mood', 'vanilla', 'base'), ('Oud Satin Mood', 'violet', 'heart'),
  ('Amyris Homme', 'rosemary', 'top'), ('Amyris Homme', 'iris', 'heart'),
  ('Amyris Homme', 'tonka bean', 'base'), ('Amyris Homme', 'vanilla', 'base'),

  ('Santal 33', 'cardamom', 'top'), ('Santal 33', 'iris', 'heart'),
  ('Santal 33', 'sandalwood', 'base'), ('Santal 33', 'leather', 'base'),
  ('Rose 31', 'rose', 'top'), ('Rose 31', 'cumin', 'heart'),
  ('Rose 31', 'cedar', 'base'), ('Rose 31', 'guaiac wood', 'base'),
  ('Bergamote 22', 'bergamot', 'top'), ('Bergamote 22', 'grapefruit', 'top'),
  ('Bergamote 22', 'orange blossom', 'heart'), ('Bergamote 22', 'musk', 'base'),
  ('Another 13', 'ambroxan', 'top'), ('Another 13', 'pear', 'heart'),
  ('Another 13', 'musk', 'base'), ('Another 13', 'moss', 'base'),
  ('The Noir 29', 'bergamot', 'top'), ('The Noir 29', 'fig', 'heart'),
  ('The Noir 29', 'tobacco', 'base'), ('The Noir 29', 'vetiver', 'base'),

  ('Wood Sage & Sea Salt', 'sea salt', 'top'), ('Wood Sage & Sea Salt', 'sage', 'heart'),
  ('Wood Sage & Sea Salt', 'ambrette', 'base'), ('Wood Sage & Sea Salt', 'musk', 'base'),
  ('Lime Basil & Mandarin', 'lime', 'top'), ('Lime Basil & Mandarin', 'mandarin', 'top'),
  ('Lime Basil & Mandarin', 'basil', 'heart'), ('Lime Basil & Mandarin', 'vetiver', 'base'),
  ('English Pear & Freesia', 'pear', 'top'), ('English Pear & Freesia', 'freesia', 'heart'),
  ('English Pear & Freesia', 'patchouli', 'base'), ('English Pear & Freesia', 'musk', 'base'),
  ('Peony & Blush Suede', 'apple', 'top'), ('Peony & Blush Suede', 'peony', 'heart'),
  ('Peony & Blush Suede', 'rose', 'heart'), ('Peony & Blush Suede', 'suede', 'base'),
  ('Myrrh & Tonka', 'lavender', 'top'), ('Myrrh & Tonka', 'myrrh', 'heart'),
  ('Myrrh & Tonka', 'tonka bean', 'base'), ('Myrrh & Tonka', 'vanilla', 'base'),

  ('Acqua di Gio', 'bergamot', 'top'), ('Acqua di Gio', 'neroli', 'top'),
  ('Acqua di Gio', 'jasmine', 'heart'), ('Acqua di Gio', 'musk', 'base'),
  ('Acqua di Gio Profumo', 'bergamot', 'top'), ('Acqua di Gio Profumo', 'incense', 'heart'),
  ('Acqua di Gio Profumo', 'sage', 'heart'), ('Acqua di Gio Profumo', 'patchouli', 'base'),
  ('Si', 'blackcurrant', 'top'), ('Si', 'rose', 'heart'),
  ('Si', 'vanilla', 'base'), ('Si', 'patchouli', 'base'),
  ('Armani Code', 'lemon', 'top'), ('Armani Code', 'olive blossom', 'heart'),
  ('Armani Code', 'guaiac wood', 'base'), ('Armani Code', 'tonka bean', 'base'),
  ('My Way', 'orange blossom', 'top'), ('My Way', 'jasmine', 'heart'),
  ('My Way', 'vanilla', 'base'), ('My Way', 'cedar', 'base')
) as v(perfume, note, pos)
join perfumes p on p.name = v.perfume
join notes n on n.name = v.note
on conflict do nothing;
