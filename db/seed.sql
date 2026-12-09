-- =============================================================================
-- Demo data (T-10, T-42, T-46, T-55, T-57). Runs after db/schema.sql: npm run db:reset.
-- The tests start from schema.sql and create their own data. The only exception is
-- tests/integration/seed-demo-data.test.ts, which loads this file to check the demo data (T-57).
--
-- Demo accounts (all verified). Password of every account: Lagun-demo-2026
--   admin@lagun.test           administrator
--   adoptante@lagun.test       adopter "Ane Etxeberria"
--   cansolo@lagun.test         shelter "Can Solo", validated: the demo shelter account
--   nakama@lagun.test          shelter "Nakama", validated
--   parqueamigazo@lagun.test   shelter "Parque Amigazo", validated
--   dogwarts@lagun.test        shelter "Dogwarts", validated
--   entrebigotes@lagun.test    shelter "Entre Bigotes", validated
--   bambu@lagun.test           shelter "Bambú", validated
--   refugiopatitas@lagun.test  shelter "Refugio Patitas", validated
--   iker@lagun.test            adopter "Iker Goikoetxea"
--   lucia@lagun.test, mikel@lagun.test, nerea@lagun.test, jon@lagun.test
--                              fictitious adopters (T-64): they only appear in the adoption history
--   patasunidas@lagun.test     shelter "Patas Unidas", waiting for the administrator's validation
--
-- The hash was generated with: node scripts/hash-password.ts "Lagun-demo-2026"
-- To change the password, generate a new hash and replace it below.
--
-- What each account finds:
--   adoptante@lagun.test      visited Pistacho (Can Solo) 5 days ago and can apply to adopt
--                             him; a confirmed visit to Diana (Nakama) in 3 days; a request
--                             for Paprika (Parque Amigazo) waiting for an answer; favourites;
--                             4 pets left to rate in discover mode; chats.
--   iker@lagun.test           visited Pistacho 20 days ago and has already applied to adopt
--                             him; cancelled a visit to Paco (Nakama) and reported Nakama.
--   cansolo@lagun.test        Iker's adoption request, Ane's completed visit, chats.
--   nakama@lagun.test         Ane's confirmed visit in its calendar.
--   parqueamigazo@lagun.test  Ane's pending visit request, to confirm or reject.
--   admin@lagun.test          Patas Unidas to validate, Iker's open incident, the activity log.
--   Adoption history (T-64): Mis mascotas > Adopciones of Can Solo shows Shiro (returned) and,
--   from last year, Rocky; Dogwarts delivered Gandalf and Entre Bigotes delivered Chewbacca.
--   Rocky, Gandalf and Chewbacca are ADOPTED; Shiro is AVAILABLE again after his return.
--
-- Dates (T-57): every date is relative to the day the seed runs. Past events happen on
-- previous days at a fixed Madrid time (pg_temp.madrid), so they are always in the past
-- and in daytime, whatever the time of the reset. Rows are inserted in chronological
-- order, because the chat and the activity log sort by id.
--
-- Timing (T-55): Ane's pending request to Paprika is created 5 minutes before the reset,
-- and the shelter has 24 h to answer it (RN-94). So it can be confirmed or rejected for
-- about 23 h 55 min after npm run db:reset; then the job of RN-95 expires it. A reset the
-- evening before the demo is fine; for a demo more than a day later, reset again.
-- =============================================================================

-- This file is UTF-8: psql must not read it with the console's code page (WIN1252).
SET client_encoding = 'UTF8';

BEGIN;

-- The moment `day` days from today (a negative number: days ago) at `t`, Madrid time.
CREATE FUNCTION pg_temp.madrid(day int, t time) RETURNS timestamptz LANGUAGE sql STABLE
RETURN ((now() AT TIME ZONE 'Europe/Madrid')::date + day + t) AT TIME ZONE 'Europe/Madrid';

-- Days elapsed since 1 January of this year (Madrid): the adoption history of T-64 needs one
-- delivery in the previous year, so that the screen shows two groups of years.
CREATE FUNCTION pg_temp.since_new_year() RETURNS int LANGUAGE sql STABLE
RETURN ((now() AT TIME ZONE 'Europe/Madrid')::date - date_trunc('year', now() AT TIME ZONE 'Europe/Madrid')::date);

-- T-64: the day of the visits of Gandalf (Dogwarts opens from Wednesday to Sunday) and of
-- Chewbacca (Entre Bigotes opens from Monday to Saturday), moved to the next open day.
CREATE FUNCTION pg_temp.dogwarts_day() RETURNS int LANGUAGE sql STABLE
RETURN -11 + CASE extract(isodow FROM (now() AT TIME ZONE 'Europe/Madrid')::date - 11) WHEN 1 THEN 2 WHEN 2 THEN 1 ELSE 0 END;
CREATE FUNCTION pg_temp.bigotes_day() RETURNS int LANGUAGE sql STABLE
RETURN -12 + CASE extract(isodow FROM (now() AT TIME ZONE 'Europe/Madrid')::date - 12) WHEN 7 THEN 1 ELSE 0 END;

-- formatDateTime() of notification-templates.ts: "3 de diciembre de 2026 a las 10:00", Madrid time.
CREATE FUNCTION pg_temp.es_datetime(t timestamptz) RETURNS text LANGUAGE sql STABLE
RETURN extract(day FROM t AT TIME ZONE 'Europe/Madrid')::int || ' de '
    || (ARRAY['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
              'septiembre', 'octubre', 'noviembre', 'diciembre'])[extract(month FROM t AT TIME ZONE 'Europe/Madrid')::int]
    || ' de ' || extract(year FROM t AT TIME ZONE 'Europe/Madrid')::int
    || ' a las ' || extract(hour FROM t AT TIME ZONE 'Europe/Madrid')::int
    || ':' || to_char(t AT TIME ZONE 'Europe/Madrid', 'MI');

-- -----------------------------------------------------------------------------
-- Accounts, shelters and pets (T-10, T-46). The images live in db/seed-photos/ and
-- npm run db:reset copies them to uploads/seed/, keeping their folders; the rows
-- below point there.
-- -----------------------------------------------------------------------------

INSERT INTO "App_user" (email, password_hash, role, email_verified_at, terms_accepted_at, created_at)
SELECT email, '$argon2id$v=19$m=19456,t=2,p=1$MbyFPFJQLwNBv+G35ujGXA$VLOWtIsSo4xMxyvj2zrhnnlpIwsUXRgomZ4bynQeBOk', role,
       signed_up + interval '5 minutes', signed_up, signed_up
FROM (VALUES
  ('admin@lagun.test',         'ADMIN',   pg_temp.madrid(-pg_temp.since_new_year() - 200, '09:00')),   -- before the adoption history of T-64
  ('cansolo@lagun.test',       'SHELTER', pg_temp.madrid(-pg_temp.since_new_year() - 150, '11:20')),
  ('nakama@lagun.test',        'SHELTER', pg_temp.madrid(-37, '18:05')),
  ('parqueamigazo@lagun.test', 'SHELTER', pg_temp.madrid(-36, '12:40')),
  ('dogwarts@lagun.test',      'SHELTER', pg_temp.madrid(-31, '10:15')),
  ('entrebigotes@lagun.test',  'SHELTER', pg_temp.madrid(-30, '17:50')),
  ('bambu@lagun.test',         'SHELTER', pg_temp.madrid(-25, '09:30')),
  ('refugiopatitas@lagun.test','SHELTER', pg_temp.madrid(-22, '19:00')),
  ('iker@lagun.test',          'ADOPTER', pg_temp.madrid(-28, '20:30')),
  ('adoptante@lagun.test',     'ADOPTER', pg_temp.madrid(-12, '19:10')),
  -- T-64: fictitious adopters of the adoption history (Lucía signed up the year before).
  ('lucia@lagun.test',         'ADOPTER', pg_temp.madrid(-pg_temp.since_new_year() - 100, '19:00')),
  ('mikel@lagun.test',         'ADOPTER', pg_temp.madrid(-26, '20:00')),
  ('nerea@lagun.test',         'ADOPTER', pg_temp.madrid(-24, '19:30')),
  ('jon@lagun.test',           'ADOPTER', pg_temp.madrid(-27, '19:45')),
  ('patasunidas@lagun.test',   'SHELTER', pg_temp.madrid(-2,  '17:40'))
) AS demo (email, role, signed_up);

