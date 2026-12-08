-- BookNest seed data  (import into the MySQL database on Hostinger or locally)
-- =====================================================================
-- Do not give this file to players. After importing you may delete it from
-- the server. (The flag is NOT stored here - it is revealed by the app only
-- after a genuine admin login.)

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ---- staff accounts (UNION injection target) -------------------------
DROP TABLE IF EXISTS users;
CREATE TABLE users (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  username  VARCHAR(64)  NOT NULL,
  password  VARCHAR(128) NOT NULL,   -- stored ENCRYPTED: base64( XOR(plaintext, "shm") )
  role      VARCHAR(32)  NOT NULL DEFAULT 'librarian'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Passwords are stored with a REVERSIBLE cipher (base64 of XOR with key "shm"),
-- NOT a one-way hash. A player who dumps this table via SQLi must decrypt the
-- admin blob back to plaintext, then log in for real to get the flag.
--   admin plaintext = L1br4ryK3y_2026   (don't reveal)
INSERT INTO users (username, password, role) VALUES
  ('admin', 'P1kPAVwfCiNeCjdfQ1pb', 'admin'),
  ('rhea',  'Fw0eGEUJBhwUXl9a',     'librarian'),
  ('mani',  'PB4IAQwYFksvHAcGAFFU', 'librarian');

-- ---- public catalogue (UNION injection target) -----------------------
DROP TABLE IF EXISTS books;
CREATE TABLE books (
  id      INT AUTO_INCREMENT PRIMARY KEY,
  title   VARCHAR(160) NOT NULL,
  author  VARCHAR(120) NOT NULL,
  year    INT          NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO books (title, author, year) VALUES
  ('The Silent Archive',        'Maya Fuentes',      2021),
  ('Midnight in the Stacks',    'Darius Kohl',       2019),
  ('A Catalogue of Small Hopes','Imogen Rao',        2023),
  ('The Last Reference Desk',   'Pavel Antonov',     2018),
  ('Dust and Dewey',            'Harriet Nnamdi',    2022),
  ('Marginalia',                'Soren Vik',         2020),
  ('The Overdue Letter',        'Lena Castellano',   2024),
  ('Paper Kingdoms',            'Tomas Reyes',       2017),
  ('Whispering Spines',         'Ada Lin',           2023),
  ('The Borrowed Hour',         'Noah Greenfield',   2016);

-- No flags table on purpose. The flag is not in the database - the app prints
-- it on the librarian dashboard only after a real admin login. Drop any leftover
-- flags table from an earlier build so the flag can't be dumped via SQLi.
DROP TABLE IF EXISTS flags;

SET FOREIGN_KEY_CHECKS = 1;
