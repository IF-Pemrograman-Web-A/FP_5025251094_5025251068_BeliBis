-- ============================================================
-- schema.sql : E-Commerce (EF234301 Final Project, T2)
-- Engine : MySQL 8.0.16+ (CHECK constraint baru ditegakkan mulai 8.0.16)
-- ============================================================

CREATE DATABASE IF NOT EXISTS ecommerce
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE ecommerce;

-- Urutan DROP dibalik dari urutan CREATE supaya tidak melanggar FK
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS cart_items;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS users;

-- ------------------------------------------------------------
-- users
-- ------------------------------------------------------------
CREATE TABLE users (
  id         INT          NOT NULL AUTO_INCREMENT,
  name       VARCHAR(60)  NOT NULL,
  email      VARCHAR(100) NOT NULL,
  password   VARCHAR(255)  NOT NULL,                 -- simpan hash (bcrypt/argon2), bukan plaintext
  role       VARCHAR(20)  NOT NULL DEFAULT 'buyer',
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_users_email UNIQUE (email),
  CONSTRAINT chk_users_role CHECK (role IN ('admin', 'buyer'))
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- categories
-- ------------------------------------------------------------
CREATE TABLE categories (
  id   INT         NOT NULL AUTO_INCREMENT,
  name VARCHAR(30) NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_categories_name UNIQUE (name)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- products
-- ------------------------------------------------------------
CREATE TABLE products (
  id            INT           NOT NULL AUTO_INCREMENT,
  name          VARCHAR(100)  NOT NULL,
  price         DECIMAL(20,2) NOT NULL,
  description   VARCHAR(300)  NOT NULL,
  stock         INT           NOT NULL DEFAULT 0,
  image_path    VARCHAR(200)  NOT NULL,
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
                              ON UPDATE CURRENT_TIMESTAMP,
  categories_id INT           NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT chk_products_price CHECK (price >= 0),
  CONSTRAINT chk_products_stock CHECK (stock >= 0),
  CONSTRAINT fk_products_categories
    FOREIGN KEY (categories_id) REFERENCES categories (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE INDEX idx_products_categories ON products (categories_id);
CREATE INDEX idx_products_price      ON products (price);   -- filter rentang harga

-- ------------------------------------------------------------
-- cart_items  (1 user = 1 keranjang = kumpulan baris cart_items milik user)
-- ------------------------------------------------------------
CREATE TABLE cart_items (
  id          INT NOT NULL AUTO_INCREMENT,
  quantity    INT NOT NULL DEFAULT 1,
  products_id INT NOT NULL,
  users_id    INT NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT uq_cart_user_product UNIQUE (users_id, products_id),
  CONSTRAINT chk_cart_quantity CHECK (quantity > 0),
  CONSTRAINT fk_cart_items_products
    FOREIGN KEY (products_id) REFERENCES products (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_cart_items_users
    FOREIGN KEY (users_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- orders
-- ------------------------------------------------------------
CREATE TABLE orders (
  id          INT           NOT NULL AUTO_INCREMENT,
  total_price DECIMAL(20,2) NOT NULL,
  status      VARCHAR(10)   NOT NULL DEFAULT 'pending',
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at     DATETIME      NULL,                    -- NULL selama masih pending
  users_id    INT           NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT chk_orders_status CHECK (status IN ('pending', 'paid')),
  CONSTRAINT chk_orders_total  CHECK (total_price >= 0),
  CONSTRAINT fk_orders_users
    FOREIGN KEY (users_id) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE INDEX idx_orders_users_status ON orders (users_id, status);

-- ------------------------------------------------------------
-- order_items
-- ------------------------------------------------------------
CREATE TABLE order_items (
  id                INT           NOT NULL AUTO_INCREMENT,
  quantity          INT           NOT NULL,
  price_at_purchase DECIMAL(20,2) NOT NULL,          -- snapshot harga saat checkout
  orders_id         INT           NOT NULL,
  products_id       INT           NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT chk_order_items_quantity CHECK (quantity > 0),
  CONSTRAINT chk_order_items_price    CHECK (price_at_purchase >= 0),
  CONSTRAINT fk_order_items_orders
    FOREIGN KEY (orders_id) REFERENCES orders (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_order_items_products
    FOREIGN KEY (products_id) REFERENCES products (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;