INSERT INTO "Shelter" (user_id, name, cif, description, logo_path, address, province_id, locality, phone,
                       contact_email, website, opening_hours, validation_status, validated_at)
SELECT u.id, s.name, s.cif, s.description, s.logo, s.address, s.province, s.locality, s.phone,
       s.contact, s.website, s.hours, CASE WHEN s.validated_at IS NULL THEN 'PENDING' ELSE 'VALIDATED' END,
       s.validated_at
FROM (VALUES
  ('cansolo@lagun.test', 'Can Solo', 'G48123457',
   'Refugio de perros en Bilbao desde 2011. Quince voluntarios cuidan cada día de unos cuarenta perros, y damos prioridad a los mayores y a los que llevan más tiempo esperando. No buscamos la casa perfecta, sino la familia adecuada para cada uno.',
   '/uploads/seed/logos/can-solo.png', 'Calle Zabalbide 21', 48, 'Bilbao', '944123457',
   'hola@cansolo.test', 'https://cansolo.test', 'Todos los días, de 10:00 a 13:30', pg_temp.madrid(-pg_temp.since_new_year() - 148, '10:00')),
  ('nakama@lagun.test', 'Nakama', 'G31123458',
   'Asociación asturiana de perros y gatos fundada en 2017. Nakama significa «compañero» en japonés, y eso buscamos para cada animal: alguien con quien compartir la vida. Tenemos un pequeño centro en Oviedo y una red de casas de acogida para los cachorros y los animales que necesitan más tranquilidad, así que conocemos bien el carácter de cada uno antes de presentároslo.',
   '/uploads/seed/logos/nakama.png', 'Calle Fuertes Acevedo 58', 33, 'Oviedo', '985123458',
   'contacto@nakama.test', NULL, 'Todos los días, de 10:00 a 13:00; de lunes a viernes, también de 17:00 a 20:00', pg_temp.madrid(-35, '10:05')),
  ('parqueamigazo@lagun.test', 'Parque Amigazo', 'G01123459',
   'Tenemos un parque vallado de 4.000 m² en las afueras de Madrid donde perros y gatos pasan el día al aire libre mientras esperan un hogar. El último domingo de cada mes hacemos jornada de puertas abiertas y paseos solidarios con voluntarios. Si ahora no puedes adoptar, también puedes apadrinar a uno de nuestros animales.',
   '/uploads/seed/logos/parque-amigazo.png', 'Camino de los Molinos 12', 28, 'Madrid', '911234459',
   'info@parqueamigazo.test', 'https://parqueamigazo.test', 'Todos los días, de 10:00 a 14:00', pg_temp.madrid(-35, '10:10')),
  ('dogwarts@lagun.test', 'Dogwarts', 'G20123451',
   'Nuestro nombre es un guiño a la escuela de magia más famosa, y nuestra sede está a un paseo de la universidad. Aquí cada perro aprende el hechizo más difícil: volver a confiar en las personas. Trabajamos con una educadora canina que prepara a los más miedosos antes de la adopción.',
   '/uploads/seed/logos/dogwarts.png', 'Calle Libreros 14', 37, 'Salamanca', '923123451',
   'lechuzas@dogwarts.test', 'https://dogwarts.test', 'De miércoles a domingo, de 11:00 a 14:00', pg_temp.madrid(-30, '09:40')),
  ('entrebigotes@lagun.test', 'Entre Bigotes', 'G26123452',
   'En nuestro centro de Toledo conviven perros y gatos, así que sabemos bien cuáles se llevan con otros animales. Además cuidamos tres colonias felinas de la ciudad con el método CER (captura, esterilización y retorno). Nos especializamos en gatos con necesidades especiales: ciegos, con inmunodeficiencia felina o sin pelo.',
   '/uploads/seed/logos/entre-bigotes.png', 'Calle Real del Arrabal 9', 45, 'Toledo', '925123452',
   'hola@entrebigotes.test', NULL, 'De lunes a sábado, de 17:00 a 20:00', pg_temp.madrid(-29, '11:00')),
  ('bambu@lagun.test', 'Bambú', 'G50123453',
   'Pequeña asociación sevillana sin ánimo de lucro. Rescatamos sobre todo galgos y podencos al acabar la temporada de caza y los recuperamos con calma antes de buscarles familia.',
   '/uploads/seed/logos/bambu.png', 'Calle Feria 88', 41, 'Sevilla', '954123453',
   'info@bambu.test', 'https://bambu.test', 'Sábados y domingos, de 10:00 a 13:00', pg_temp.madrid(-24, '12:20')),
  ('refugiopatitas@lagun.test', 'Refugio Patitas', 'G09123454',
   'Refugio de perros y gatos en Málaga. Cada patita cuenta.',
   '/uploads/seed/logos/refugio-patitas.png', 'Camino de Antequera 70', 29, 'Málaga', '952123454',
   'contacto@refugiopatitas.test', NULL, 'De martes a sábado, de 10:00 a 13:00', pg_temp.madrid(-21, '10:30')),
  -- CU-39: signed up two days ago, waiting for the administrator to check its CIF (RN-16).
  ('patasunidas@lagun.test', 'Patas Unidas', 'G39123450',
   'Asociación de voluntarios de Valencia que rescata perros y gatos de la calle y los cuida en casas de acogida hasta su adopción. Acabamos de empezar y también buscamos personas que quieran ser casa de acogida.',
   NULL, 'Calle de Cuba 40', 46, 'Valencia', '963123450',
   'hola@patasunidas.test', NULL, 'De lunes a viernes, de 16:00 a 19:00', NULL)
) AS s (email, name, cif, description, logo, address, province, locality, phone, contact, website, hours, validated_at)
JOIN "App_user" u ON u.email = s.email;

INSERT INTO "Adopter" (user_id, first_name, last_name, phone, birth_date, province_id, locality)
SELECT id, 'Ane', 'Etxeberria', '600123456', DATE '1995-04-12', 20, 'Donostia'
FROM "App_user" WHERE email = 'adoptante@lagun.test';

-- One pet per folder of db/seed-photos/mascotas/ (especie-nombre), chosen by looking at the photos.
-- Birth dates are relative to today, so the ages stay right whenever the seed runs.
-- Paprika is the newest one: its publication told Ane (RN-199, see the notifications).
INSERT INTO "Pet" (shelter_id, breed_id, name, description, birth_date, sex, size, activity_level,
                   good_with_children, vaccinated, dewormed, sterilized, microchipped, special_needs, created_at)
SELECT s.user_id, b.id, p.name, p.description, (current_date - p.age)::date, p.sex, p.size, p.activity,
       p.children, true, true, p.sterilized, true, p.special_needs, p.published
