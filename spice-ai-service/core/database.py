"""
Direct PostgreSQL connection — no Django ORM dependency.
Reads from the same spice_db that the Django backend uses.
"""

import psycopg2
import psycopg2.extras
from contextlib import contextmanager
from core.config import DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT


def _connect():
    return psycopg2.connect(
        dbname=DB_NAME,
        user=DB_USER,
        password=DB_PASSWORD,
        host=DB_HOST,
        port=DB_PORT,
    )


@contextmanager
def get_cursor():
    conn = _connect()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.DictCursor) as cur:
            yield cur
        conn.commit()
    finally:
        conn.close()


def get_monthly_sales(n_months: int = 36) -> list[dict]:
    """
    Aggregate confirmed/fulfilled order quantities per product per month.
    Returns list of dicts: product_id, product_name, year, month, qty
    """
    from datetime import date

    today = date.today()
    year  = today.year
    month = today.month

    # Build date range
    total  = year * 12 + month - 1 - n_months
    start_year  = total // 12
    start_month = total % 12 + 1
    start_date  = date(start_year, start_month, 1)

    sql = """
        SELECT
            p.id            AS product_id,
            p.name          AS product_name,
            EXTRACT(YEAR  FROM o.order_date)::int AS year,
            EXTRACT(MONTH FROM o.order_date)::int AS month,
            COALESCE(SUM(o.quantity), 0)          AS qty
        FROM products_product p
        LEFT JOIN orders_order o
               ON o.product_id = p.id
              AND o.order_date >= %s
              AND o.status IN ('CONFIRMED', 'FULFILLED')
        GROUP BY p.id, p.name, year, month
        ORDER BY p.id, year, month
    """
    with get_cursor() as cur:
        cur.execute(sql, (start_date,))
        return [dict(row) for row in cur.fetchall()]


def get_product_list() -> list[dict]:
    with get_cursor() as cur:
        cur.execute("SELECT id, name, category FROM products_product ORDER BY name")
        return [dict(row) for row in cur.fetchall()]


def get_monthly_qty(product_id: int, year: int, month: int) -> float:
    sql = """
        SELECT COALESCE(SUM(quantity), 0) AS qty
        FROM orders_order
        WHERE product_id = %s
          AND EXTRACT(YEAR  FROM order_date) = %s
          AND EXTRACT(MONTH FROM order_date) = %s
          AND status IN ('CONFIRMED', 'FULFILLED')
    """
    with get_cursor() as cur:
        cur.execute(sql, (product_id, year, month))
        row = cur.fetchone()
        return float(row["qty"]) if row else 0.0


def get_product_by_name(name: str) -> dict | None:
    with get_cursor() as cur:
        cur.execute("SELECT id, name, category FROM products_product WHERE name = %s", (name,))
        row = cur.fetchone()
        return dict(row) if row else None