FROM (VALUES
  ('G48123457', 'Perro', 'Mestizo / Desconocida', 'Pistacho',
   'Mestizo negro y fuego, listo y muy juguetón. Aprende rápido y le encantan las pelotas. En los paseos va pendiente de ti y saluda a todo el que se cruza. Busca una familia activa que le dedique un buen rato de juego cada día.',
   interval '2 years', 'MALE', 'SMALL', 'HIGH', 'YES', true, NULL, pg_temp.madrid(-34, '11:00')),
  ('G48123457', 'Perro', 'Labrador Retriever', 'Rocky',
   'Perro grande y bonachón que ya peina canas. Pasea tranquilo y solo pide un sofá y cariño. Lleva la correa de maravilla y en casa apenas se le oye. Sería feliz en una casa sin muchas escaleras, con alguien que quiera regalarle una buena jubilación.',
   interval '8 years', 'MALE', 'LARGE', 'LOW', 'YES', true, 'Artrosis leve: paseos cortos y suplemento articular.',
   pg_temp.madrid(-34, '11:10')),
  ('G48123457', 'Perro', 'Mestizo / Desconocida', 'Shiro',
   'Cachorro blanco algo tímido al principio. En cuanto coge confianza, no se separa de ti. Está aprendiendo a pasear con correa y a quedarse solo a ratitos. Necesita paciencia, rutinas y una familia con ganas de acompañarlo mientras crece.',
   interval '8 months', 'MALE', 'MEDIUM', 'HIGH', 'UNKNOWN', false, NULL, pg_temp.madrid(-20, '12:30')),
  ('G31123458', 'Gato', 'Común Europeo', 'Diana',
   'Gata negra elegante e independiente. Le gusta tomar el sol y dormir cerca de las personas. Al principio observa desde lejos, pero a los pocos días será ella quien venga a pedir mimos. Es muy limpia y se adapta bien a un piso.',
   interval '2 years', 'FEMALE', 'SMALL', 'MEDIUM', 'YES', true, NULL, pg_temp.madrid(-34, '18:00')),
  ('G31123458', 'Gato', 'Común Europeo', 'Paco',
   'Gato blanco tranquilo y observador. Ideal para un hogar sereno donde pueda vigilar desde la ventana. El ruido y los movimientos bruscos le asustan, por eso buscamos una casa sin niños. Con calma y una manta blandita, se deja querer.',
   interval '4 years', 'MALE', 'SMALL', 'LOW', 'NO', true, NULL, pg_temp.madrid(-34, '18:15')),
  ('G31123458', 'Perro', 'Mestizo / Desconocida', 'Titán',
   'Pequeño de tamaño, gigante de carácter. Una bola de pelo blanco siempre contenta de salir al parque. Camina como si midiera dos metros y saluda a todo el barrio. En casa es tranquilo y lo que más le gusta es dormir a tu lado.',
   interval '3 years', 'MALE', 'SMALL', 'MEDIUM', 'YES', true, 'Necesita cepillado frecuente.', pg_temp.madrid(-15, '18:30')),
  ('G01123459', 'Gato', 'Común Europeo', 'Paprika',
   'Gata atigrada naranja, curiosa y parlanchina. Siempre quiere saber qué estás haciendo. Persigue cualquier cosa que ruede y se sube a lo más alto de la estantería. Le vendrá bien una casa con rascadores, ventanas protegidas y alguien con quien charlar.',
   interval '1 year', 'FEMALE', 'SMALL', 'HIGH', 'YES', true, NULL, pg_temp.madrid(-2, '12:00')),
  ('G01123459', 'Perro', 'Mestizo / Desconocida', 'Torpedo',
   'Mestizo tricolor noble y obediente. Corre como un torpedo en el parque y en casa es muy tranquilo. Conoce las órdenes básicas y viene siempre que se le llama. Es un compañero estupendo para caminatas de fin de semana.',
   interval '6 years', 'MALE', 'MEDIUM', 'MEDIUM', 'YES', true, NULL, pg_temp.madrid(-33, '12:00')),
  ('G20123451', 'Perro', 'Pastor Alemán', 'Gandalf',
   'Pastor alemán de pelo largo, sabio y protector. Obedece a la primera y le encanta aprender trucos nuevos. Nunca llega tarde a la hora del paseo, ni pronto: llega justo cuando se lo propone. Necesita espacio, cepillado y una familia que cuente con él para todo.',
   interval '5 years', 'MALE', 'LARGE', 'MEDIUM', 'YES', true, NULL, pg_temp.madrid(-14, '11:30')),
  ('G20123451', 'Perro', 'Chihuahua', 'Sauron',
   'Chihuahua con mirada intensa y corazón enorme. Lo vigila todo desde tu regazo y es muy fiel. Con los desconocidos se toma su tiempo y prefiere un hogar de adultos tranquilos. Cuando te elige, ya no te quita ojo.',
   interval '4 years', 'MALE', 'SMALL', 'MEDIUM', 'NO', true, NULL, pg_temp.madrid(-9, '17:45')),
  ('G26123452', 'Gato', 'Sphynx', 'Adolfo',
   'Gato sin pelo, cariñoso y muy friolero. Busca un regazo calentito y alguien que no se asuste de sus arrugas. Duerme siempre pegado a una fuente de calor, y tú serás su favorita. Es sociable, curioso y recibe a las visitas en la puerta.',
   interval '3 years', 'MALE', 'SMALL', 'MEDIUM', 'YES', true,
   'Al no tener pelo, necesita baños frecuentes y protegerse del frío y del sol.', pg_temp.madrid(-7, '18:10')),
  -- Published before Ane signed up, so she got no notification about them (RN-199).
  ('G50123453', 'Perro', 'Beagle', 'Nala',
   'Beagle de orejas enormes y mirada dulce. Llegó al acabar la temporada de caza y ha descubierto que el sofá le gusta más que el monte. Sigue cualquier rastro interesante, así que pasea mejor con correa larga. Es cariñosa, paciente y muy golosa.',
   interval '5 years', 'FEMALE', 'MEDIUM', 'MEDIUM', 'YES', true, NULL, pg_temp.madrid(-20, '10:40')),
  ('G50123453', 'Perro', 'Border Collie', 'Leia',
   'Border collie lista, valiente y con madera de líder, como la princesa que le da nombre. Aprende un truco en cinco minutos y enseguida pide el siguiente. Necesita ejercicio y juegos de olfato a diario. Ideal para una familia deportista.',
   interval '2 years', 'FEMALE', 'MEDIUM', 'HIGH', 'YES', true, NULL, pg_temp.madrid(-19, '11:15')),
  ('G09123454', 'Perro', 'Bulldog Francés', 'Yoda',
   'Bulldog francés pequeño, sabio y de orejas inconfundibles. Prisa no tiene, mimos siempre quiere. Le bastan paseos cortos y una buena siesta, y ronca con mucha personalidad. Se adapta muy bien a vivir en un piso.',
   interval '4 years', 'MALE', 'SMALL', 'LOW', 'YES', true,
   'Le cuesta respirar con el calor: en verano, paseos cortos a primera y última hora.', pg_temp.madrid(-18, '10:50')),
  ('G09123454', 'Gato', 'Siamés', 'Luna',
   'Siamesa de ojos azules, elegante y muy habladora. Te contará su día con todo detalle y esperará que le respondas. Le gusta tumbarse al sol y jugar con cañas de plumas. No lleva bien pasar muchas horas sola.',
   interval '2 years', 'FEMALE', 'SMALL', 'HIGH', 'YES', true, NULL, pg_temp.madrid(-17, '12:10')),
  ('G09123454', 'Gato', 'British Shorthair', 'Maratón',
   'Le pusimos Maratón por los que se echa durmiendo. Es un gato gris de ojos color miel que va de la mesa al cojín y del cojín a la mesa. Tranquilo, bonachón y muy fácil de cuidar. Perfecto para quien busca compañía sin sobresaltos.',
   interval '5 years', 'MALE', 'SMALL', 'LOW', 'YES', true,
   'Tiende a engordar: ración medida y un rato de juego al día.', pg_temp.madrid(-16, '11:20')),
  ('G26123452', 'Gato', 'Maine Coon', 'Chewbacca',
   'Grande, peludo y leal como el mejor copiloto de la galaxia. Impone al verlo, pero es un bonachón que te sigue de habitación en habitación. Contesta con gorjeos en lugar de maullidos. Necesita espacio y un buen rascador que aguante su peso.',
   interval '4 years', 'MALE', 'LARGE', 'MEDIUM', 'YES', true,
   'Necesita cepillado varias veces por semana.', pg_temp.madrid(-15, '18:20')),
  ('G26123452', 'Gato', 'Persa', 'Alegría',
   'Su cara dice lunes por la mañana, pero su ronroneo dice viernes por la tarde. Es una persa blanca dulce y calmada que disfruta de los mimos y del suelo fresco. Quiere un hogar tranquilo, de interior y sin prisas.',
   interval '6 years', 'FEMALE', 'SMALL', 'LOW', 'UNKNOWN', true,
   'Necesita cepillado diario y limpieza suave de los ojos.', pg_temp.madrid(-14, '17:40'))
) AS p (cif, species, breed, name, description, age, sex, size, activity, children, sterilized, special_needs, published)
JOIN "Shelter" s ON s.cif = p.cif
JOIN "Species" sp ON sp.name = p.species
JOIN "Breed" b ON b.species_id = sp.id AND b.name = p.breed;

-- Photos in the order of their file names: 1.jpg is the main one (RN-51).
INSERT INTO "Pet_photo" (pet_id, path, position)
SELECT pet.id, ph.path, ph.position
FROM (VALUES
  ('G31123458', 'Diana',    '/uploads/seed/mascotas/gato-diana/1.jpg', 1),
  ('G31123458', 'Diana',    '/uploads/seed/mascotas/gato-diana/2.jpg', 2),
  ('G31123458', 'Paco',     '/uploads/seed/mascotas/gato-paco/1.jpg', 1),
  ('G31123458', 'Paco',     '/uploads/seed/mascotas/gato-paco/2.jpg', 2),
  ('G31123458', 'Paco',     '/uploads/seed/mascotas/gato-paco/3.jpg', 3),
  ('G01123459', 'Paprika',  '/uploads/seed/mascotas/gato-paprika/1.jpg', 1),
  ('G01123459', 'Paprika',  '/uploads/seed/mascotas/gato-paprika/2.jpg', 2),
  ('G01123459', 'Paprika',  '/uploads/seed/mascotas/gato-paprika/3.jpg', 3),
  ('G48123457', 'Pistacho', '/uploads/seed/mascotas/perro-pistacho/1.jpg', 1),
  ('G48123457', 'Pistacho', '/uploads/seed/mascotas/perro-pistacho/2.jpg', 2),
  ('G48123457', 'Rocky',    '/uploads/seed/mascotas/perro-rocky/1.jpg', 1),
  ('G48123457', 'Rocky',    '/uploads/seed/mascotas/perro-rocky/2.jpg', 2),
  ('G48123457', 'Rocky',    '/uploads/seed/mascotas/perro-rocky/3.jpg', 3),
  ('G48123457', 'Shiro',    '/uploads/seed/mascotas/perro-shiro/1.jpg', 1),
  ('G48123457', 'Shiro',    '/uploads/seed/mascotas/perro-shiro/2.jpg', 2),
  ('G48123457', 'Shiro',    '/uploads/seed/mascotas/perro-shiro/3.jpg', 3),
  ('G48123457', 'Shiro',    '/uploads/seed/mascotas/perro-shiro/4.jpg', 4),
  ('G31123458', 'Titán',    '/uploads/seed/mascotas/perro-titan/1.jpg', 1),
  ('G31123458', 'Titán',    '/uploads/seed/mascotas/perro-titan/2.jpg', 2),
  ('G01123459', 'Torpedo',  '/uploads/seed/mascotas/perro-torpedo/1.jpg', 1),
  ('G01123459', 'Torpedo',  '/uploads/seed/mascotas/perro-torpedo/2.jpg', 2),
  ('G01123459', 'Torpedo',  '/uploads/seed/mascotas/perro-torpedo/3.jpg', 3),
  ('G01123459', 'Torpedo',  '/uploads/seed/mascotas/perro-torpedo/4.jpg', 4),
  ('G01123459', 'Torpedo',  '/uploads/seed/mascotas/perro-torpedo/5.jpg', 5),
  ('G20123451', 'Gandalf',  '/uploads/seed/mascotas/perro-gandalf/1.jpg', 1),
  ('G20123451', 'Gandalf',  '/uploads/seed/mascotas/perro-gandalf/2.jpg', 2),
  ('G20123451', 'Gandalf',  '/uploads/seed/mascotas/perro-gandalf/3.jpg', 3),
  ('G20123451', 'Sauron',   '/uploads/seed/mascotas/perro-sauron/1.jpg', 1),
  ('G20123451', 'Sauron',   '/uploads/seed/mascotas/perro-sauron/2.jpg', 2),
  ('G20123451', 'Sauron',   '/uploads/seed/mascotas/perro-sauron/3.jpg', 3),
  ('G26123452', 'Adolfo',   '/uploads/seed/mascotas/gato-adolfo/1.jpg', 1),
  ('G26123452', 'Adolfo',   '/uploads/seed/mascotas/gato-adolfo/2.jpg', 2),
  ('G50123453', 'Nala', '/uploads/seed/mascotas/perro-nala/1.jpg', 1),
  ('G50123453', 'Nala', '/uploads/seed/mascotas/perro-nala/2.jpg', 2),
  ('G50123453', 'Leia', '/uploads/seed/mascotas/perro-leia/1.jpg', 1),
  ('G50123453', 'Leia', '/uploads/seed/mascotas/perro-leia/2.jpg', 2),
  ('G09123454', 'Yoda', '/uploads/seed/mascotas/perro-yoda/1.jpg', 1),
  ('G09123454', 'Yoda', '/uploads/seed/mascotas/perro-yoda/2.jpg', 2),
  ('G09123454', 'Yoda', '/uploads/seed/mascotas/perro-yoda/3.jpg', 3),
  ('G09123454', 'Luna', '/uploads/seed/mascotas/gato-luna/1.jpg', 1),
  ('G09123454', 'Luna', '/uploads/seed/mascotas/gato-luna/2.jpg', 2),
  ('G09123454', 'Maratón', '/uploads/seed/mascotas/gato-maraton/1.jpg', 1),
  ('G09123454', 'Maratón', '/uploads/seed/mascotas/gato-maraton/2.jpg', 2),
  ('G09123454', 'Maratón', '/uploads/seed/mascotas/gato-maraton/3.jpg', 3),
  ('G26123452', 'Chewbacca', '/uploads/seed/mascotas/gato-chewbacca/1.jpg', 1),
  ('G26123452', 'Chewbacca', '/uploads/seed/mascotas/gato-chewbacca/2.jpg', 2),
  ('G26123452', 'Alegría', '/uploads/seed/mascotas/gato-alegria/1.jpg', 1),
  ('G26123452', 'Alegría', '/uploads/seed/mascotas/gato-alegria/2.jpg', 2)
) AS ph (cif, pet_name, path, position)
JOIN "Shelter" s ON s.cif = ph.cif
JOIN "Pet" pet ON pet.name = ph.pet_name AND pet.shelter_id = s.user_id;

-- -----------------------------------------------------------------------------
-- History for the demo (T-42): household data, preferences, favourites, visit
-- slots, visits, one adoption request, chats and one incident.
-- -----------------------------------------------------------------------------

-- Household data (RN-27) of Ane, so she can apply for an adoption in the demo.
UPDATE "Adopter"
SET housing_type = 'HOUSE', has_outdoor_space = true, housing_tenure = 'OWNED', household_members = 2,
    has_children = false, has_other_pets = false, has_pet_experience = true, hours_alone_per_day = 4
WHERE user_id = (SELECT id FROM "App_user" WHERE email = 'adoptante@lagun.test');

INSERT INTO "Adopter" (user_id, first_name, last_name, phone, birth_date, province_id, locality,
                       housing_type, has_outdoor_space, housing_tenure, household_members, has_children,
                       has_other_pets, other_pets_description, has_pet_experience, hours_alone_per_day)
SELECT id, 'Iker', 'Goikoetxea', '600654321', DATE '1988-09-23', 48, 'Getxo',
       'APARTMENT', true, 'RENTED', 3, true, true, 'Una gata de 6 años, muy tranquila.', true, 5
FROM "App_user" WHERE email = 'iker@lagun.test';

-- T-64: the adopters of the adoption history.
INSERT INTO "Adopter" (user_id, first_name, last_name, phone, birth_date, province_id, locality)
SELECT u.id, a.first_name, a.last_name, a.phone, a.birth_date::date, a.province, a.locality
FROM (VALUES
  ('lucia@lagun.test', 'Lucía', 'Martín', '600111222', '1990-02-17', 20, 'Errenteria'),
  ('mikel@lagun.test', 'Mikel', 'Arana', '600222333', '1985-07-30', 48, 'Bilbao'),
  ('nerea@lagun.test', 'Nerea', 'Ibarra', '600333444', '1998-11-05', 31, 'Pamplona'),
  ('jon@lagun.test',   'Jon', 'Aranburu', '600444555', '1992-05-21', 20, 'Hernani')
) AS a (email, first_name, last_name, phone, birth_date, province, locality)
JOIN "App_user" u ON u.email = a.email;

-- Rocky arrived the year before his adoption (T-64), so his sheet is older than the rest.
UPDATE "Pet" SET created_at = pg_temp.madrid(-pg_temp.since_new_year() - 100, '11:10')
WHERE name = 'Rocky' AND shelter_id = (SELECT user_id FROM "Shelter" WHERE cif = 'G48123457');

-- Ane's preferences questionnaire (CU-08): dogs and cats, small or medium.
INSERT INTO "Adopter_preferences" (adopter_id, sizes, sexes, activity_levels, min_age_months, max_age_months)
SELECT id, ARRAY['SMALL', 'MEDIUM'], '{}', '{}', NULL, 120
FROM "App_user" WHERE email = 'adoptante@lagun.test';

INSERT INTO adopter_preferences_species_rel (adopter_id, species_id, is_wanted, must_get_along)
SELECT u.id, sp.id, true, false
FROM "App_user" u CROSS JOIN "Species" sp
WHERE u.email = 'adoptante@lagun.test' AND sp.name IN ('Perro', 'Gato');

-- Favourites and recent discards (within the 15 days of RN-71). Of the pets that match
-- Ane's questionnaire, Titán, Leia, Yoda and Luna are left to rate in discover mode (CU-10).
INSERT INTO adopter_pet_rel (adopter_id, pet_id, type, created_at)
SELECT u.id, p.id, f.type, f.at
FROM (VALUES
  ('adoptante@lagun.test', 'G48123457', 'Pistacho', 'FAVORITE',  pg_temp.madrid(-10, '21:10')),
  ('adoptante@lagun.test', 'G50123453', 'Nala',     'FAVORITE',  pg_temp.madrid(-8,  '20:40')),
  ('adoptante@lagun.test', 'G48123457', 'Shiro',    'DISCARDED', pg_temp.madrid(-6,  '13:20')),
  ('adoptante@lagun.test', 'G01123459', 'Torpedo',  'DISCARDED', pg_temp.madrid(-6,  '13:25')),
  ('adoptante@lagun.test', 'G31123458', 'Diana',    'FAVORITE',  pg_temp.madrid(-6,  '13:30')),
  ('adoptante@lagun.test', 'G31123458', 'Paco',     'DISCARDED', pg_temp.madrid(-2,  '21:30')),
  ('adoptante@lagun.test', 'G20123451', 'Sauron',   'DISCARDED', pg_temp.madrid(-2,  '21:35')),
  ('adoptante@lagun.test', 'G26123452', 'Alegría',  'DISCARDED', pg_temp.madrid(-2,  '21:40')),
  ('adoptante@lagun.test', 'G09123454', 'Maratón',  'FAVORITE',  pg_temp.madrid(-2,  '21:50')),
  ('adoptante@lagun.test', 'G26123452', 'Adolfo',   'FAVORITE',  pg_temp.madrid(-2,  '22:05')),
  ('adoptante@lagun.test', 'G01123459', 'Paprika',  'FAVORITE',  pg_temp.madrid(-1,  '09:20')),
  ('iker@lagun.test',      'G48123457', 'Pistacho', 'FAVORITE',  pg_temp.madrid(-26, '20:00')),
  ('iker@lagun.test',      'G01123459', 'Paprika',  'FAVORITE',  pg_temp.madrid(-2,  '20:15'))
) AS f (email, cif, pet_name, type, at)
JOIN "App_user" u ON u.email = f.email
JOIN "Shelter" s ON s.cif = f.cif
JOIN "Pet" p ON p.name = f.pet_name AND p.shelter_id = s.user_id;

-- Visit slots (CU-19, RN-78 to RN-85): every shelter publishes slots within its opening
-- hours, from 3 weeks ago (history, RN-85) to 4 weeks ahead. Each row below is one time
-- window on some weekdays (ISO: 1 = Monday); the windows of a shelter never overlap
-- (RN-192). Which days get each window and its capacity (1 to 4) look random but come
-- from a hash, so every reset gives the same calendar and the tests stay stable.
-- The windows marked as anchor always exist on the days of the visits below: the 10:00-11:00
-- ones, and the 17:00-18:30 one of Entre Bigotes on the day of Chewbacca's visit (T-64).
-- Patas Unidas, not validated yet, may already publish slots (RN-22), only future ones.
-- Each slot was created before it starts (RN-84) and after the shelter signed up.
INSERT INTO "Visit_slot" (shelter_id, starts_at, ends_at, capacity, created_at)
SELECT s.user_id, pg_temp.madrid(d.day, t.starts::time), pg_temp.madrid(d.day, t.ends::time),
       1 + get_byte(h.hash, 1) % 4,
       greatest(u.created_at + interval '2 hours',
                least(pg_temp.madrid(d.day - 14, '12:00'), pg_temp.madrid(-1, '12:00'))) AS created
FROM (VALUES
  ('G48123457', '{1,2,3,4,5,6,7}'::int[], '10:00', '11:00', true),   -- Can Solo
  ('G48123457', '{1,2,3,4,5,6,7}'::int[], '11:30', '12:30', false),
  ('G48123457', '{1,2,3,4,5,6,7}'::int[], '12:30', '13:30', false),
  ('G31123458', '{1,2,3,4,5,6,7}'::int[], '10:00', '11:00', true),   -- Nakama
  ('G31123458', '{1,2,3,4,5,6,7}'::int[], '11:30', '13:00', false),
  ('G31123458', '{1,2,3,4,5}'::int[],     '17:00', '18:00', false),
  ('G31123458', '{1,2,3,4,5}'::int[],     '18:30', '20:00', false),
  ('G01123459', '{1,2,3,4,5,6,7}'::int[], '10:00', '11:00', true),   -- Parque Amigazo
  ('G01123459', '{1,2,3,4,5,6,7}'::int[], '11:30', '12:30', false),
  ('G01123459', '{1,2,3,4,5,6,7}'::int[], '12:30', '14:00', false),
  ('G20123451', '{3,4,5,6,7}'::int[],     '11:00', '12:00', false),  -- Dogwarts
  ('G20123451', '{3,4,5,6,7}'::int[],     '12:30', '14:00', false),
  ('G26123452', '{1,2,3,4,5,6}'::int[],   '17:00', '18:30', true),   -- Entre Bigotes
  ('G26123452', '{1,2,3,4,5,6}'::int[],   '18:30', '20:00', false),
  ('G50123453', '{6,7}'::int[],           '10:00', '11:30', false),  -- Bambú
  ('G50123453', '{6,7}'::int[],           '11:30', '13:00', false),
  ('G09123454', '{2,3,4,5,6}'::int[],     '10:00', '11:30', false),  -- Refugio Patitas
  ('G09123454', '{2,3,4,5,6}'::int[],     '11:30', '13:00', false),
  ('G39123450', '{1,2,3,4,5}'::int[],     '16:00', '17:30', false),  -- Patas Unidas
  ('G39123450', '{1,2,3,4,5}'::int[],     '17:30', '19:00', false)
) AS t (cif, weekdays, starts, ends, anchor)
JOIN "Shelter" s ON s.cif = t.cif
JOIN "App_user" u ON u.id = s.user_id
CROSS JOIN generate_series(-21, 28) AS d (day)
CROSS JOIN LATERAL (SELECT decode(md5(t.cif || ':' || d.day || ':' || t.starts), 'hex') AS hash) h
WHERE extract(isodow FROM (now() AT TIME ZONE 'Europe/Madrid')::date + d.day) = ANY (t.weekdays)
  AND (s.validation_status = 'VALIDATED' OR d.day >= 1)
  AND (get_byte(h.hash, 0) < 140   -- about 55 % of the possible slots
       OR (t.anchor AND (t.cif, d.day) IN (VALUES ('G48123457', -20), ('G48123457', -5), ('G31123458', -5),
                                                   ('G31123458', 3), ('G01123459', 5)))
       OR (t.anchor AND t.starts = '17:00' AND t.cif = 'G26123452' AND d.day = pg_temp.bigotes_day()))
ORDER BY created, 2;

-- T-64: the slots of the adoption history, inside each shelter's opening hours and in the gaps
-- between the daily windows above (RN-192). Each one was published before the visit was requested
-- (RN-84). Chewbacca's visit uses the 17:00 window that the anchor above forces.
INSERT INTO "Visit_slot" (shelter_id, starts_at, ends_at, capacity, created_at)
SELECT s.user_id, pg_temp.madrid(t.day, t.starts::time), pg_temp.madrid(t.day, t.ends::time), 1, pg_temp.madrid(least(t.day - 4, -15), '12:00')
FROM (VALUES
  ('G48123457', -pg_temp.since_new_year() - 50, '11:00', '11:30'),   -- Can Solo: Rocky, last year
  ('G48123457', -17, '11:00', '11:30'),                              -- Can Solo: Shiro
  ('G20123451', pg_temp.dogwarts_day(), '12:00', '12:30')            -- Dogwarts: Gandalf
) AS t (cif, day, starts, ends)
JOIN "Shelter" s ON s.cif = t.cif
ORDER BY 2;

-- Visits, each in the slot of its shelter starting on that day. Every shelter answered
-- within the 24 h of RN-94.
INSERT INTO "Visit" (adopter_id, shelter_id, pet_id, slot_id, status, responded_at, cancelled_by, cancelled_at,
                     attendance_marked_by, attendance_marked_at, created_at)
SELECT u.id, p.shelter_id, p.id, vs.id, v.status, v.responded_at,
       CASE WHEN v.status = 'CANCELLED' THEN 'ADOPTER' END, v.cancelled_at,
       -- RN-106: with no no-show marked, the system marks the visit as completed 48 h after it.
       CASE WHEN v.status = 'COMPLETED' THEN 'SYSTEM' END,
       CASE WHEN v.status = 'COMPLETED' THEN vs.ends_at + interval '48 hours' END,
       v.requested_at
FROM (VALUES
  -- T-64: the visits that came before the adoptions of the history, in their own slots.
  ('lucia@lagun.test',     'G48123457', 'Rocky',    -pg_temp.since_new_year() - 50, '11:00', 'COMPLETED',
   pg_temp.madrid(-pg_temp.since_new_year() - 54, '18:10'), pg_temp.madrid(-pg_temp.since_new_year() - 53, '10:30'), NULL),
  ('iker@lagun.test',      'G48123457', 'Pistacho', -20, '10:00', 'COMPLETED',
   pg_temp.madrid(-25, '19:15'), pg_temp.madrid(-24, '10:20'), NULL),
  ('jon@lagun.test',       'G48123457', 'Shiro',    -17, '11:00', 'COMPLETED',
   pg_temp.madrid(-20, '19:20'), pg_temp.madrid(-19, '10:05'), NULL),
  ('mikel@lagun.test',     'G20123451', 'Gandalf',  pg_temp.dogwarts_day(), '12:00', 'COMPLETED',
   pg_temp.madrid(-14, '19:00'), pg_temp.madrid(-13, '10:00'), NULL),
  ('nerea@lagun.test',     'G26123452', 'Chewbacca', pg_temp.bigotes_day(), '17:00', 'COMPLETED',
   pg_temp.madrid(-15, '19:30'), pg_temp.madrid(-14, '10:15'), NULL),
  ('adoptante@lagun.test', 'G48123457', 'Pistacho', -5, '10:00', 'COMPLETED',
   pg_temp.madrid(-9, '18:05'), pg_temp.madrid(-8, '10:00'), NULL),
  ('iker@lagun.test',      'G31123458', 'Paco',     -5, '10:00', 'CANCELLED',
   pg_temp.madrid(-10, '12:30'), NULL, pg_temp.madrid(-9, '09:45')),
  ('adoptante@lagun.test', 'G31123458', 'Diana',     3, '10:00', 'CONFIRMED',
   pg_temp.madrid(-2, '20:30'), pg_temp.madrid(-1, '17:15'), NULL),
  -- Requested 5 minutes before the reset: it stays pending for almost the full 24 h of RN-94
  -- before the job of RN-95 expires it (see the header).
  ('adoptante@lagun.test', 'G01123459', 'Paprika',   5, '10:00', 'PENDING',
   now() - interval '5 minutes', NULL, NULL)
) AS v (email, cif, pet_name, day_offset, slot_time, status, requested_at, responded_at, cancelled_at)
JOIN "App_user" u ON u.email = v.email
JOIN "Shelter" s ON s.cif = v.cif
JOIN "Pet" p ON p.name = v.pet_name AND p.shelter_id = s.user_id
JOIN "Visit_slot" vs ON vs.shelter_id = p.shelter_id AND vs.starts_at = pg_temp.madrid(v.day_offset, v.slot_time::time)
ORDER BY v.requested_at;

-- T-64: the adoption history of the shelters (CU-22, CU-31, CU-32), each after the completed
-- visit of RN-114 and delivered within the deadline of RN-128. Rocky's is from last year.
-- Shiro was returned (RN-131) and is available again.
INSERT INTO "Adoption" (adopter_id, pet_id, visit_id, questionnaire_answers, status, decided_at, delivered_at,
                        returned_at, return_reason, created_at)
SELECT v.adopter_id, v.pet_id, v.id, a.answers::jsonb, a.status, a.decided_at, a.delivered_at, a.returned_at, a.return_reason, a.created_at
FROM (VALUES
  ('lucia@lagun.test', 'G48123457', 'Rocky', 'COMPLETED',
   '{"reason": "Vivo con mi madre, que está jubilada, y queremos un perro mayor y tranquilo para pasear.", "canAffordCosts": true}',
   pg_temp.madrid(-pg_temp.since_new_year() - 47, '11:00'), pg_temp.madrid(-pg_temp.since_new_year() - 47, '13:00'),
   pg_temp.madrid(-pg_temp.since_new_year() - 44, '11:30'), NULL::timestamptz, NULL::text),
  ('jon@lagun.test', 'G48123457', 'Shiro', 'RETURNED',
   '{"reason": "Queremos un cachorro para que crezca con nuestra hija.", "canAffordCosts": true}',
   pg_temp.madrid(-14, '12:00'), pg_temp.madrid(-14, '17:30'), pg_temp.madrid(-11, '11:15'),
   pg_temp.madrid(-8, '17:00'), 'No hemos podido dedicarle el tiempo que necesita y le cuesta quedarse solo.'),
  ('mikel@lagun.test', 'G20123451', 'Gandalf', 'COMPLETED',
   '{"reason": "Siempre he tenido pastores alemanes y tengo jardín para que corra.", "canAffordCosts": true}',
   pg_temp.madrid(-6, '11:00'), pg_temp.madrid(-6, '13:00'), pg_temp.madrid(-3, '12:00'), NULL, NULL),
  ('nerea@lagun.test', 'G26123452', 'Chewbacca', 'COMPLETED',
   '{"reason": "Me encantan los gatos grandes y tengo tiempo para cepillarlo a diario.", "canAffordCosts": true}',
   pg_temp.madrid(-8, '11:30'), pg_temp.madrid(-8, '16:00'), pg_temp.madrid(-5, '11:00'), NULL, NULL)
) AS a (email, cif, pet_name, status, answers, created_at, decided_at, delivered_at, returned_at, return_reason)
JOIN "App_user" u ON u.email = a.email
JOIN "Shelter" s ON s.cif = a.cif
JOIN "Pet" p ON p.name = a.pet_name AND p.shelter_id = s.user_id
JOIN "Visit" v ON v.adopter_id = u.id AND v.pet_id = p.id AND v.status = 'COMPLETED'
ORDER BY a.created_at;

-- A delivered adoption leaves its pet adopted (RN-126); a returned one leaves it available (RN-131).
UPDATE "Pet" p SET status = 'ADOPTED', updated_at = a.delivered_at
FROM "Adoption" a WHERE a.pet_id = p.id AND a.status = 'COMPLETED';

-- Iker applies to adopt Pistacho after his completed visit (RN-113, RN-114).
INSERT INTO "Adoption" (adopter_id, pet_id, visit_id, questionnaire_answers, created_at)
SELECT v.adopter_id, v.pet_id, v.id,
       '{"reason": "Mis hijos y yo nos enamoramos de Pistacho en la visita. Tenemos tiempo para paseos largos.", "canAffordCosts": true}'::jsonb,
       pg_temp.madrid(-1, '11:10')
FROM "Visit" v
JOIN "App_user" u ON u.id = v.adopter_id AND u.email = 'iker@lagun.test'
JOIN "Pet" p ON p.id = v.pet_id AND p.name = 'Pistacho'
JOIN "Shelter" s ON s.user_id = p.shelter_id AND s.cif = 'G48123457'
WHERE v.status = 'COMPLETED';

-- One conversation per adopter and shelter with a visit (RN-133, RN-134).
INSERT INTO "Conversation" (adopter_id, shelter_id, created_at)
SELECT adopter_id, shelter_id, min(created_at)
FROM "Visit"
GROUP BY adopter_id, shelter_id
ORDER BY min(created_at);

-- Messages, in chronological order (the chat sorts them by id): the older ones already
-- read, the last one of each chat still unread.
INSERT INTO "Message" (conversation_id, sender_id, body, read_at, created_at)
SELECT c.id, CASE m.sender WHEN 'ADOPTER' THEN c.adopter_id ELSE c.shelter_id END, m.body,
       CASE WHEN m.unread THEN NULL ELSE m.at + interval '10 minutes' END, m.at
FROM (VALUES
  ('adoptante@lagun.test', 'G48123457', 'ADOPTER', '¡Hola! ¿Pistacho se lleva bien con otros perros?',
   pg_temp.madrid(-9, '18:20'), false),
  ('adoptante@lagun.test', 'G48123457', 'SHELTER', 'Hola, Ane. Sí, es muy sociable. Te esperamos en la visita.',
   pg_temp.madrid(-8, '10:05'), false),
  ('adoptante@lagun.test', 'G48123457', 'ADOPTER', 'Gracias por la visita, Pistacho es un encanto. Me lo voy a pensar.',
   pg_temp.madrid(-4, '19:30'), false),
  ('adoptante@lagun.test', 'G48123457', 'SHELTER', 'Un placer. Si quieres adoptarlo, puedes enviarnos la solicitud desde su ficha.',
   pg_temp.madrid(-3, '10:15'), true),
  ('adoptante@lagun.test', 'G31123458', 'ADOPTER', 'Hola, ¿puedo llevar a mi pareja a la visita de Diana?',
   pg_temp.madrid(-1, '19:20'), false),
  ('adoptante@lagun.test', 'G31123458', 'SHELTER', 'Claro que sí, os esperamos a los dos.',
   pg_temp.madrid(-1, '19:50'), true),
  ('iker@lagun.test',      'G48123457', 'ADOPTER', 'Hola, me encantó conocer a Pistacho. Os acabo de enviar la solicitud de adopción de Pistacho.',
   pg_temp.madrid(-1, '11:20'), false),
  ('iker@lagun.test',      'G48123457', 'SHELTER', 'Recibida, Iker. La revisamos esta semana y te decimos algo.',
   pg_temp.madrid(-1, '12:45'), true)
  ,
  -- T-64: the chats that led to the adoptions of the history.
  ('lucia@lagun.test', 'G48123457', 'ADOPTER', 'Buenas tardes, ¿Rocky aguanta paseos largos? Mi madre y yo querríamos conocerlo.',
   pg_temp.madrid(-pg_temp.since_new_year() - 54, '18:20'), false),
  ('lucia@lagun.test', 'G48123457', 'SHELTER', 'Hola, Lucía. Le van mejor los paseos cortos por la artrosis, pero le encanta la compañía. Os esperamos en la visita.',
   pg_temp.madrid(-pg_temp.since_new_year() - 53, '10:40'), false),
  ('lucia@lagun.test', 'G48123457', 'ADOPTER', '¡Gracias por todo! Rocky ya está en su sofá nuevo.',
   pg_temp.madrid(-pg_temp.since_new_year() - 43, '19:00'), false),
  ('jon@lagun.test', 'G48123457', 'ADOPTER', 'Buenas, Shiro todavía es un cachorro: ¿cuántas horas puede quedarse solo?',
   pg_temp.madrid(-20, '19:30'), false),
  ('jon@lagun.test', 'G48123457', 'SHELTER', 'Muy pocas al principio, estamos trabajando en ello. Mejor si hay alguien en casa.',
   pg_temp.madrid(-19, '10:20'), false),
  ('jon@lagun.test', 'G48123457', 'ADOPTER', 'Lo sentimos mucho, no hemos podido darle el tiempo que necesita. Lo llevamos hoy mismo.',
   pg_temp.madrid(-8, '16:30'), false),
  ('mikel@lagun.test', 'G20123451', 'ADOPTER', 'Hola, ¿Gandalf se lleva bien con otros perros?',
   pg_temp.madrid(-14, '19:10'), false),
  ('mikel@lagun.test', 'G20123451', 'SHELTER', 'Hola, Mikel. Es un cielo con otros perros. Ven a conocerlo.',
   pg_temp.madrid(-13, '10:30'), false),
  ('nerea@lagun.test', 'G26123452', 'ADOPTER', 'Hola, ¿Chewbacca necesita cepillado todos los días?',
   pg_temp.madrid(-15, '19:40'), false),
  ('nerea@lagun.test', 'G26123452', 'SHELTER', 'Varias veces por semana. Es un bonachón, ya lo verás.',
   pg_temp.madrid(-14, '10:30'), false)
) AS m (email, cif, sender, body, at, unread)
JOIN "App_user" u ON u.email = m.email
JOIN "Shelter" s ON s.cif = m.cif
JOIN "Conversation" c ON c.adopter_id = u.id AND c.shelter_id = s.user_id
ORDER BY m.at;

-- CU-36, CU-37: Iker reported Nakama about his cancelled visit to Paco. Still OPEN for the
-- administrator (RN-168). Opening an incident is not audited nor notified (RN-170).
INSERT INTO "Incident" (reporter_id, reported_id, reason, description, visit_id, created_at)
SELECT v.adopter_id, v.shelter_id, 'INAPPROPRIATE_BEHAVIOUR',
       'Llamé para preguntar por Paco antes de la visita y me contestaron de muy malas formas que, '
         || 'con niños en casa, no me molestara en ir. Por eso cancelé la visita.',
       v.id, pg_temp.madrid(-8, '19:30')
FROM "Visit" v
JOIN "App_user" u ON u.id = v.adopter_id AND u.email = 'iker@lagun.test'
JOIN "Shelter" s ON s.user_id = v.shelter_id AND s.cif = 'G31123458'
WHERE v.status = 'CANCELLED';

-- -----------------------------------------------------------------------------
-- Notifications and audit log (T-55), consistent with the history above, so the bell
-- and the administrator's activity (CU-43) are not empty in the demo. They use the same
-- types, texts and details as the services (notification-templates.ts, audit()).
-- -----------------------------------------------------------------------------

-- CU-24: each confirmed visit told the adopter. Those already held are read; Ane's upcoming one is not.
INSERT INTO "Notification" (user_id, type, title, body, visit_id, read_at, created_at)
SELECT v.adopter_id, 'VISIT_CONFIRMED' AS type, 'Visita confirmada',
       'La protectora ha confirmado tu visita para conocer a ' || p.name || ' el ' || pg_temp.es_datetime(vs.starts_at) || '.',
       v.id, CASE WHEN v.status = 'COMPLETED' THEN v.responded_at + interval '1 hour' END, v.responded_at
FROM "Visit" v
JOIN "Pet" p ON p.id = v.pet_id
JOIN "Visit_slot" vs ON vs.id = v.slot_id
WHERE v.status IN ('CONFIRMED', 'COMPLETED')
ORDER BY v.responded_at;

-- CU-25: Iker cancelled his visit to Paco, so Nakama was told (still unread).
INSERT INTO "Notification" (user_id, type, title, body, visit_id, created_at)
SELECT v.shelter_id, 'VISIT_CANCELLED_BY_ADOPTER' AS type, 'Visita cancelada por el adoptante',
       'El adoptante ha cancelado la visita para conocer a ' || p.name || ' el ' || pg_temp.es_datetime(vs.starts_at)
         || '. La plaza del turno queda libre.',
       v.id, v.cancelled_at
FROM "Visit" v
JOIN "Pet" p ON p.id = v.pet_id
JOIN "Visit_slot" vs ON vs.id = v.slot_id
WHERE v.status = 'CANCELLED' AND v.cancelled_by = 'ADOPTER';

-- CU-54, RN-199: Paprika (a small cat) was published and matches Ane's questionnaire.
-- Ane read it the next morning, added Paprika to her favourites and asked for a visit.
INSERT INTO "Notification" (user_id, type, title, body, pet_id, read_at, created_at)
SELECT u.id, 'NEW_COMPATIBLE_PET' AS type, 'Nueva mascota compatible',
       p.name || ', de ' || s.name || ', encaja con tus preferencias y está disponible para adopción.',
       p.id, pg_temp.madrid(-1, '09:15'), p.created_at + interval '5 minutes'
FROM "App_user" u
CROSS JOIN "Shelter" s
JOIN "Pet" p ON p.name = 'Paprika' AND p.shelter_id = s.user_id
WHERE u.email = 'adoptante@lagun.test' AND s.cif = 'G01123459';

-- RN-208: every audited action of the history, in one insert in chronological order,
-- because the administrator's activity log (CU-43) sorts by id.
INSERT INTO "Audit_log" (actor_user_id, action, entity_type, entity_id, details, created_at)
SELECT e.actor, e.action, e.entity_type, e.entity_id, e.details, e.at
FROM (
  -- CU-39: the administrator validated the shelters.
  SELECT admin.id AS actor, 'SHELTER_VALIDATED' AS action, 'Shelter' AS entity_type, s.user_id AS entity_id,
         '{"before": {"validationStatus": "PENDING"}, "after": {"validationStatus": "VALIDATED"}}'::jsonb AS details,
         s.validated_at AS at
  FROM "Shelter" s
  CROSS JOIN (SELECT id FROM "App_user" WHERE email = 'admin@lagun.test') admin
  WHERE s.validation_status = 'VALIDATED'
  UNION ALL
  -- CU-23: every visit was requested by the adopter.
  SELECT v.adopter_id, 'VISIT_REQUESTED', 'Visit', v.id, '{"after": {"status": "PENDING"}}'::jsonb, v.created_at
  FROM "Visit" v
  UNION ALL
  -- CU-24: confirmed by the shelter.
  SELECT v.shelter_id, 'VISIT_CONFIRMED', 'Visit', v.id,
         '{"before": {"status": "PENDING"}, "after": {"status": "CONFIRMED"}}'::jsonb, v.responded_at
  FROM "Visit" v WHERE v.status IN ('CONFIRMED', 'COMPLETED')
  UNION ALL
  -- CU-25: cancelled by the adopter while still pending.
  SELECT v.adopter_id, 'VISIT_CANCELLED', 'Visit', v.id,
         '{"before": {"status": "PENDING"}, "after": {"status": "CANCELLED", "cancelledBy": "ADOPTER"}}'::jsonb, v.cancelled_at
  FROM "Visit" v WHERE v.status = 'CANCELLED'
  UNION ALL
  -- CU-46, RN-106: marked as completed by the system (no actor).
  SELECT NULL, 'VISIT_COMPLETED', 'Visit', v.id,
         '{"before": {"status": "CONFIRMED"}, "after": {"status": "COMPLETED", "attendanceMarkedBy": "SYSTEM"}}'::jsonb,
         v.attendance_marked_at
  FROM "Visit" v WHERE v.status = 'COMPLETED'
  UNION ALL
  -- CU-27: Iker's adoption request.
  SELECT a.adopter_id, 'ADOPTION_REQUESTED', 'Adoption', a.id,
         jsonb_build_object('after', jsonb_build_object('status', 'PENDING', 'visitId', a.visit_id)), a.created_at
  FROM "Adoption" a
  UNION ALL
  -- CU-29, CU-28: approved by the shelter, which reserved the pet.
  SELECT p.shelter_id, 'ADOPTION_APPROVED', 'Adoption', a.id,
         '{"before": {"status": "PENDING"}, "after": {"status": "APPROVED"}}'::jsonb, a.decided_at
  FROM "Adoption" a JOIN "Pet" p ON p.id = a.pet_id WHERE a.decided_at IS NOT NULL
  UNION ALL
  SELECT p.shelter_id, 'PET_STATUS_CHANGED', 'Pet', p.id,
         '{"before": {"status": "AVAILABLE"}, "after": {"status": "RESERVED"}}'::jsonb, a.decided_at
  FROM "Adoption" a JOIN "Pet" p ON p.id = a.pet_id WHERE a.decided_at IS NOT NULL
  UNION ALL
  -- CU-31: delivered, so the adoption is completed and the pet adopted.
  SELECT p.shelter_id, 'ADOPTION_COMPLETED', 'Adoption', a.id,
         '{"before": {"status": "APPROVED"}, "after": {"status": "COMPLETED"}}'::jsonb, a.delivered_at
  FROM "Adoption" a JOIN "Pet" p ON p.id = a.pet_id WHERE a.delivered_at IS NOT NULL
  UNION ALL
  SELECT p.shelter_id, 'PET_STATUS_CHANGED', 'Pet', p.id,
         '{"before": {"status": "RESERVED"}, "after": {"status": "ADOPTED"}}'::jsonb, a.delivered_at
  FROM "Adoption" a JOIN "Pet" p ON p.id = a.pet_id WHERE a.delivered_at IS NOT NULL
  UNION ALL
  -- CU-32, RN-131: returned with its reason, so the pet is available again.
  SELECT p.shelter_id, 'ADOPTION_RETURNED', 'Adoption', a.id,
         jsonb_build_object('before', jsonb_build_object('status', 'COMPLETED'),
                            'after', jsonb_build_object('status', 'RETURNED', 'reason', a.return_reason)), a.returned_at
  FROM "Adoption" a JOIN "Pet" p ON p.id = a.pet_id WHERE a.returned_at IS NOT NULL
  UNION ALL
  SELECT p.shelter_id, 'PET_STATUS_CHANGED', 'Pet', p.id,
         '{"before": {"status": "ADOPTED"}, "after": {"status": "AVAILABLE"}}'::jsonb, a.returned_at
  FROM "Adoption" a JOIN "Pet" p ON p.id = a.pet_id WHERE a.returned_at IS NOT NULL
) e
ORDER BY e.at, e.entity_id;

COMMIT;
